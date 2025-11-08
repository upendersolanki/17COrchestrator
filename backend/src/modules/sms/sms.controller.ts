import { Controller, Post, Get, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SMSService } from './sms.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';

@ApiTags('SMS')
@ApiBearerAuth()
@Controller('sms')
export class SMSController {
  constructor(private readonly smsService: SMSService) {}

  @Post('blast-initial')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Send initial upload links to all workers' })
  async blastInitial(
    @Body() body: { ac_id?: string; booth_ids?: string[] },
  ) {
    // If booth_ids provided, use them directly
    // Otherwise, fetch all booth IDs for the given AC
    // Implementation depends on how you want to handle this
    const boothIds = body.booth_ids || [];
    return this.smsService.sendInitialSMS(boothIds);
  }

  @Get('logs')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get SMS logs for a booth' })
  async getLogs(@Query('booth_id') boothId: string) {
    return this.smsService.getSMSLogs(boothId);
  }

  @Post(':id/update-status')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Update SMS delivery status' })
  async updateStatus(@Param('id') id: string) {
    await this.smsService.updateDeliveryStatus(id);
    return { ok: true };
  }

  @Post('send-custom')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Send custom SMS to phone number(s)' })
  async sendCustom(
    @Body()
    body: {
      phones: string[];
      message: string;
      templateId?: string;
    },
  ) {
    return this.smsService.sendCustomSMS(body.phones, body.message, body.templateId);
  }

  @Get('logs/all')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get all SMS logs with pagination and filtering' })
  async getAllLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('phone') phone?: string,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string,
  ) {
    return this.smsService.getAllSMSLogs({
      page: page ? parseInt(page) : undefined,
      limit: limit ? parseInt(limit) : undefined,
      status: status as any,
      phone,
      startDate,
      endDate,
    });
  }

  @Post(':id/resend')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Resend a failed SMS' })
  async resend(@Param('id') id: string) {
    return this.smsService.resendSMS(id);
  }

  @Get('logs/statistics')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get SMS logs statistics across all pages' })
  async getStatistics(
    @Query('status') status?: string,
    @Query('phone') phone?: string,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string,
  ) {
    return this.smsService.getSMSStatistics({
      status: status as any,
      phone,
      startDate,
      endDate,
    });
  }

  @Post('logs/bulk-delete')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Bulk delete SMS logs' })
  async bulkDelete(@Body() body: { ids: string[] }) {
    return this.smsService.bulkDeleteSMS(body.ids);
  }
}
