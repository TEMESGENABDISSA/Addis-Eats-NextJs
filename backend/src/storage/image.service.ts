import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import sharp from "sharp";

export interface ImageVariants {
  full: Buffer;
  thumb: Buffer;
}

@Injectable()
export class ImageService {
  // Re-encoding is a security control, not just compression: sharp decodes
  // the pixels and writes a new file, so anything hidden in the original —
  // payloads, malformed segments, EXIF including GPS — does not survive.
  async toWebpVariants(input: Buffer): Promise<ImageVariants> {
    try {
      const pipeline = () => sharp(input).rotate(); // honour EXIF orientation, then drop it
      const [full, thumb] = await Promise.all([
        pipeline()
          .resize(1200, 800, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer(),
        pipeline()
          .resize(320, 240, { fit: "cover" })
          .webp({ quality: 70 })
          .toBuffer(),
      ]);
      return { full, thumb };
    } catch {
      throw new UnprocessableEntityException("Image could not be processed");
    }
  }
}
