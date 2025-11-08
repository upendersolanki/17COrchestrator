import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ContactService } from './contact.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { BulkImportContactsDto } from './dto/bulk-import-contacts.dto';

@ApiTags('Contacts')
@ApiBearerAuth()
@Controller('contacts')
export class ContactController {
  constructor(private readonly contactService: ContactService) {}

  @Get()
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'List all contacts with filters' })
  async findAll(
    @Query('booth_id') booth_id?: string,
    @Query('ac_id') ac_id?: string,
    @Query('district') district?: string,
    @Query('role') role?: string,
    @Query('search') search?: string,
    @Query('active') active?: boolean,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.contactService.findAll({ booth_id, ac_id, district, role, search, active, page, limit });
  }

  @Get('booth/:boothId')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'Get all contacts for a booth' })
  async findByBooth(@Param('boothId') boothId: string) {
    return this.contactService.findByBooth(boothId);
  }

  @Get(':id')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'Get single contact' })
  async findOne(@Param('id') id: string) {
    return this.contactService.findOne(id);
  }

  @Post()
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Create contact' })
  async create(@Body() createContactDto: CreateContactDto) {
    return this.contactService.create(createContactDto);
  }

  @Post('bulk-import')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Bulk import contacts from CSV or array' })
  async bulkImport(@Body() bulkImportDto: BulkImportContactsDto) {
    let contacts;

    if (typeof bulkImportDto.data === 'string') {
      // CSV string
      contacts = this.contactService.parseCSV(bulkImportDto.data);
    } else {
      // Array of contacts
      contacts = bulkImportDto.data;
    }

    return this.contactService.bulkImport(contacts);
  }

  @Patch(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Update contact' })
  async update(
    @Param('id') id: string,
    @Body() updateContactDto: UpdateContactDto,
  ) {
    return this.contactService.update(id, updateContactDto);
  }

  @Delete(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Delete contact' })
  async delete(@Param('id') id: string) {
    return this.contactService.delete(id);
  }
}
