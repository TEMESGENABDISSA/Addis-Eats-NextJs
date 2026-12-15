import { Controller, Get, Post, Body } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { SupportService } from "./support.service";
import { CreateSupportMessageDto } from "./dto/create-support-message.dto";
import { Roles } from "../common/decorators/roles.decorator";

@ApiTags("support")
@Controller("support-messages")
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Post()
  @ApiOperation({
    summary: "Submit a support message (triaged asynchronously)",
  })
  @ApiResponse({ status: 201, description: "Message stored, triage queued" })
  create(@Body() dto: CreateSupportMessageDto) {
    return this.support.create(dto);
  }

  @Get()
  @Roles("staff")
  @ApiOperation({ summary: "List support messages with triage results" })
  findAll() {
    return this.support.all();
  }
}
