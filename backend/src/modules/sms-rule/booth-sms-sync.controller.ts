import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Delete,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { BoothSmsSyncService, SyncGroupConfig } from './booth-sms-sync.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('api/sms-sync')
@UseGuards(JwtAuthGuard)
export class BoothSmsSyncController {
  constructor(private readonly boothSmsSyncService: BoothSmsSyncService) {}

  /**
   * Create predefined sync groups for common scenarios
   */
  @Post('create-predefined-groups')
  @HttpCode(HttpStatus.CREATED)
  async createPredefinedGroups() {
    await this.boothSmsSyncService.createPredefinedGroups();
    return {
      success: true,
      message: 'Predefined sync groups created successfully',
    };
  }

  /**
   * Create a new sync group with custom filters
   */
  @Post('groups')
  @HttpCode(HttpStatus.CREATED)
  async createSyncGroup(@Body() config: SyncGroupConfig) {
    const group = await this.boothSmsSyncService.createSyncGroup(config);
    return {
      success: true,
      data: group,
    };
  }

  /**
   * Sync contacts to an existing group
   */
  @Post('groups/:groupId/sync')
  @HttpCode(HttpStatus.OK)
  async syncGroupContacts(
    @Param('groupId') groupId: string,
    @Body()
    body: {
      filter: {
        booth_status?: string[];
        ac_ids?: string[];
        contact_role?: string;
      };
    },
  ) {
    const result = await this.boothSmsSyncService.syncGroupContacts(
      groupId,
      body.filter,
    );
    return {
      success: true,
      data: result,
    };
  }

  /**
   * Get sync group statistics
   */
  @Get('groups/:groupId/stats')
  async getSyncGroupStats(@Param('groupId') groupId: string) {
    const stats = await this.boothSmsSyncService.getSyncGroupStats(groupId);
    return {
      success: true,
      data: stats,
    };
  }

  /**
   * Clear all contacts from a sync group
   */
  @Delete('groups/:groupId/contacts')
  @HttpCode(HttpStatus.OK)
  async clearSyncGroup(@Param('groupId') groupId: string) {
    await this.boothSmsSyncService.clearSyncGroup(groupId);
    return {
      success: true,
      message: 'Sync group contacts cleared successfully',
    };
  }
}
