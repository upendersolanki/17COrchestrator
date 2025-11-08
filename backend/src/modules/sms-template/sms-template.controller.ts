import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SmsTemplateService } from './sms-template.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';
import { TemplateStatus } from '../../entities/sms-template.entity';

@ApiTags('SMS Templates')
@ApiBearerAuth()
@Controller('sms-templates')
export class SmsTemplateController {
  constructor(private readonly templateService: SmsTemplateService) {}

  @Post()
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Create a new SMS template' })
  async create(@Body() createTemplateDto: CreateTemplateDto) {
    return this.templateService.create(createTemplateDto);
  }

  @Get()
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get all SMS templates' })
  async findAll(
    @Query('category') category?: string,
    @Query('status') status?: TemplateStatus,
    @Query('search') search?: string,
  ) {
    return this.templateService.findAll({ category, status, search });
  }

  @Get(':id')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get a single SMS template by ID' })
  async findOne(@Param('id') id: string) {
    return this.templateService.findOne(id);
  }

  @Put(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Update an SMS template' })
  async update(
    @Param('id') id: string,
    @Body() updateTemplateDto: UpdateTemplateDto,
  ) {
    return this.templateService.update(id, updateTemplateDto);
  }

  @Delete(':id')
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an SMS template' })
  async remove(@Param('id') id: string) {
    await this.templateService.remove(id);
  }

  @Post(':id/activate')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Activate an SMS template' })
  async activate(@Param('id') id: string) {
    return this.templateService.activate(id);
  }

  @Post(':id/archive')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Archive an SMS template' })
  async archive(@Param('id') id: string) {
    return this.templateService.archive(id);
  }

  @Post(':id/preview')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Preview template with sample data' })
  async preview(
    @Param('id') id: string,
    @Body() data: Record<string, string>,
  ) {
    return this.templateService.preview(id, data);
  }
}
