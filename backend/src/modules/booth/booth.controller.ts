import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  NotFoundException,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { BoothService } from './booth.service';
import { UploadService } from '../upload/upload.service';
import { AppSettingsService } from '../app-settings/app-settings.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { AdminRole } from '../../entities/admin-user.entity';
import { BoothStatus } from '../../entities/booth.entity';

@ApiTags('Booths')
@ApiBearerAuth()
@Controller('booths')
export class BoothController {
  constructor(
    private readonly boothService: BoothService,
    private readonly uploadService: UploadService,
    private readonly appSettingsService: AppSettingsService,
  ) {}

  @Public()
  @Get('validate/:booth_uid')
  @ApiOperation({ summary: 'Validate booth UID (public endpoint)' })
  async validateBoothUid(@Param('booth_uid') booth_uid: string) {
    const booth = await this.boothService.findByBoothUid(booth_uid);

    if (!booth) {
      throw new NotFoundException('Booth not found');
    }

    // Check if parent AC is active
    if (!booth.ac.is_active) {
      throw new NotFoundException('This booth is currently inactive. Please contact your administrator.');
    }

    return {
      valid: true,
      booth_uid: booth.booth_uid,
      booth_name: booth.booth_name,
      ac_number: booth.ac.ac_number,
      ac_name: booth.ac.ac_name,
    };
  }

  @Public()
  @Get('validate-token/:token')
  @ApiOperation({ summary: 'Validate upload token (public endpoint)' })
  async validateToken(@Param('token') token: string) {
    const { booth_uid } = await this.uploadService.verifyUploadToken(token);
    const booth = await this.boothService.findByBoothUid(booth_uid);

    if (!booth) {
      throw new NotFoundException('Booth not found');
    }

    // Check if parent AC is active
    if (!booth.ac.is_active) {
      throw new NotFoundException('This booth is currently inactive. Please contact your administrator.');
    }

    return {
      valid: true,
      booth_uid: booth.booth_uid,
      booth_name: booth.booth_name,
      ac_number: booth.ac.ac_number,
      ac_name: booth.ac.ac_name,
    };
  }

  @Get()
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'List all booths with filters' })
  async findAll(
    @Query('ac_id') ac_id?: string,
    @Query('district') district?: string,
    @Query('state') state?: string,
    @Query('status') status?: BoothStatus,
    @Query('reminder_cycle_gte') reminder_cycle_gte?: number,
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('election_date') election_date?: string,
    @Query('ac_is_active') ac_is_active?: string,
  ) {
    // Validate and sanitize reminder_cycle_gte - reject NaN and invalid values
    let validReminderCycle: number | undefined = undefined;
    if (reminder_cycle_gte !== undefined && reminder_cycle_gte !== null) {
      const parsed = Number(reminder_cycle_gte);
      if (!isNaN(parsed) && isFinite(parsed)) {
        validReminderCycle = parsed;
      }
    }

    return this.boothService.findAll({
      ac_id,
      district,
      state,
      status,
      reminder_cycle_gte: validReminderCycle,
      search,
      page,
      limit,
      election_date,
      ac_is_active: ac_is_active !== undefined ? ac_is_active === 'true' : undefined,
    });
  }

  @Get(':id')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'Get single booth' })
  async findOne(@Param('id') id: string) {
    return this.boothService.findOne(id);
  }

  @Post()
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Create booth' })
  async create(
    @Body()
    data: {
      ac_id: string;
      booth_number: number;
      booth_name: string;
    },
  ) {
    return this.boothService.create(data);
  }

  @Post('bulk')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Bulk create booths' })
  async createBulk(
    @Body()
    data: {
      booths: Array<{
        ac_id: string;
        booth_number: number;
        booth_name: string;
      }>;
    },
  ) {
    return this.boothService.createBulk(data.booths);
  }

  @Patch(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Update booth' })
  async update(
    @Param('id') id: string,
    @Body() data: { booth_name?: string; remarks?: string },
  ) {
    return this.boothService.update(id, data);
  }

  @Post(':id/verify')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Verify or reject booth submission' })
  async verify(
    @Param('id') id: string,
    @Body()
    data: {
      status: BoothStatus.VERIFIED | BoothStatus.INVALID;
      remarks?: string;
    },
  ) {
    return this.boothService.verify(id, data);
  }

  @Delete(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Delete booth' })
  async delete(@Param('id') id: string) {
    return this.boothService.delete(id);
  }

  @Get(':id/upload-link')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Generate upload link for booth' })
  async getUploadLink(@Param('id') id: string) {
    const booth = await this.boothService.findOne(id);
    const link = await this.uploadService.generateUploadLink(booth.booth_uid);

    return {
      booth_uid: booth.booth_uid,
      upload_link: link,
    };
  }

  @Get(':id/booth-url')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'Generate dynamic booth URL' })
  async getBoothUrl(@Param('id') id: string) {
    const booth = await this.boothService.findOne(id);
    const boothUrl = await this.appSettingsService.generateBoothUrl(booth.booth_uid);

    return {
      booth_id: booth.id,
      booth_uid: booth.booth_uid,
      booth_url: boothUrl,
    };
  }

  @Post('bulk-import-csv')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Bulk import Booths from CSV file' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async bulkImportCSV(@UploadedFile() file: any) {
    if (!file) {
      return { error: 'No file uploaded' };
    }

    return this.boothService.bulkImportFromCSV(file.buffer);
  }
}
