import { Injectable, Inject, UnprocessableEntityException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Restaurant, Area } from "./restaurant.types";
import { RestaurantNotFoundError } from "./restaurants.errors";
import { RestaurantRepository, RESTAURANT_REPOSITORY } from "./restaurants.repository";
import { CreateRestaurantDto } from "./dto/create-restaurant.dto";
import { FindRestaurantsQuery } from "./dto/find-restaurants.query";
import { Page } from "../common/page";
import { STORAGE, StorageService } from "../storage/storage.interface";
import { ImageService } from "../storage/image.service";
import { detectImageMime } from "../storage/image-detection";

export interface RestaurantView extends Restaurant {
  imageUrl: string | null;
  imageThumbUrl: string | null;
}

@Injectable()
export class RestaurantsService {
  constructor(
    @Inject(RESTAURANT_REPOSITORY) private readonly repo: RestaurantRepository,
    @Inject(STORAGE) private readonly storage: StorageService,
    private readonly images: ImageService,
  ) {}

  private present(r: Restaurant): RestaurantView {
    return {
      ...r,
      imageUrl: r.imageKey ? this.storage.urlFor(r.imageKey) : null,
      imageThumbUrl: r.imageThumbKey ? this.storage.urlFor(r.imageThumbKey) : null,
    };
  }

  findAll(q: FindRestaurantsQuery): Page<RestaurantView> {
    let rows = this.repo.all();

    // Filter
    if (q.area) rows = rows.filter((r) => r.area === q.area);
    if (q.isOpen !== undefined) {
      rows = rows.filter((r) => r.isOpen === q.isOpen);
    }

    // Sort (copy first to avoid mutation, handle descending with leading minus)
    const sortField = q.sort.startsWith("-") ? q.sort.slice(1) : q.sort;
    const descending = q.sort.startsWith("-");
    rows = [...rows].sort((a, b) => {
      const comparison = a[sortField].localeCompare(b[sortField]);
      return descending ? -comparison : comparison;
    });

    // Page
    const total = rows.length;
    const items = rows.slice(q.offset, q.offset + q.limit).map((r) => this.present(r));

    return { items, total, limit: q.limit, offset: q.offset };
  }

  findOne(id: number): RestaurantView {
    const hit = this.repo.byId(id);
    if (!hit) {
      throw new RestaurantNotFoundError(id);
    }
    return this.present(hit);
  }

  create(dto: CreateRestaurantDto): Restaurant {
    const id = Math.max(0, ...this.repo.all().map((r) => r.id)) + 1;
    const restaurant: Restaurant = {
      id,
      name: dto.name,
      area: dto.area,
      isOpen: dto.isOpen ?? true,
    };
    return this.repo.save(restaurant);
  }

  async setImage(id: number, file: Express.Multer.File): Promise<RestaurantView> {
    const restaurant = this.findOne(id);

    // The only trustworthy fact about the file is its bytes
    const mime = await detectImageMime(file.buffer);
    if (!mime) {
      throw new UnprocessableEntityException(
        "Only JPEG, PNG and WebP images are accepted",
      );
    }

    const { full, thumb } = await this.images.toWebpVariants(file.buffer);

    // Generated name — never anything derived from originalname
    const uuid = randomUUID();
    const key = `restaurants/${uuid}.webp`;
    const thumbKey = `restaurants/${uuid}-thumb.webp`;

    await this.storage.put(key, full, "image/webp");
    try {
      await this.storage.put(thumbKey, thumb, "image/webp");

      const previousKey = restaurant.imageKey;
      const previousThumbKey = restaurant.imageThumbKey;
      const { imageUrl: _iu, imageThumbUrl: _itu, ...row } = restaurant;

      const updated = this.repo.save({
        ...row,
        imageKey: key,
        imageThumbKey: thumbKey,
        imageName: file.originalname, // display label only, never a path
        imageMime: mime,
        imageSize: file.size,
      });

      // Best-effort cleanup of replaced images; an orphaned file costs a
      // fraction of a cent, a row pointing at missing bytes does not.
      if (previousKey) await this.storage.delete(previousKey);
      if (previousThumbKey) await this.storage.delete(previousThumbKey);

      return this.present(updated);
    } catch (e) {
      // Roll back: no row may point at bytes we failed to keep
      await this.storage.delete(key);
      await this.storage.delete(thumbKey);
      throw e;
    }
  }
}
