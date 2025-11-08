import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AppSettingsService } from './app-settings.service';
import { UpdateSettingDto } from './dto/update-setting.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';

@ApiTags('App Settings')
@ApiBearerAuth()
@Controller('app-settings')
export class AppSettingsController {
  constructor(private readonly settingsService: AppSettingsService) {}

  @Get()
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Get all app settings' })
  @ApiQuery({ name: 'category', required: false, type: String })
  async findAll(@Query('category') category?: string) {
    return this.settingsService.findAll(category);
  }

  @Get(':key')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get setting by key' })
  async findByKey(@Param('key') key: string) {
    return this.settingsService.findByKey(key);
  }

  @Put(':key')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Update setting by key' })
  async updateByKey(
    @Param('key') key: string,
    @Body() updateSettingDto: UpdateSettingDto,
  ) {
    return this.settingsService.updateByKey(key, updateSettingDto);
  }

  @Get('booth/base-url')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get booth base URL' })
  async getBoothBaseUrl() {
    const baseUrl = await this.settingsService.getBoothBaseUrl();
    return { base_url: baseUrl };
  }
}
