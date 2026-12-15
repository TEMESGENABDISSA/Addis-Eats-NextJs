import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { StorageService } from "./storage.interface";

@Injectable()
export class LocalStorageService implements StorageService {
  private readonly root: string;

  constructor(config: ConfigService) {
    this.root = resolve(config.get<string>("UPLOAD_DIR") ?? "uploads");
  }

  private pathFor(key: string): string {
    const full = resolve(this.root, key);
    // Belt beside the braces: a generated key should never escape, but a
    // key is still input — assert the resolved path stays inside the root.
    if (full !== this.root && !full.startsWith(this.root + sep)) {
      throw new Error(`storage path escape: ${key}`);
    }
    return full;
  }

  async put(key: string, body: Buffer, _contentType: string): Promise<void> {
    const full = this.pathFor(key);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, body);
  }

  async delete(key: string): Promise<void> {
    await unlink(this.pathFor(key)).catch(() => {});
  }

  urlFor(key: string): string {
    return `/static/${key}`;
  }
}
