export const STORAGE = "STORAGE";

export interface StorageService {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  urlFor(key: string): string;
  // Every stored key, for the orphan sweep. A storage backend that cannot
  // list (a presigned-URL-only bucket) implements this as a no-op scan.
  list(): Promise<string[]>;
}
