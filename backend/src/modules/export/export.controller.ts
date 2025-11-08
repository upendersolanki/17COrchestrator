import { Controller, Get, Query, Header, StreamableFile } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ExportService } from './export.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';
import { BoothStatus } from '../../entities/booth.entity';

@ApiTags('Exports')
@ApiBearerAuth()
@Controller('exports')
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  @Get('booths')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="booths-export.csv"')
  @ApiOperation({ summary: 'Export booths data as CSV' })
  @ApiQuery({ name: 'ac_id', required: false })
  @ApiQuery({ name: 'district', required: false })
  @ApiQuery({ name: 'status', required: false, enum: BoothStatus })
  async exportBooths(
    @Query('ac_id') ac_id?: string,
    @Query('district') district?: string,
    @Query('status') status?: BoothStatus,
  ) {
    const csv = await this.exportService.exportBoothsCSV({
      ac_id,
      district,
      status,
    });

    return csv;
  }

  @Get('contacts')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="contacts-export.csv"')
  @ApiOperation({ summary: 'Export contacts data as CSV' })
  @ApiQuery({ name: 'booth_id', required: false })
  @ApiQuery({ name: 'role', required: false })
  async exportContacts(
    @Query('booth_id') booth_id?: string,
    @Query('role') role?: string,
  ) {
    const csv = await this.exportService.exportContactsCSV({
      booth_id,
      role,
    });

    return csv;
  }

  @Get('images')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @Header('Content-Type', 'application/zip')
  @Header('Content-Disposition', 'attachment; filename="form17c-images.zip"')
  @ApiOperation({ summary: 'Export verified images as ZIP' })
  @ApiQuery({ name: 'ac_id', required: false })
  @ApiQuery({ name: 'district', required: false })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: [BoothStatus.VERIFIED, BoothStatus.SUBMITTED_UNVERIFIED],
  })
  async exportImages(
    @Query('ac_id') ac_id?: string,
    @Query('district') district?: string,
    @Query('status') status?: BoothStatus.VERIFIED | BoothStatus.SUBMITTED_UNVERIFIED,
  ) {
    const zipStream = await this.exportService.exportImagesZIP({
      ac_id,
      district,
      status,
    });

    return new StreamableFile(zipStream);
  }
}
