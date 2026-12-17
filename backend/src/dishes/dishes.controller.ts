import { Controller, Get, Post, Patch, Param, Query, Body, HttpCode, Header, Res, UploadedFile, UseInterceptors, BadRequestException, ForbiddenException, HttpStatus } from "@nestjs/common";
import { ParseIntPipe, ParseFilePipe, MaxFileSizeValidator, FileTypeValidator } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiTags, ApiOperation, ApiResponse, ApiConsumes, ApiBearerAuth } from "@nestjs/swagger";
import { Response } from "express";
import { DishesService } from "./dishes.service";
import { CreateDishDto } from "./dto/create-dish.dto";
import { UpdateDishDto } from "./dto/update-dish.dto";
import { Public } from "../common/decorators/public.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { CheckDishPolicy } from "../common/decorators/check-dish-policy.decorator";
import { DishPolicy } from "../common/policies/dish.policy";
import { AuthUser } from "../common/policies/order.policy";
import { Req } from "@nestjs/common";
import { Request } from "express";

@ApiTags("dishes")
@Controller("dishes")
export class DishesController {
  constructor(
    private readonly dishes: DishesService,
    private readonly dishPolicy: DishPolicy,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "List dishes, optionally filtered by restaurant" })
  @ApiResponse({ status: 200, description: "Returns paginated list of dishes" })
  findAll(@Query("restaurantId", ParseIntPipe) restaurantId?: number) {
    return this.dishes.findAll(restaurantId);
  }

  @Public()
  @Get(":id")
  @ApiOperation({ summary: "Get a dish by ID" })
  @ApiResponse({ status: 200, description: "Dish found" })
  @ApiResponse({ status: 404, description: "Dish not found" })
  findOne(@Param("id", ParseIntPipe) id: number) {
    return this.dishes.findOne(id);
  }

  @ApiBearerAuth()
  @Post()
  @Roles("restaurant", "staff")
  @ApiOperation({ summary: "Create a dish on your own menu (restaurant) or any (staff)" })
  @ApiResponse({ status: 201, description: "Dish created successfully" })
  @ApiResponse({ status: 400, description: "Validation failed" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Not your restaurant's menu" })
  @ApiResponse({ status: 404, description: "Restaurant not found" })
  @HttpCode(201)
  @Header("Cache-Control", "no-store")
  create(@Body() dto: CreateDishDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = (req as any).user as AuthUser;
    // No :id for DishPolicyGuard to load — the policy is asked directly
    // about the restaurantId in the body.
    if (!this.dishPolicy.canCreate(user, dto.restaurantId)) {
      throw new ForbiddenException("Cannot add dishes to another restaurant's menu");
    }
    const dish = this.dishes.create(dto);
    res.header("Location", `/api/v1/dishes/${dish.id}`);
    return dish;
  }

  @ApiBearerAuth()
  @Patch(":id")
  @Roles("restaurant", "staff")
  @CheckDishPolicy("manage")
  @ApiOperation({ summary: "Update a dish (own restaurant or staff)" })
  @ApiResponse({ status: 200, description: "Dish updated" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Not your restaurant's dish" })
  @ApiResponse({ status: 404, description: "Dish not found" })
  update(@Param("id", ParseIntPipe) id: number, @Body() dto: UpdateDishDto) {
    return this.dishes.update(id, dto);
  }

  @ApiBearerAuth()
  @Post(":id/image")
  @Roles("restaurant", "staff")
  @CheckDishPolicy("manage")
  @UseInterceptors(
    FileInterceptor("file", { limits: { fileSize: 2 * 1024 * 1024 } }),
  )
  @ApiConsumes("multipart/form-data")
  @ApiOperation({ summary: "Upload a photo for a dish" })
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
    return this.dishes.setImage(id, file);
  }
}
