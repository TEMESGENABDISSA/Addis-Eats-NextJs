import { Injectable, Inject, UnprocessableEntityException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { Dish } from "./dish.types";
import { DishNotFoundError, RestaurantNotFoundError } from "./dishes.errors";
import { DishRepository, DISH_REPOSITORY } from "./dishes.repository";
import { RestaurantRepository, RESTAURANT_REPOSITORY } from "../restaurants/restaurants.repository";
import { CreateDishDto } from "./dto/create-dish.dto";
import { UpdateDishDto } from "./dto/update-dish.dto";
import { Page } from "../common/page";
import { STORAGE, StorageService } from "../storage/storage.interface";
import { ImageService } from "../storage/image.service";
import { detectImageMime } from "../storage/image-detection";
import { DISH_EVENTS } from "../common/events";

export interface DishView extends Dish {
  imageUrl: string | null;
  imageThumbUrl: string | null;
}

@Injectable()
export class DishesService {
  constructor(
    @Inject(DISH_REPOSITORY) private readonly dishRepo: DishRepository,
    @Inject(RESTAURANT_REPOSITORY) private readonly restaurantRepo: RestaurantRepository,
    @Inject(STORAGE) private readonly storage: StorageService,
    private readonly images: ImageService,
    private readonly events: EventEmitter2,
  ) {}

  private present(d: Dish): DishView {
    return {
      ...d,
      imageUrl: d.imageKey ? this.storage.urlFor(d.imageKey) : null,
      imageThumbUrl: d.imageThumbKey ? this.storage.urlFor(d.imageThumbKey) : null,
    };
  }

  findAll(restaurantId?: number): Page<DishView> {
    let dishes = this.dishRepo.all();
    if (restaurantId) {
      dishes = dishes.filter((d) => d.restaurantId === restaurantId);
    }
    return {
      items: dishes.map((d) => this.present(d)),
      total: dishes.length,
      limit: dishes.length,
      offset: 0,
    };
  }

  findByRestaurant(restaurantId: number): Page<DishView> {
    const dishes = this.dishRepo.all().filter((d) => d.restaurantId === restaurantId);
    return {
      items: dishes.map((d) => this.present(d)),
      total: dishes.length,
      limit: dishes.length,
      offset: 0,
    };
  }

  findOne(id: number): DishView {
    const hit = this.dishRepo.byId(id);
    if (!hit) {
      throw new DishNotFoundError(id);
    }
    return this.present(hit);
  }

  create(dto: CreateDishDto): Dish {
    // Validate restaurant exists
    const restaurant = this.restaurantRepo.byId(dto.restaurantId);
    if (!restaurant) {
      throw new RestaurantNotFoundError(dto.restaurantId);
    }

    const id = Math.max(0, ...this.dishRepo.all().map((d) => d.id)) + 1;
    const dish: Dish = {
      id,
      restaurantId: dto.restaurantId,
      name: dto.name,
      priceSantim: dto.priceSantim,
    };
    return this.dishRepo.save(dish);
  }

  update(id: number, dto: UpdateDishDto): DishView {
    const dish = this.dishRepo.byId(id);
    if (!dish) {
      throw new DishNotFoundError(id);
    }
    // PATCH semantics: only the fields actually sent may change.
    // restaurantId is deliberately absent — a dish never moves kitchens.
    const patch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined),
    );
    const saved = this.dishRepo.save({ ...dish, ...patch });
    // A price or availability change is kitchen business — the gateway
    // decides who hears it (the owning restaurant's room, nobody else).
    this.events.emit(DISH_EVENTS.updated, saved);
    return this.present(saved);
  }

  async setImage(id: number, file: Express.Multer.File): Promise<DishView> {
    const dish = this.findOne(id);

    const mime = await detectImageMime(file.buffer);
    if (!mime) {
      throw new UnprocessableEntityException(
        "Only JPEG, PNG and WebP images are accepted",
      );
    }

    const { full, thumb } = await this.images.toWebpVariants(file.buffer);

    const uuid = randomUUID();
    const key = `dishes/${uuid}.webp`;
    const thumbKey = `dishes/${uuid}-thumb.webp`;

    await this.storage.put(key, full, "image/webp");
    try {
      await this.storage.put(thumbKey, thumb, "image/webp");

      const previousKey = dish.imageKey;
      const previousThumbKey = dish.imageThumbKey;
      const { imageUrl: _iu, imageThumbUrl: _itu, ...row } = dish;

      const updated = this.dishRepo.save({
        ...row,
        imageKey: key,
        imageThumbKey: thumbKey,
        imageName: file.originalname,
        imageMime: mime,
        imageSize: file.size,
      });

      if (previousKey) await this.storage.delete(previousKey);
      if (previousThumbKey) await this.storage.delete(previousThumbKey);

      return this.present(updated);
    } catch (e) {
      await this.storage.delete(key);
      await this.storage.delete(thumbKey);
      throw e;
    }
  }
}
