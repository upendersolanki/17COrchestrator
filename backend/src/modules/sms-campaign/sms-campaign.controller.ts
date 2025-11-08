import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SmsCampaignService } from './sms-campaign.service';
import { CreateSmsCampaignDto } from './dto/create-campaign.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';
import { CampaignStatus, CampaignType } from '../../entities/sms-campaign.entity';

@ApiTags('SMS Campaigns')
@ApiBearerAuth()
@Controller('sms-campaigns')
export class SmsCampaignController {
  constructor(private readonly campaignService: SmsCampaignService) {}

  @Post()
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Create a new SMS campaign' })
  async create(@Body() createCampaignDto: CreateSmsCampaignDto) {
    return this.campaignService.create(createCampaignDto);
  }

  @Get()
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get all SMS campaigns with filtering and pagination' })
  @ApiQuery({ name: 'status', required: false, enum: CampaignStatus })
  @ApiQuery({ name: 'type', required: false, enum: CampaignType })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async findAll(
    @Query('status') status?: CampaignStatus,
    @Query('type') type?: CampaignType,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.campaignService.findAll({
      status,
      type,
      page: page ? parseInt(page) : undefined,
      limit: limit ? parseInt(limit) : undefined,
    });
  }

  @Get('statistics')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get campaign statistics' })
  async getStatistics() {
    return this.campaignService.getStatistics();
  }

  @Get(':id')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get a single SMS campaign by ID' })
  async findOne(@Param('id') id: string) {
    return this.campaignService.findOne(id);
  }

  @Post(':id/execute')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Execute a campaign (send SMS to all targets)' })
  async execute(@Param('id') id: string) {
    return this.campaignService.executeCampaign(id);
  }

  @Post(':id/cancel')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Cancel a scheduled campaign' })
  async cancel(@Param('id') id: string) {
    return this.campaignService.cancelCampaign(id);
  }

  @Delete(':id')
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an SMS campaign' })
  async remove(@Param('id') id: string) {
    await this.campaignService.remove(id);
  }
}
