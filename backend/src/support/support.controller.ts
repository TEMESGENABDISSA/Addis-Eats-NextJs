import { Controller, Get, Post, Body } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from "@nestjs/swagger";
import { SupportService } from "./support.service";
import { CreateSupportMessageDto } from "./dto/create-support-message.dto";
import { Roles } from "../common/decorators/roles.decorator";

@ApiTags("support")
@Controller("support-messages")
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @ApiBearerAuth()
  @Post()
  @ApiOperation({
    summary: "Submit a support message (triaged asynchronously)",
  })
  @ApiResponse({ status: 201, description: "Message stored, triage queued" })
  @ApiResponse({ status: 400, description: "Validation failed" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  create(@Body() dto: CreateSupportMessageDto) {
    return this.support.create(dto);
  }

  @ApiBearerAuth()
  @Get()
  @Roles("staff")
  @ApiOperation({ summary: "List support messages with triage results" })
  @ApiResponse({ status: 200, description: "Returns all support messages" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Staff role required" })
  findAll() {
    return this.support.all();
  }
}
