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
import { SmsRuleService } from './sms-rule.service';
import { BoothContactResolverService } from './booth-contact-resolver.service';
import { CreateSmsRuleDto } from './dto/create-rule.dto';
import { UpdateSmsRuleDto } from './dto/update-rule.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';
import { RuleStatus, RuleTriggerType } from '../../entities/sms-rule.entity';

@ApiTags('SMS Rules')
@ApiBearerAuth()
@Controller('sms-rules')
export class SmsRuleController {
  constructor(
    private readonly ruleService: SmsRuleService,
    private readonly boothContactResolver: BoothContactResolverService,
  ) {}

  @Post()
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Create a new SMS automation rule' })
  async create(@Body() createRuleDto: CreateSmsRuleDto) {
    return this.ruleService.create(createRuleDto);
  }

  @Get()
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get all SMS rules with filtering and pagination' })
  @ApiQuery({ name: 'status', required: false, enum: RuleStatus })
  @ApiQuery({ name: 'trigger_type', required: false, enum: RuleTriggerType })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async findAll(
    @Query('status') status?: RuleStatus,
    @Query('trigger_type') trigger_type?: RuleTriggerType,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ruleService.findAll({
      status,
      trigger_type,
      page: page ? parseInt(page) : undefined,
      limit: limit ? parseInt(limit) : undefined,
    });
  }

  @Get('statistics')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get rule statistics' })
  async getStatistics() {
    return this.ruleService.getStatistics();
  }

  @Get(':id')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Get a single SMS rule by ID' })
  async findOne(@Param('id') id: string) {
    return this.ruleService.findOne(id);
  }

  @Put(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Update an SMS rule' })
  async update(@Param('id') id: string, @Body() updateRuleDto: UpdateSmsRuleDto) {
    return this.ruleService.update(id, updateRuleDto);
  }

  @Post(':id/activate')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Activate a rule' })
  async activate(@Param('id') id: string) {
    return this.ruleService.activate(id);
  }

  @Post(':id/pause')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Pause a rule' })
  async pause(@Param('id') id: string) {
    return this.ruleService.pause(id);
  }

  @Post(':id/archive')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Archive a rule' })
  async archive(@Param('id') id: string) {
    return this.ruleService.archive(id);
  }

  @Post(':id/execute')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Execute a rule manually' })
  async execute(@Param('id') id: string) {
    return this.ruleService.executeRule(id);
  }

  @Post(':id/preview')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Preview booth-based rule targets' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async previewRuleTargets(
    @Param('id') id: string,
    @Query('limit') limit?: string,
  ) {
    const rule = await this.ruleService.findOne(id);

    if (!rule.booth_targeting_enabled && rule.trigger_type !== RuleTriggerType.BOOTH_BASED) {
      return {
        success: false,
        message: 'This rule does not use booth-based targeting',
      };
    }

    const conditions = rule.conditions || {};
    const resolverConditions = {
      booth_status: conditions.booth_status,
      ac_ids: conditions.ac_ids,
      contact_role: conditions.contact_role,
      include_escalation: conditions.include_escalation,
    };

    const previewLimit = limit ? parseInt(limit) : 10;
    const contacts = await this.boothContactResolver.getBoothTargetPreview(
      resolverConditions,
      previewLimit,
    );
    const totalCount = await this.boothContactResolver.getBoothTargetCount(resolverConditions);

    return {
      success: true,
      data: {
        rule_id: id,
        rule_name: rule.name,
        preview_count: contacts.length,
        total_count: totalCount,
        preview_limit: previewLimit,
        contacts,
      },
    };
  }

  @Post('booth-targets/preview')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER)
  @ApiOperation({ summary: 'Preview booth contacts with custom filters' })
  async previewBoothTargets(
    @Body()
    body: {
      booth_status?: string[];
      ac_ids?: string[];
      contact_role?: string;
      include_escalation?: boolean;
      limit?: number;
    },
  ) {
    const limit = body.limit || 10;
    const contacts = await this.boothContactResolver.getBoothTargetPreview(
      {
        booth_status: body.booth_status,
        ac_ids: body.ac_ids,
        contact_role: body.contact_role,
        include_escalation: body.include_escalation,
      },
      limit,
    );

    const totalCount = await this.boothContactResolver.getBoothTargetCount({
      booth_status: body.booth_status,
      ac_ids: body.ac_ids,
      contact_role: body.contact_role,
      include_escalation: body.include_escalation,
    });

    return {
      success: true,
      data: {
        preview_count: contacts.length,
        total_count: totalCount,
        preview_limit: limit,
        contacts,
      },
    };
  }

  @Delete(':id')
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an SMS rule' })
  async remove(@Param('id') id: string) {
    await this.ruleService.remove(id);
  }
}
