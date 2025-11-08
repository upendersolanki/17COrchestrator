import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Between, LessThan, LessThanOrEqual } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SmsRule, RuleTriggerType, RuleStatus, RuleFrequency, SchedulingMode } from '../../entities/sms-rule.entity';
import { SmsRuleAcExecution, AcExecutionStatus } from '../../entities/sms-rule-ac-execution.entity';
import { SmsTemplate } from '../../entities/sms-template.entity';
import { SmsContact } from '../../entities/sms-contact.entity';
import { OutboundSMS, SMSStatus } from '../../entities/outbound-sms.entity';
import { SmsContactGroup } from '../../entities/sms-contact-group.entity';
import { AC } from '../../entities/ac.entity';
import { SmsTemplateService } from '../sms-template/sms-template.service';
import { Fast2SMSProvider } from '../sms/providers/fast2sms.provider';
import { BoothContactResolverService, ResolvedContact } from './booth-contact-resolver.service';
import { CreateSmsRuleDto } from './dto/create-rule.dto';
import { UpdateSmsRuleDto } from './dto/update-rule.dto';
import { getISTNow, createISTDate, formatISTDate, isISTTimePassed, getISTComponents, createUTCFromIST } from '../../utils/ist-timezone.util';

@Injectable()
export class SmsRuleService {
  private readonly logger = new Logger(SmsRuleService.name);

  constructor(
    @InjectRepository(SmsRule)
    private readonly ruleRepository: Repository<SmsRule>,
    @InjectRepository(SmsRuleAcExecution)
    private readonly acExecutionRepository: Repository<SmsRuleAcExecution>,
    @InjectRepository(SmsTemplate)
    private readonly templateRepository: Repository<SmsTemplate>,
    @InjectRepository(SmsContact)
    private readonly contactRepository: Repository<SmsContact>,
    @InjectRepository(SmsContactGroup)
    private readonly groupRepository: Repository<SmsContactGroup>,
    @InjectRepository(OutboundSMS)
    private readonly smsRepository: Repository<OutboundSMS>,
    @InjectRepository(AC)
    private readonly acRepository: Repository<AC>,
    private readonly templateService: SmsTemplateService,
    private readonly fast2smsProvider: Fast2SMSProvider,
    private readonly boothContactResolver: BoothContactResolverService,
  ) {}

