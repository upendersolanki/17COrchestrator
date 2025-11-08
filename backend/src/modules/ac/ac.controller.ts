import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { ACService } from './ac.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';
import { CreateACDto } from './dto/create-ac.dto';
import { UpdateACDto } from './dto/update-ac.dto';
import { BulkUpdateStatusDto } from './dto/bulk-update-status.dto';

@ApiTags('Assembly Constituencies')
@ApiBearerAuth()
@Controller('acs')
export class ACController {
  constructor(private readonly acService: ACService) {}

  @Get()
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'List all ACs with statistics' })
  async findAll(
    @Query('search') search?: string,
    @Query('is_active') is_active?: string,
    @Query('election_date') election_date?: string,
    @Query('state') state?: string,
    @Query('district') district?: string,
  ) {
    return this.acService.findAll({
      search,
      is_active: is_active !== undefined ? is_active === 'true' : undefined,
      election_date,
      state,
      district,
    });
  }

  @Get(':id')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'Get single AC with details' })
  async findOne(@Param('id') id: string) {
    return this.acService.findOne(id);
  }

  @Get(':id/stats')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'Get detailed statistics for AC' })
  async getStats(@Param('id') id: string) {
    return this.acService.getStats(id);
  }

  @Post()
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Create new AC' })
  async create(@Body() createACDto: CreateACDto) {
    return this.acService.create(createACDto);
  }

  @Patch(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Update AC' })
  async update(
    @Param('id') id: string,
    @Body() updateACDto: UpdateACDto,
  ) {
    return this.acService.update(id, updateACDto);
  }

  @Delete(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Delete AC (only if no booths)' })
  async delete(@Param('id') id: string) {
    return this.acService.delete(id);
  }

  @Post('bulk-update-status')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Bulk activate or deactivate ACs' })
  async bulkUpdateStatus(@Body() bulkUpdateStatusDto: BulkUpdateStatusDto) {
    return this.acService.bulkUpdateStatus(
      bulkUpdateStatusDto.ac_ids,
      bulkUpdateStatusDto.is_active,
    );
  }

  @Post('bulk-import-csv')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Bulk import ACs from CSV file' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async bulkImportCSV(@UploadedFile() file: any) {
    if (!file) {
      return { error: 'No file uploaded' };
    }

    return this.acService.bulkImportFromCSV(file.buffer);
  }
}
