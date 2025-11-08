import { Controller, Post, Body, Ip, Headers, Param, Delete, HttpCode, HttpStatus, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';
import { UploadService } from './upload.service';
import { UploadImageDto } from './dto/upload-image.dto';
import { UploadByBoothDto } from './dto/upload-by-booth.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AC } from '../../entities/ac.entity';
import { Booth } from '../../entities/booth.entity';

@ApiTags('Upload')
@Controller('upload')
export class UploadController {
  constructor(
    private readonly uploadService: UploadService,
    @InjectRepository(AC)
    private readonly acRepository: Repository<AC>,
    @InjectRepository(Booth)
    private readonly boothRepository: Repository<Booth>,
  ) {}



  @Public()
  @Post()
  @ApiOperation({ summary: 'Upload Form 17C Part I image (public endpoint with signed token)' })
  async upload(
    @Body() dto: UploadImageDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.uploadService.processUpload(
      dto.token,
      dto.imageBase64,
      ip,
      userAgent,
    );
  }

  @Public()
  @Post('by-booth')
  @ApiOperation({ summary: 'Upload Form 17C Part I image by booth UID (public endpoint)' })
  async uploadByBooth(
    @Body() dto: UploadByBoothDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.uploadService.processUploadByBoothUid(
      dto.booth_uid,
      dto.imageBase64,
      ip,
      userAgent,
    );
  }

  @Public()
  @Get('acs')
  @ApiOperation({ summary: 'Get all active ACs (public endpoint for Form 17C upload)' })
  async getACs() {
    return this.acRepository.find({
      where: { is_active: true },
      order: { ac_number: 'ASC' },
    });
  }

  @Public()
  @Get('booths')
  @ApiOperation({ summary: 'Get booths by active AC (public endpoint for Form 17C upload)' })
  async getBooths(@Query('ac_id') ac_id?: string) {
    if (!ac_id) {
      return { data: [], total: 0 };
    }

    // Verify AC exists and is active
    const ac = await this.acRepository.findOne({
      where: { id: ac_id, is_active: true },
    });

    if (!ac) {
      return { data: [], total: 0, error: 'AC not found or inactive' };
    }

    const booths = await this.boothRepository.find({
      where: { ac_id },
      order: { booth_number: 'ASC' },
    });

    return { data: booths, total: booths.length };
  }

  @Post('verify')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Manually verify or invalidate uploads (batch)' })
  async verifyUploads(
    @Body() data: {
      upload_ids: string[];
      is_valid: boolean;
      remarks?: string;
    },
  ) {
    return this.uploadService.manuallyVerifyUploads(
      data.upload_ids,
      data.is_valid,
      data.remarks,
    );
  }

  @Delete()
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete selected uploads (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Uploads deleted successfully',
  })
  async deleteUploads(
    @Body() data: {
      upload_ids: string[];
    },
  ) {
    return this.uploadService.deleteUploads(data.upload_ids);
  }
}
