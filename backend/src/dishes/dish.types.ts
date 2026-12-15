export interface Dish {
  readonly id: number;
  restaurantId: number;
  name: string;
  priceSantim: number;
  imageKey?: string;
  imageThumbKey?: string;
  imageName?: string;
  imageMime?: string;
  imageSize?: number;
}
