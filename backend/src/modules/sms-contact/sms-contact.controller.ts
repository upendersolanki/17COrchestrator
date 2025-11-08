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
  Header,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SmsContactService } from './sms-contact.service';
import { CreateSmsContactDto } from './dto/create-contact.dto';
import { UpdateSmsContactDto } from './dto/update-contact.dto';
import { ImportContactsDto } from './dto/import-contacts.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';

@ApiTags('SMS Contacts')
@ApiBearerAuth()
@Controller('sms-contacts')
export class SmsContactController {
  constructor(private readonly contactService: SmsContactService) {}

  @Post()
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Create a new SMS contact' })
  async create(@Body() createContactDto: CreateSmsContactDto) {
    return this.contactService.create(createContactDto);
  }

  @Get()
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get all SMS contacts with filtering and pagination' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'active', required: false, type: Boolean })
  @ApiQuery({ name: 'is_dnd', required: false, type: Boolean })
  @ApiQuery({ name: 'tag', required: false })
  @ApiQuery({ name: 'group_id', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async findAll(
    @Query('search') search?: string,
    @Query('active') active?: string,
    @Query('is_dnd') is_dnd?: string,
    @Query('tag') tag?: string,
    @Query('group_id') group_id?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.contactService.findAll({
      search,
      active: active === 'true' ? true : active === 'false' ? false : undefined,
      is_dnd: is_dnd === 'true' ? true : is_dnd === 'false' ? false : undefined,
      tag,
      group_id,
      page: page ? parseInt(page) : undefined,
      limit: limit ? parseInt(limit) : undefined,
    });
  }

  @Get('export')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Export contacts to CSV' })
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename=sms-contacts.csv')
  async exportCSV(
    @Query('active') active?: string,
    @Query('is_dnd') is_dnd?: string,
    @Query('group_id') group_id?: string,
  ) {
    return this.contactService.exportToCSV({
      active: active === 'true' ? true : active === 'false' ? false : undefined,
      is_dnd: is_dnd === 'true' ? true : is_dnd === 'false' ? false : undefined,
      group_id,
    });
  }

  @Get('by-group/:groupId')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get contacts by group ID' })
  async findByGroup(@Param('groupId') groupId: string) {
    return this.contactService.findByGroup(groupId);
  }

  @Get('by-tag/:tag')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get contacts by tag' })
  async findByTag(@Param('tag') tag: string) {
    return this.contactService.findByTag(tag);
  }

  @Get(':id')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get a single SMS contact by ID' })
  async findOne(@Param('id') id: string) {
    return this.contactService.findOne(id);
  }

  @Put(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Update an SMS contact' })
  async update(
    @Param('id') id: string,
    @Body() updateContactDto: UpdateSmsContactDto,
  ) {
    return this.contactService.update(id, updateContactDto);
  }

  @Delete(':id')
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an SMS contact' })
  async remove(@Param('id') id: string) {
    await this.contactService.remove(id);
  }

  @Post('bulk-import')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Bulk import contacts from CSV data' })
  async bulkImport(@Body() importData: ImportContactsDto) {
    return this.contactService.bulkImport(importData);
  }

  @Get('booth-contacts/available')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Get available booth/AC contacts for syncing' })
  async getAvailableBoothContacts() {
    return this.contactService.getAvailableBoothContacts();
  }

  @Post('sync-from-booth-contacts')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Sync booth/AC contacts to SMS contacts' })
  async syncFromBoothContacts(
    @Body() params?: {
      contact_ids?: string[];
      active_only?: boolean;
      update_existing?: boolean;
    },
  ) {
    return this.contactService.syncFromBoothContacts(params);
  }
}
