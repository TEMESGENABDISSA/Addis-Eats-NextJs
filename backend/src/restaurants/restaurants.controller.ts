import { Controller, Get, Post, Param, Query, Body, HttpCode, Header, Res, UploadedFile, UseInterceptors, BadRequestException, HttpStatus } from "@nestjs/common";
import { ParseIntPipe, ParseFilePipe, MaxFileSizeValidator, FileTypeValidator } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiTags, ApiOperation, ApiResponse, ApiConsumes, ApiBearerAuth } from "@nestjs/swagger";
import { Response } from "express";
import { RestaurantsService } from "./restaurants.service";
import { CreateRestaurantDto } from "./dto/create-restaurant.dto";
import { FindRestaurantsQuery } from "./dto/find-restaurants.query";
import { DishesService } from "../dishes/dishes.service";
import { OrdersService } from "../orders/orders.service";
import { Public } from "../common/decorators/public.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { CheckRestaurantPolicy } from "../common/decorators/check-restaurant-policy.decorator";

@ApiTags("restaurants")
@Controller("restaurants")
export class RestaurantsController {
  constructor(
    private readonly restaurants: RestaurantsService,
    private readonly dishes: DishesService,
    private readonly orders: OrdersService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "List restaurants with filtering, sorting, and pagination" })
  @ApiResponse({ status: 200, description: "Returns paginated list of restaurants" })
  findAll(@Query() query: FindRestaurantsQuery) {
    return this.restaurants.findAll(query);
  }

  @Public()
  @Get(":id")
  @ApiOperation({ summary: "Get a restaurant by ID" })
  @ApiResponse({ status: 200, description: "Restaurant found" })
  @ApiResponse({ status: 404, description: "Restaurant not found" })
  findOne(@Param("id", ParseIntPipe) id: number) {
    return this.restaurants.findOne(id);
  }

  @Public()
  @Get(":id/dishes")
  @ApiOperation({ summary: "Get dishes for a specific restaurant" })
  @ApiResponse({ status: 200, description: "Returns dishes for the restaurant" })
  @ApiResponse({ status: 404, description: "Restaurant not found" })
  findDishes(@Param("id", ParseIntPipe) id: number) {
    this.restaurants.findOne(id); // Validate parent exists
    return this.dishes.findByRestaurant(id);
  }

  @ApiBearerAuth()
  @Get(":id/orders")
  @Roles("restaurant", "staff")
  @CheckRestaurantPolicy("viewOrders")
  @ApiOperation({ summary: "Get orders for a specific restaurant" })
  @ApiResponse({ status: 200, description: "Returns orders for the restaurant" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Not your restaurant" })
  @ApiResponse({ status: 404, description: "Restaurant not found" })
  findOrders(@Param("id", ParseIntPipe) id: number) {
    this.restaurants.findOne(id); // Validate parent exists
    return this.orders.findByRestaurant(id);
  }

  @ApiBearerAuth()
  @Post()
  @Roles("staff")
  @ApiOperation({ summary: "Create a new restaurant (staff only — onboarding is not self-serve)" })
  @ApiResponse({ status: 201, description: "Restaurant created successfully" })
  @ApiResponse({ status: 400, description: "Validation failed" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Staff role required" })
  @HttpCode(201)
  @Header("Cache-Control", "no-store")
  create(@Body() dto: CreateRestaurantDto, @Res({ passthrough: true }) res: Response) {
    const restaurant = this.restaurants.create(dto);
    res.header("Location", `/api/v1/restaurants/${restaurant.id}`);
    return restaurant;
  }

  @ApiBearerAuth()
  @Post(":id/image")
  @Roles("restaurant", "staff")
  @CheckRestaurantPolicy("manage")
  @UseInterceptors(
    FileInterceptor("file", { limits: { fileSize: 2 * 1024 * 1024 } }),
  )
  @ApiConsumes("multipart/form-data")
  @ApiOperation({ summary: "Upload a photo for a restaurant" })
  @ApiResponse({ status: 201, description: "Image stored" })
  @ApiResponse({ status: 400, description: "Missing file field" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 413, description: "File over 2 MB" })
  @ApiResponse({ status: 422, description: "Not an accepted image" })
  async uploadImage(
    @Param("id", ParseIntPipe) id: number,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 2 * 1024 * 1024 }),
          new FileTypeValidator({ fileType: /^image\/(jpeg|png|webp)$/ }),
        ],
        errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        fileIsRequired: false,
      }),
    )
    file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('File field "file" is required');
    }
    return this.restaurants.setImage(id, file);
  }
}