  /**
   * Create a new SMS rule
   */
  async create(createRuleDto: CreateSmsRuleDto): Promise<SmsRule> {
    // Validate template exists
    const template = await this.templateRepository.findOne({
      where: { id: createRuleDto.template_id },
    });

    if (!template) {
      throw new NotFoundException(`Template with ID ${createRuleDto.template_id} not found`);
    }

    // Create rule
    const rule = this.ruleRepository.create({
      ...createRuleDto,
      status: RuleStatus.PAUSED, // Always start as paused
    });

    // Calculate next execution for time-based rules
    if (rule.trigger_type === RuleTriggerType.TIME_BASED) {
      rule.next_execution_at = this.calculateNextExecution(rule);
    }

    const saved = await this.ruleRepository.save(rule);
    this.logger.log(`Rule created: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Get all rules with filtering
   */
  async findAll(params?: {
    status?: RuleStatus;
    trigger_type?: RuleTriggerType;
    page?: number;
    limit?: number;
  }): Promise<{
    data: SmsRule[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = params?.page || 1;
    const limit = params?.limit || 50;
    const skip = (page - 1) * limit;

    const queryBuilder = this.ruleRepository
      .createQueryBuilder('rule')
      .leftJoinAndSelect('rule.template', 'template');

    if (params?.status) {
      queryBuilder.andWhere('rule.status = :status', { status: params.status });
    }

    if (params?.trigger_type) {
      queryBuilder.andWhere('rule.trigger_type = :trigger_type', {
        trigger_type: params.trigger_type,
      });
    }

    const total = await queryBuilder.getCount();

    const data = await queryBuilder
      .orderBy('rule.created_at', 'DESC')
      .skip(skip)
      .take(limit)
      .getMany();

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get a single rule by ID
   */
  async findOne(id: string): Promise<SmsRule> {
    const rule = await this.ruleRepository.findOne({
      where: { id },
      relations: ['template'],
    });

    if (!rule) {
      throw new NotFoundException(`Rule with ID ${id} not found`);
    }

    return rule;
  }

  /**
   * Update a rule
   */
  async update(id: string, updateRuleDto: UpdateSmsRuleDto): Promise<SmsRule> {
    const rule = await this.findOne(id);

    // If template changed, validate it exists
    if (updateRuleDto.template_id && updateRuleDto.template_id !== rule.template_id) {
      const template = await this.templateRepository.findOne({
        where: { id: updateRuleDto.template_id },
      });

      if (!template) {
        throw new NotFoundException(`Template with ID ${updateRuleDto.template_id} not found`);
      }
    }

    Object.assign(rule, updateRuleDto);

    // Recalculate next execution if trigger config changed
    if (
      rule.trigger_type === RuleTriggerType.TIME_BASED &&
      (updateRuleDto.trigger_config || updateRuleDto.frequency)
    ) {
      rule.next_execution_at = this.calculateNextExecution(rule);
    }

    // Recalculate next execution for booth-based rules with fixed date/time mode
    if (
      (rule.trigger_type === RuleTriggerType.BOOTH_BASED || rule.booth_targeting_enabled) &&
      rule.scheduling_mode === SchedulingMode.FIXED_DATE_TIME &&
      (updateRuleDto.trigger_config || updateRuleDto.scheduling_mode)
    ) {
      rule.next_execution_at = this.calculateFixedDateTimeExecution(rule);
    }

    const saved = await this.ruleRepository.save(rule);
    this.logger.log(`Rule updated: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Activate a rule
   */
  async activate(id: string): Promise<SmsRule> {
    const rule = await this.findOne(id);

    rule.status = RuleStatus.ACTIVE;

    // Calculate next execution for time-based rules
    if (rule.trigger_type === RuleTriggerType.TIME_BASED) {
      // Always recalculate on activation to handle cases where config changed or time passed
      rule.next_execution_at = this.calculateNextExecution(rule);

      // Check if scheduled time has already passed for ONCE frequency
      const now = new Date();
      if (rule.frequency === RuleFrequency.ONCE && rule.next_execution_at <= now) {
        this.logger.warn(
          `Rule ${rule.name} scheduled for past time ${formatISTDate(rule.next_execution_at)}. It will execute on next cron run.`
        );
      }
    }

    // Handle booth-based rules with different scheduling modes
    if (rule.trigger_type === RuleTriggerType.BOOTH_BASED || rule.booth_targeting_enabled) {
      if (rule.scheduling_mode === SchedulingMode.FIXED_DATE_TIME) {
        // For fixed date/time mode, calculate execution time from trigger_config
        rule.next_execution_at = this.calculateFixedDateTimeExecution(rule);

        // Check if scheduled time has already passed
        const now = new Date();
        if (rule.next_execution_at <= now) {
          this.logger.warn(
            `Booth rule ${rule.name} scheduled for past time ${formatISTDate(rule.next_execution_at)}. It will execute on next cron run.`
          );
        }
      } else if (
        rule.scheduling_mode === SchedulingMode.AC_ELECTION_START_TIME ||
        rule.scheduling_mode === SchedulingMode.AC_ELECTION_END_TIME
      ) {
        // For AC-based scheduling, create execution records for each AC
        await this.scheduleAcBasedExecutions(id);
      }
    }

    const saved = await this.ruleRepository.save(rule);
    this.logger.log(`Rule activated: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Pause a rule
   */
  async pause(id: string): Promise<SmsRule> {
    const rule = await this.findOne(id);

    rule.status = RuleStatus.PAUSED;

    const saved = await this.ruleRepository.save(rule);
    this.logger.log(`Rule paused: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Archive a rule
   */
  async archive(id: string): Promise<SmsRule> {
    const rule = await this.findOne(id);

    rule.status = RuleStatus.ARCHIVED;

    const saved = await this.ruleRepository.save(rule);
    this.logger.log(`Rule archived: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Delete a rule
   */
  async remove(id: string): Promise<void> {
    const rule = await this.findOne(id);

    await this.ruleRepository.remove(rule);
    this.logger.log(`Rule deleted: ${rule.name} (${id})`);
  }

  /**
   * Calculate next execution time for time-based rules
   * All times are calculated in IST (Indian Standard Time)
   */
  private calculateNextExecution(rule: SmsRule): Date {
    const nowIST = getISTNow();
    const config = rule.trigger_config;

    if (!config.time) {
      throw new BadRequestException('Time-based rules require a "time" in trigger_config');
    }

    let nextExecution: Date;

    // For ONCE frequency with start_date, use the specific date+time provided
    if (rule.frequency === RuleFrequency.ONCE && config.start_date) {
      nextExecution = createUTCFromIST(config.start_date, config.time);

      this.logger.log(
        `Calculated next execution for ONCE frequency - IST input: ${config.start_date} ${config.time}, UTC output: ${nextExecution.toISOString()} for rule ${rule.name}`,
      );

      return nextExecution;
    }

    // For recurring rules (or ONCE without start_date), create IST date with the configured time
    nextExecution = createISTDate(config.time);

    // If time has passed today in IST, move to next occurrence
    if (isISTTimePassed(nextExecution)) {
      switch (rule.frequency) {
        case RuleFrequency.DAILY:
          nextExecution.setDate(nextExecution.getDate() + 1);
          break;
        case RuleFrequency.WEEKLY:
          nextExecution.setDate(nextExecution.getDate() + 7);
          break;
        case RuleFrequency.MONTHLY:
          nextExecution.setMonth(nextExecution.getMonth() + 1);
          break;
        case RuleFrequency.ONCE:
          // For once without start_date, if time passed, execute tomorrow
          nextExecution.setDate(nextExecution.getDate() + 1);
          break;
      }
    }

    // For weekly rules, check if specific days are set
    if (rule.frequency === RuleFrequency.WEEKLY && config.days && Array.isArray(config.days)) {
      const currentDay = nextExecution.getDay();
      const targetDays = config.days.sort((a: number, b: number) => a - b);

      // Find next valid day
      let daysToAdd = 0;
      for (const day of targetDays) {
        if (day > currentDay) {
          daysToAdd = day - currentDay;
          break;
        }
      }

      // If no day found this week, go to first day next week
      if (daysToAdd === 0) {
        daysToAdd = 7 - currentDay + targetDays[0];
      }

      nextExecution.setDate(nextExecution.getDate() + daysToAdd);
    }

    this.logger.log(`Calculated next execution (IST): ${formatISTDate(nextExecution)} for rule ${rule.name}`);

    return nextExecution;
  }

  /**
   * Calculate execution time for fixed date/time booth-based rules
   * Combines fixed_date and fixed_time from trigger_config into a single Date
   */
  private calculateFixedDateTimeExecution(rule: SmsRule): Date {
    const config = rule.trigger_config;

    if (!config.fixed_date || !config.fixed_time) {
      throw new BadRequestException(
        'Fixed date/time rules require both "fixed_date" and "fixed_time" in trigger_config',
      );
    }

    const utcDate = createUTCFromIST(config.fixed_date, config.fixed_time);

    this.logger.log(
      `Calculated fixed date/time execution - IST input: ${config.fixed_date} ${config.fixed_time}, UTC output: ${utcDate.toISOString()} for rule ${rule.name}`,
    );

    return utcDate;
  }

  /**
   * Execute a rule manually
   */
  async executeRule(ruleId: string): Promise<{
    rule_id: string;
    total_sent: number;
    total_failed: number;
    errors: Array<{ phone: string; error: string }>;
  }> {
    const rule = await this.ruleRepository.findOne({
      where: { id: ruleId },
      relations: ['template'],
    });

    if (!rule) {
      throw new NotFoundException(`Rule with ID ${ruleId} not found`);
    }

    // Check if this is a booth-based rule
    if (rule.trigger_type === RuleTriggerType.BOOTH_BASED || rule.booth_targeting_enabled) {
      const result = await this.executeBoothBasedRule(rule);

      // Update rule statistics
      await this.ruleRepository.increment({ id: ruleId }, 'total_executions', 1);
      await this.ruleRepository.increment({ id: ruleId }, 'total_sent', result.total_sent);
      await this.ruleRepository.increment({ id: ruleId }, 'total_failed', result.total_failed);

      // Update rule object to match database values to prevent race condition
      rule.total_executions = (rule.total_executions || 0) + 1;
      rule.total_sent = (rule.total_sent || 0) + result.total_sent;
      rule.total_failed = (rule.total_failed || 0) + result.total_failed;

      // Update execution timestamp
      rule.last_executed_at = new Date();

      // For booth-based rules with ONCE frequency (fixed_date_time mode), pause after execution
      if (rule.frequency === RuleFrequency.ONCE && rule.scheduling_mode === SchedulingMode.FIXED_DATE_TIME) {
        rule.status = RuleStatus.PAUSED;
        rule.next_execution_at = null;
        this.logger.log(`Booth-based rule ${rule.name} (ONCE frequency) auto-paused after execution`);
      }

      await this.ruleRepository.save(rule);
      await this.templateService.incrementUsage(rule.template_id);

      return {
        rule_id: ruleId,
        total_sent: result.total_sent,
        total_failed: result.total_failed,
        errors: [],
      };
    }

    // Regular SMS Contact based execution below
    // Check rate limits
    const rateLimitCheck = await this.checkRateLimits(rule);
    if (!rateLimitCheck.allowed) {
      throw new BadRequestException(rateLimitCheck.reason);
    }

    // Get eligible contacts
    const contacts = await this.getEligibleContacts(rule);

    if (contacts.length === 0) {
      this.logger.warn(`No eligible contacts for rule: ${rule.name}`);
      return {
        rule_id: ruleId,
        total_sent: 0,
        total_failed: 0,
        errors: [],
      };
    }

    let totalSent = 0;
    let totalFailed = 0;
    const errors: Array<{ phone: string; error: string }> = [];

    // Send SMS to each contact
    for (const contact of contacts) {
      try {
        // Validate template data
        const validation = this.templateService.validateTemplateData(
          rule.template,
          contact.custom_fields,
        );

        if (!validation.valid) {
          throw new Error(
            `Missing required fields: ${validation.missing_variables.join(', ')}`,
          );
        }

        // Render template with contact data
        const message = this.templateService.renderTemplate(
          rule.template,
          contact.custom_fields,
        );

        // Send via Fast2SMS
        const result = await this.fast2smsProvider.sendSMS(
          contact.phone_e164,
          message,
          rule.template.dlt_template_id,
        );

        // Create SMS log
        const smsLog = this.smsRepository.create({
          phone_e164: contact.phone_e164,
          template: rule.template.name,
          body: message,
          sent_at: new Date(),
          status: result.success ? SMSStatus.DELIVERED : SMSStatus.FAILED,
          provider_message_id: result.messageId,
          error: result.error,
          rule_id: ruleId,
        });

        await this.smsRepository.save(smsLog);

        if (result.success) {
          totalSent++;

          // Update contact stats
          await this.contactRepository.increment(
            { id: contact.id },
            'total_sms_sent',
            1,
          );
          await this.contactRepository.update(contact.id, {
            last_sms_sent_at: new Date(),
          });
        } else {
          totalFailed++;
          errors.push({
            phone: contact.phone_e164,
            error: result.error || 'Unknown error',
          });

          await this.contactRepository.increment(
            { id: contact.id },
            'total_sms_failed',
            1,
          );
        }
      } catch (error) {
        totalFailed++;
        errors.push({
          phone: contact.phone_e164,
          error: error.message,
        });

        this.logger.error(`Failed to send SMS to ${contact.phone_e164}`, error);
      }
    }

    // Update rule statistics
    await this.ruleRepository.increment({ id: ruleId }, 'total_executions', 1);
    await this.ruleRepository.increment({ id: ruleId }, 'total_sent', totalSent);
    await this.ruleRepository.increment({ id: ruleId }, 'total_failed', totalFailed);

    // Update rule object to match database values to prevent race condition
    rule.total_executions = (rule.total_executions || 0) + 1;
    rule.total_sent = (rule.total_sent || 0) + totalSent;
    rule.total_failed = (rule.total_failed || 0) + totalFailed;
    rule.last_executed_at = new Date();

    // Calculate next execution for time-based rules
    if (rule.trigger_type === RuleTriggerType.TIME_BASED && rule.status === RuleStatus.ACTIVE) {
      if (rule.frequency === RuleFrequency.ONCE) {
        // Auto-pause once rules after execution
        rule.status = RuleStatus.PAUSED;
        rule.next_execution_at = null;
      } else {
        rule.next_execution_at = this.calculateNextExecution(rule);
      }
    }

    // Auto-pause on high failure rate
    if (
      rule.auto_pause_on_failure &&
      totalSent + totalFailed > 0
    ) {
      const failureRate = (totalFailed / (totalSent + totalFailed)) * 100;
      if (failureRate > rule.failure_threshold_percent) {
        rule.status = RuleStatus.PAUSED;
        this.logger.warn(
          `Rule ${rule.name} auto-paused due to high failure rate: ${failureRate.toFixed(2)}%`,
        );
      }
    }

    await this.ruleRepository.save(rule);

    // Update template usage
    await this.templateService.incrementUsage(rule.template_id);

    this.logger.log(
      `Rule ${rule.name} executed: ${totalSent} sent, ${totalFailed} failed`,
    );

    return {
      rule_id: ruleId,
      total_sent: totalSent,
      total_failed: totalFailed,
      errors,
    };
  }

  /**
   * Get eligible contacts for a rule based on conditions
   */
  private async getEligibleContacts(rule: SmsRule): Promise<SmsContact[]> {
    const conditions = rule.conditions || {};

    const queryBuilder = this.contactRepository
      .createQueryBuilder('contact')
      .where('contact.active = :active', { active: true })
      .andWhere('contact.is_dnd = :is_dnd', { is_dnd: false });

    // Filter by group - use INNER JOIN when filtering by specific group
    if (conditions.contact_group_id) {
      queryBuilder
        .innerJoin('contact.groups', 'group')
        .andWhere('group.id = :groupId', {
          groupId: conditions.contact_group_id,
        });
    }

    // Filter by tag
    if (conditions.tag) {
      queryBuilder.andWhere(':tag = ANY(contact.tags)', { tag: conditions.tag });
    }

    // Filter by custom fields (exact match)
    if (conditions.custom_field) {
      Object.entries(conditions.custom_field).forEach(([key, value], index) => {
        queryBuilder.andWhere(
          `contact.custom_fields->>'${key}' = :customValue${index}`,
          { [`customValue${index}`]: value },
        );
      });
    }

    // Apply cooldown filter - don't send to contacts who received SMS from this rule recently
    if (rule.cooldown_minutes > 0) {
      const cooldownDate = new Date();
      cooldownDate.setMinutes(cooldownDate.getMinutes() - rule.cooldown_minutes);

      // Get contacts who received SMS from this rule within cooldown period
      const recentRecipients = await this.smsRepository
        .createQueryBuilder('sms')
        .select('sms.phone_e164')
        .where('sms.template = :template', { template: rule.template.name })
        .andWhere('sms.sent_at >= :cooldownDate', { cooldownDate })
        .andWhere('sms.status = :status', { status: 'sent' })
        .getMany();

      const excludedPhones = recentRecipients.map((sms) => sms.phone_e164);

      if (excludedPhones.length > 0) {
        queryBuilder.andWhere('contact.phone_e164 NOT IN (:...excludedPhones)', {
          excludedPhones,
        });
      }
    }

    return queryBuilder.getMany();
  }

  /**
   * Check rate limits for a rule
   */
  private async checkRateLimits(rule: SmsRule): Promise<{
    allowed: boolean;
    reason?: string;
  }> {
    const now = new Date();

    // Check hourly limit
    if (rule.hourly_limit) {
      const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);

      const hourlySent = await this.smsRepository.count({
        where: {
          template: rule.template.name,
          sent_at: Between(hourAgo, now),
          status: SMSStatus.DELIVERED,
        },
      });

      if (hourlySent >= rule.hourly_limit) {
        return {
          allowed: false,
          reason: `Hourly limit reached: ${hourlySent}/${rule.hourly_limit}`,
        };
      }
    }

    // Check daily limit
    if (rule.daily_limit) {
      const startOfDay = new Date(now);
      startOfDay.setHours(0, 0, 0, 0);

      const dailySent = await this.smsRepository.count({
        where: {
          template: rule.template.name,
          sent_at: Between(startOfDay, now),
          status: SMSStatus.DELIVERED,
        },
      });

      if (dailySent >= rule.daily_limit) {
        return {
          allowed: false,
          reason: `Daily limit reached: ${dailySent}/${rule.daily_limit}`,
        };
      }
    }

    return { allowed: true };
  }

  /**
   * Scheduled job to execute time-based rules
   * Runs every minute to check for rules that need execution
   * Comparisons done in UTC to match database storage
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async executeScheduledRules(): Promise<void> {
    const now = new Date(); // Current UTC time for comparison
    const nowIST = getISTNow(); // For logging purposes only
    this.logger.debug(`[Cron] Checking for due rules at ${formatISTDate(nowIST)}`);

    // Find active rules (both time-based and booth-based with scheduled execution) that are due
    // Compare using UTC time to avoid timezone mismatch
    const dueRules = await this.ruleRepository.find({
      where: {
        status: RuleStatus.ACTIVE,
        next_execution_at: LessThanOrEqual(now),
      },
      relations: ['template'],
    });

    if (dueRules.length > 0) {
      this.logger.log(`[IST ${formatISTDate(nowIST)}] Found ${dueRules.length} rules due for execution`);

      for (const rule of dueRules) {
        try {
          this.logger.log(`[IST] Executing rule: ${rule.name} (type: ${rule.trigger_type}, scheduled for ${formatISTDate(rule.next_execution_at)})`);
          await this.executeRule(rule.id);
        } catch (error) {
          this.logger.error(
            `Failed to execute scheduled rule ${rule.name} (${rule.id})`,
            error,
          );
        }
      }
    }

    // Also check for AC-based executions
    try {
      await this.executeAcBasedRules();
    } catch (error) {
      this.logger.error('Failed to execute AC-based rules', error);
    }
  }

  /**
   * Get rule statistics
   */
  async getStatistics(): Promise<{
    total_rules: number;
    active_rules: number;
    paused_rules: number;
    total_executions: number;
    total_sms_sent: number;
    total_sms_failed: number;
    success_rate: number;
  }> {
    const total = await this.ruleRepository.count();
    const active = await this.ruleRepository.count({
      where: { status: RuleStatus.ACTIVE },
    });
    const paused = await this.ruleRepository.count({
      where: { status: RuleStatus.PAUSED },
    });

    const stats = await this.ruleRepository
      .createQueryBuilder('rule')
      .select('SUM(rule.total_executions)', 'total_executions')
      .addSelect('SUM(rule.total_sent)', 'total_sent')
      .addSelect('SUM(rule.total_failed)', 'total_failed')
      .getRawOne();

    const totalSent = parseInt(stats.total_sent) || 0;
    const totalFailed = parseInt(stats.total_failed) || 0;
    const successRate =
      totalSent + totalFailed > 0 ? (totalSent / (totalSent + totalFailed)) * 100 : 0;

    return {
      total_rules: total,
      active_rules: active,
      paused_rules: paused,
      total_executions: parseInt(stats.total_executions) || 0,
      total_sms_sent: totalSent,
      total_sms_failed: totalFailed,
      success_rate: Math.round(successRate * 100) / 100,
    };
  }

  /**
   * Schedule AC-based executions for a rule
   * Creates execution records for each AC at their specific election times
   */
  async scheduleAcBasedExecutions(ruleId: string): Promise<void> {
    const rule = await this.findOne(ruleId);

    if (
      rule.scheduling_mode !== SchedulingMode.AC_ELECTION_START_TIME &&
      rule.scheduling_mode !== SchedulingMode.AC_ELECTION_END_TIME
    ) {
      return;
    }

    const config = rule.trigger_config;
    const conditions = rule.conditions || {};

    // Get ACs to schedule for
    let acs: AC[];
    if (conditions.ac_ids && conditions.ac_ids.length > 0) {
      acs = await this.acRepository.find({
        where: { id: In(conditions.ac_ids) },
      });
    } else if (config.ac_ids && config.ac_ids.length > 0) {
      acs = await this.acRepository.find({
        where: { id: In(config.ac_ids) },
      });
    } else {
      // Schedule for all ACs
      acs = await this.acRepository.find();
    }

    if (acs.length === 0) {
      this.logger.warn(`No ACs found for rule ${rule.name}`);
      return;
    }

    // For each AC, create execution records based on trigger config
    for (const ac of acs) {
      const executionTimes = this.calculateAcExecutionTimes(rule, ac);

      for (const executionTime of executionTimes) {
        // Check if execution already exists
        const existing = await this.acExecutionRepository.findOne({
          where: {
            rule_id: ruleId,
            ac_id: ac.id,
            execution_time: executionTime,
          },
        });

        if (!existing) {
          await this.acExecutionRepository.save({
            rule_id: ruleId,
            ac_id: ac.id,
            execution_time: executionTime,
            status: AcExecutionStatus.PENDING,
          });
        }
      }
    }

    this.logger.log(
      `Scheduled AC-based executions for rule ${rule.name} across ${acs.length} ACs`,
    );
  }

  /**
   * Calculate execution times for an AC based on rule config and scheduling mode
   */
  private calculateAcExecutionTimes(rule: SmsRule, ac: AC): Date[] {
    const times: Date[] = [];

    // Parse AC election time
    const electionDate = new Date(ac.election_date);
    const [startHours, startMinutes] = ac.election_start_time.split(':').map(Number);
    const [endHours, endMinutes] = ac.election_end_time.split(':').map(Number);

    // Schedule based on the scheduling mode
    if (rule.scheduling_mode === SchedulingMode.AC_ELECTION_START_TIME) {
      // Schedule at election start time
      const executionTime = new Date(electionDate);
      executionTime.setHours(startHours, startMinutes, 0, 0);
      times.push(executionTime);
      this.logger.log(`Scheduled for AC ${ac.ac_name} at election start time: ${executionTime.toISOString()}`);
    } else if (rule.scheduling_mode === SchedulingMode.AC_ELECTION_END_TIME) {
      // Schedule at election end time
      const executionTime = new Date(electionDate);
      executionTime.setHours(endHours, endMinutes, 0, 0);
      times.push(executionTime);
      this.logger.log(`Scheduled for AC ${ac.ac_name} at election end time: ${executionTime.toISOString()}`);
    }

    return times;
  }

  /**
   * Execute pending AC-based rule executions
   * Called by the cron job
   */
  async executeAcBasedRules(): Promise<void> {
    const now = new Date();

    // Find pending AC executions that are due
    const pendingExecutions = await this.acExecutionRepository.find({
      where: {
        status: AcExecutionStatus.PENDING,
        execution_time: LessThan(now),
      },
      relations: ['rule', 'rule.template', 'ac'],
      take: 50, // Limit to prevent overload
    });

    if (pendingExecutions.length === 0) {
      return;
    }

    this.logger.log(
      `Found ${pendingExecutions.length} pending AC-based executions`,
    );

    for (const execution of pendingExecutions) {
      try {
        // Check if rule is still active
        if (execution.rule.status !== RuleStatus.ACTIVE) {
          execution.status = AcExecutionStatus.FAILED;
          execution.error_message = 'Rule is no longer active';
          await this.acExecutionRepository.save(execution);
          continue;
        }

        // Mark as in progress
        execution.status = AcExecutionStatus.IN_PROGRESS;
        execution.executed_at = new Date();
        await this.acExecutionRepository.save(execution);

        // Execute the rule for this specific AC
        const result = await this.executeBoothBasedRule(
          execution.rule,
          execution.ac_id,
        );

        // Update execution record
        execution.status = AcExecutionStatus.COMPLETED;
        execution.total_sent = result.total_sent;
        execution.total_failed = result.total_failed;
        await this.acExecutionRepository.save(execution);

        this.logger.log(
          `AC execution completed: Rule ${execution.rule.name}, AC ${execution.ac.ac_name}, Sent: ${result.total_sent}`,
        );
      } catch (error) {
        this.logger.error(
          `Failed to execute AC-based rule ${execution.rule.name} for AC ${execution.ac.ac_name}`,
          error,
        );

        execution.status = AcExecutionStatus.FAILED;
        execution.error_message = error.message;
        await this.acExecutionRepository.save(execution);
      }
    }
  }

  /**
   * Execute a booth-based rule for a specific AC
   */
  private async executeBoothBasedRule(
    rule: SmsRule,
    acId?: string,
  ): Promise<{
    total_sent: number;
    total_failed: number;
  }> {
    // Check rate limits
    const rateLimitCheck = await this.checkRateLimits(rule);
    if (!rateLimitCheck.allowed) {
      throw new BadRequestException(rateLimitCheck.reason);
    }

    // Get booth contacts using the resolver
    const conditions = rule.conditions || {};
    const resolverConditions = {
      booth_status: conditions.booth_status,
      ac_ids: acId ? [acId] : conditions.ac_ids,
      contact_role: conditions.contact_role,
      include_escalation: conditions.include_escalation,
    };

    const boothContacts = await this.boothContactResolver.resolveBoothTargets(
      resolverConditions,
    );

    if (boothContacts.length === 0) {
      this.logger.warn(
        `No booth contacts found for rule: ${rule.name}${acId ? ` in AC ${acId}` : ''}`,
      );
      return { total_sent: 0, total_failed: 0 };
    }

    let totalSent = 0;
    let totalFailed = 0;

    // Send SMS to each contact
    for (const contact of boothContacts) {
      try {
        // Merge contact custom_fields with booth data
        const templateData = {
          ...contact.custom_fields,
          name: contact.name,
          booth_number: contact.booth_number,
          ac_name: contact.ac_name,
          booth_status: contact.booth_status,
          role: contact.role,
        };

        // Validate template data
        const validation = this.templateService.validateTemplateData(
          rule.template,
          templateData,
        );

        if (!validation.valid) {
          throw new Error(
            `Missing required fields: ${validation.missing_variables.join(', ')}`,
          );
        }

        // For DLT templates, extract variable values (pipe-separated)
        // For non-DLT templates, render the full message
        let messageToSend: string;
        let messageForLog: string;

        if (rule.template.dlt_template_id) {
          // DLT template: extract pipe-separated variable values
          messageToSend = this.templateService.extractVariableValues(
            rule.template,
            templateData,
          );
          // Render full message for logging
          messageForLog = this.templateService.renderTemplate(
            rule.template,
            templateData,
          );
        } else {
          // Non-DLT template: render full message
          messageToSend = this.templateService.renderTemplate(
            rule.template,
            templateData,
          );
          messageForLog = messageToSend;
        }

        // Send via Fast2SMS
        const result = await this.fast2smsProvider.sendSMS(
          contact.phone_e164,
          messageToSend,
          rule.template.dlt_template_id,
        );

        // Create SMS log (use the full rendered message for display)
        await this.smsRepository.save({
          booth_id: contact.custom_fields?.booth_id || null,
          phone_e164: contact.phone_e164,
          role: contact.role || null,
          template: rule.template.name,
          body: messageForLog,
          sent_at: new Date(),
          status: result.success ? SMSStatus.DELIVERED : SMSStatus.FAILED,
          provider_message_id: result.messageId,
          error: result.error,
          rule_id: rule.id,
        });

        if (result.success) {
          totalSent++;
        } else {
          totalFailed++;
        }
      } catch (error) {
        totalFailed++;
        this.logger.error(
          `Failed to send SMS to ${contact.phone_e164}`,
          error,
        );
      }
    }

    return { total_sent: totalSent, total_failed: totalFailed };
  }
}
