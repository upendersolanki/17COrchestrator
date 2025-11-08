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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SmsContactGroupService } from './sms-contact-group.service';
import { CreateSmsContactGroupDto } from './dto/create-group.dto';
import { UpdateSmsContactGroupDto } from './dto/update-group.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';

@ApiTags('SMS Contact Groups')
@ApiBearerAuth()
@Controller('sms-contact-groups')
export class SmsContactGroupController {
  constructor(private readonly groupService: SmsContactGroupService) {}

  @Post()
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Create a new SMS contact group' })
  async create(@Body() createGroupDto: CreateSmsContactGroupDto) {
    return this.groupService.create(createGroupDto);
  }

  @Get()
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get all SMS contact groups' })
  @ApiQuery({ name: 'active', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false })
  async findAll(
    @Query('active') active?: string,
    @Query('search') search?: string,
  ) {
    return this.groupService.findAll({
      active: active === 'true' ? true : active === 'false' ? false : undefined,
      search,
    });
  }

  @Get('statistics')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get group statistics' })
  async getStatistics() {
    return this.groupService.getStatistics();
  }

  @Post('recalculate-member-counts')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Recalculate member counts for all groups' })
  async recalculateMemberCounts() {
    return this.groupService.recalculateAllMemberCounts();
  }

  @Post('cleanup-orphaned-memberships')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Clean up orphaned group memberships (memberships to deleted groups)' })
  async cleanupOrphanedMemberships() {
    return this.groupService.cleanupOrphanedMemberships();
  }

  @Get(':id')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get a single SMS contact group by ID' })
  async findOne(@Param('id') id: string) {
    return this.groupService.findOne(id);
  }

  @Put(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Update an SMS contact group' })
  async update(
    @Param('id') id: string,
    @Body() updateGroupDto: UpdateSmsContactGroupDto,
  ) {
    return this.groupService.update(id, updateGroupDto);
  }

  @Delete(':id')
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an SMS contact group' })
  async remove(@Param('id') id: string) {
    await this.groupService.remove(id);
  }
}
