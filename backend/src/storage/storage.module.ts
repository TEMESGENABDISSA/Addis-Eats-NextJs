import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { STORAGE } from "./storage.interface";
import { LocalStorageService } from "./local-storage.service";
import { ImageService } from "./image.service";

@Module({
  imports: [ConfigModule],
  providers: [
    { provide: STORAGE, useClass: LocalStorageService },
    ImageService,
  ],
  exports: [STORAGE, ImageService],
})
export class StorageModule {}
