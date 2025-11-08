import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { SmsCampaign, CampaignStatus, CampaignType } from '../../entities/sms-campaign.entity';
import { SmsTemplate } from '../../entities/sms-template.entity';
import { SmsContact } from '../../entities/sms-contact.entity';
import { SmsContactGroup } from '../../entities/sms-contact-group.entity';
import { OutboundSMS, SMSStatus } from '../../entities/outbound-sms.entity';
import { SmsTemplateService } from '../sms-template/sms-template.service';
import { Fast2SMSProvider } from '../sms/providers/fast2sms.provider';
import { CreateSmsCampaignDto } from './dto/create-campaign.dto';

@Injectable()
export class SmsCampaignService {
  private readonly logger = new Logger(SmsCampaignService.name);

  constructor(
    @InjectRepository(SmsCampaign)
    private readonly campaignRepository: Repository<SmsCampaign>,
    @InjectRepository(SmsTemplate)
    private readonly templateRepository: Repository<SmsTemplate>,
    @InjectRepository(SmsContact)
    private readonly contactRepository: Repository<SmsContact>,
    @InjectRepository(SmsContactGroup)
    private readonly groupRepository: Repository<SmsContactGroup>,
    @InjectRepository(OutboundSMS)
    private readonly smsRepository: Repository<OutboundSMS>,
    private readonly templateService: SmsTemplateService,
    private readonly fast2smsProvider: Fast2SMSProvider,
  ) {}

  /**
   * Create a new SMS campaign
   */
  async create(createCampaignDto: CreateSmsCampaignDto): Promise<SmsCampaign> {
    // Validate template exists
    const template = await this.templateRepository.findOne({
      where: { id: createCampaignDto.template_id },
    });

    if (!template) {
      throw new NotFoundException(`Template with ID ${createCampaignDto.template_id} not found`);
    }

    // Get all target contacts
    const contacts = await this.getTargetContacts(createCampaignDto.targets);

    if (contacts.length === 0) {
      throw new BadRequestException('No target contacts found for this campaign');
    }

    // Clean empty strings (convert to undefined for proper database insertion)
    const cleanedData = {
      ...createCampaignDto,
      description: createCampaignDto.description?.trim() || undefined,
      scheduled_at: createCampaignDto.scheduled_at?.trim() || undefined,
      rule_id: createCampaignDto.rule_id?.trim() || undefined,
    };

    // Create campaign
    const campaign = this.campaignRepository.create({
      ...cleanedData,
      total_recipients: contacts.length,
      status: cleanedData.scheduled_at ? CampaignStatus.SCHEDULED : CampaignStatus.DRAFT,
    });

    const saved = await this.campaignRepository.save(campaign);
    this.logger.log(`Campaign created: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Get all target contacts for a campaign (updated)
   */
  private async getTargetContacts(targets: {
    contact_ids: string[];
    group_ids: string[];
  }): Promise<SmsContact[]> {
    this.logger.log(`[CAMPAIGN] Getting target contacts for targets: ${JSON.stringify(targets)}`);
    const contactSet = new Map<string, SmsContact>();

    // Add contacts from contact_ids
    if (targets.contact_ids && targets.contact_ids.length > 0) {
      this.logger.log(`[CAMPAIGN] Fetching ${targets.contact_ids.length} direct contacts...`);
      const directContacts = await this.contactRepository.find({
        where: {
          id: In(targets.contact_ids),
          active: true,
        },
        relations: ['contact', 'contact.booth'],
      });

      this.logger.log(`[CAMPAIGN] Found ${directContacts.length} direct contacts`);
      directContacts.forEach((contact, index) => {
        this.logger.log(`[CAMPAIGN] Direct contact ${index + 1}: ${contact.phone_e164}, contact_id=${contact.contact_id}, has contact relation=${!!contact.contact}, has booth relation=${!!contact.contact?.booth}`);
        contactSet.set(contact.id, contact);
      });
    }

    // Add contacts from group_ids
    if (targets.group_ids && targets.group_ids.length > 0) {
      this.logger.log(`[CAMPAIGN] Fetching contacts from ${targets.group_ids.length} groups...`);
      for (const groupId of targets.group_ids) {
        const group = await this.groupRepository.findOne({
          where: { id: groupId },
          relations: ['contacts', 'contacts.contact', 'contacts.contact.booth'],
        });

        if (group) {
          const contacts = group.contacts.filter(c => c.active);
          this.logger.log(`[CAMPAIGN] Group ${groupId}: Found ${contacts.length} contacts`);
          contacts.forEach((contact, index) => {
            this.logger.log(`[CAMPAIGN] Group contact ${index + 1}: ${contact.phone_e164}, contact_id=${contact.contact_id}, has contact relation=${!!contact.contact}, has booth relation=${!!contact.contact?.booth}`);
            contactSet.set(contact.id, contact);
          });
        }
      }
    }

    const finalContacts = Array.from(contactSet.values());
    this.logger.log(`[CAMPAIGN] Returning ${finalContacts.length} unique contacts`);
    return finalContacts;
  }

  /**
   * Execute a campaign (send SMS to all targets)
   */
  async executeCampaign(campaignId: string): Promise<{
    campaign_id: string;
    status: string;
    total_sent: number;
    total_failed: number;
    errors: Array<{ phone: string; error: string }>;
  }> {
    this.logger.log(`[CAMPAIGN] ========== EXECUTING CAMPAIGN ${campaignId} ==========`);

    const campaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
      relations: ['template'],
    });

    if (!campaign) {
      throw new NotFoundException(`Campaign with ID ${campaignId} not found`);
    }

    this.logger.log(`[CAMPAIGN] Campaign found: ${campaign.name}`);
    this.logger.log(`[CAMPAIGN] Template: ${campaign.template.name}`);
    this.logger.log(`[CAMPAIGN] Targets: ${JSON.stringify(campaign.targets)}`);

    // Only prevent re-execution if campaign is currently sending
    if (campaign.status === CampaignStatus.SENDING) {
      throw new BadRequestException('Campaign is already being sent');
    }

    // Allow re-execution of completed/failed campaigns by resetting counters
    if (campaign.status === CampaignStatus.COMPLETED || campaign.status === CampaignStatus.FAILED) {
      this.logger.log(`Re-executing campaign ${campaign.name} (${campaignId})`);
    }

    // Update campaign status
    campaign.status = CampaignStatus.SENDING;
    campaign.started_at = new Date();
    await this.campaignRepository.save(campaign);

    // Get target contacts
    this.logger.log(`[CAMPAIGN] Fetching target contacts...`);
    const contacts = await this.getTargetContacts(campaign.targets);
    this.logger.log(`[CAMPAIGN] Found ${contacts.length} target contacts`);

    let totalSent = 0;
    let totalFailed = 0;
    const errors: Array<{ phone: string; error: string; timestamp: string }> = [];

    // Send SMS to each contact
    for (const contact of contacts) {
      try {
        // Debug logging - using log() instead of debug() to ensure visibility
        this.logger.log(`[CAMPAIGN] Processing contact: ${contact.phone_e164}`);
        this.logger.log(`[CAMPAIGN] Contact ID: ${contact.id}`);
        this.logger.log(`[CAMPAIGN] Contact has contact_id field? ${!!contact.contact_id}`);
        this.logger.log(`[CAMPAIGN] Contact has booth contact relation? ${!!contact.contact}`);
        this.logger.log(`[CAMPAIGN] Booth contact has booth relation? ${!!contact.contact?.booth}`);
        this.logger.log(`[CAMPAIGN] Booth has token? ${!!contact.contact?.booth?.upload_token}`);
        this.logger.log(`[CAMPAIGN] Token value: "${contact.contact?.booth?.upload_token}"`);
        this.logger.log(`[CAMPAIGN] Custom fields: ${JSON.stringify(contact.custom_fields)}`);

        // Prepare template data by merging custom_fields with booth token
        const templateData = { ...contact.custom_fields };

        // Get the booth token
        const boothToken = contact.contact?.booth?.upload_token;

        // Log warning if no booth token found
        if (!boothToken) {
          this.logger.warn(`[CAMPAIGN] No booth token found for contact ${contact.phone_e164} (ID: ${contact.id})`);
          this.logger.warn(`[CAMPAIGN] - contact_id: ${contact.contact_id}`);
          this.logger.warn(`[CAMPAIGN] - contact relation loaded: ${!!contact.contact}`);
          if (contact.contact) {
            this.logger.warn(`[CAMPAIGN] - contact.booth_id: ${contact.contact.booth_id}`);
            this.logger.warn(`[CAMPAIGN] - booth relation loaded: ${!!contact.contact.booth}`);
          }
        }

        // Always set var1 (upload token from linked booth), use empty string as fallback
        templateData.var1 = boothToken || '';
        templateData.link = boothToken || '';
        templateData.token = boothToken || '';

        this.logger.log(`[CAMPAIGN] Template data after merge: ${JSON.stringify(templateData)}`);

        // Validate template data
        const validation = this.templateService.validateTemplateData(
          campaign.template,
          templateData,
        );

        if (!validation.valid) {
          throw new Error(
            `Missing required fields: ${validation.missing_variables.join(', ')}`,
          );
        }

        // For DLT templates, extract variable values in Fast2SMS format (pipe-separated)
        // For non-DLT, render the full message
        const variableValues = campaign.template.dlt_template_id
          ? this.templateService.extractVariableValues(campaign.template, templateData)
          : null;

        const renderedMessage = this.templateService.renderTemplate(
          campaign.template,
          templateData,
        );

        // Send via Fast2SMS (use variable values for DLT, full message otherwise)
        const result = await this.fast2smsProvider.sendSMS(
          contact.phone_e164,
          variableValues || renderedMessage,
          campaign.template.dlt_template_id,
        );

        // Create SMS log (always use rendered message for logging)
        // Since Fast2SMS returns immediate success/failure, treat success as delivered
        const smsLog = this.smsRepository.create({
          phone_e164: contact.phone_e164,
          template: campaign.template.name,
          body: renderedMessage,
          sent_at: new Date(),
          status: result.success ? SMSStatus.DELIVERED : SMSStatus.FAILED,
          provider_message_id: result.messageId,
          error: result.error,
          campaign_id: campaignId,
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
          await this.contactRepository.increment(
            { id: contact.id },
            'total_sms_delivered',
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
            timestamp: new Date().toISOString(),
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
          timestamp: new Date().toISOString(),
        });

        this.logger.error(`Failed to send SMS to ${contact.phone_e164}`, error);
      }
    }

    // Update campaign with results
    campaign.status =
      totalFailed === contacts.length ? CampaignStatus.FAILED : CampaignStatus.COMPLETED;
    campaign.completed_at = new Date();
    campaign.total_sent = totalSent;
    campaign.total_failed = totalFailed;
    campaign.total_pending = 0;
    campaign.error_log = errors;

    await this.campaignRepository.save(campaign);

    // Update template usage
    await this.templateService.incrementUsage(campaign.template_id);

    this.logger.log(
      `Campaign ${campaign.name} completed: ${totalSent} sent, ${totalFailed} failed`,
    );

    return {
      campaign_id: campaignId,
      status: campaign.status,
      total_sent: totalSent,
      total_failed: totalFailed,
      errors,
    };
  }

  /**
   * Get all campaigns with filtering
   */
  async findAll(params?: {
    status?: CampaignStatus;
    type?: CampaignType;
    page?: number;
    limit?: number;
  }): Promise<{
    data: SmsCampaign[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = params?.page || 1;
    const limit = params?.limit || 50;
    const skip = (page - 1) * limit;

    const queryBuilder = this.campaignRepository
      .createQueryBuilder('campaign')
      .leftJoinAndSelect('campaign.template', 'template');

    if (params?.status) {
      queryBuilder.andWhere('campaign.status = :status', { status: params.status });
    }

    if (params?.type) {
      queryBuilder.andWhere('campaign.type = :type', { type: params.type });
    }

    const total = await queryBuilder.getCount();

    const data = await queryBuilder
      .orderBy('campaign.created_at', 'DESC')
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
   * Get a single campaign by ID
   */
  async findOne(id: string): Promise<SmsCampaign> {
    const campaign = await this.campaignRepository.findOne({
      where: { id },
      relations: ['template'],
    });

    if (!campaign) {
      throw new NotFoundException(`Campaign with ID ${id} not found`);
    }

    return campaign;
  }

  /**
   * Cancel a scheduled campaign
   */
  async cancelCampaign(id: string): Promise<SmsCampaign> {
    const campaign = await this.findOne(id);

    if (campaign.status === CampaignStatus.COMPLETED) {
      throw new BadRequestException('Cannot cancel a completed campaign');
    }

    if (campaign.status === CampaignStatus.SENDING) {
      throw new BadRequestException('Cannot cancel a campaign that is currently sending');
    }

    campaign.status = CampaignStatus.CANCELLED;
    const saved = await this.campaignRepository.save(campaign);

    this.logger.log(`Campaign cancelled: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Get campaign statistics
   */
  async getStatistics(): Promise<{
    total_campaigns: number;
    active_campaigns: number;
    completed_campaigns: number;
    total_sms_sent: number;
    total_sms_failed: number;
    success_rate: number;
  }> {
    const total = await this.campaignRepository.count();
    const active = await this.campaignRepository.count({
      where: { status: In([CampaignStatus.DRAFT, CampaignStatus.SCHEDULED, CampaignStatus.SENDING]) },
    });
    const completed = await this.campaignRepository.count({
      where: { status: CampaignStatus.COMPLETED },
    });

    const stats = await this.campaignRepository
      .createQueryBuilder('campaign')
      .select('SUM(campaign.total_sent)', 'total_sent')
      .addSelect('SUM(campaign.total_failed)', 'total_failed')
      .getRawOne();

    const totalSent = parseInt(stats.total_sent) || 0;
    const totalFailed = parseInt(stats.total_failed) || 0;
    const successRate =
      totalSent + totalFailed > 0 ? (totalSent / (totalSent + totalFailed)) * 100 : 0;

    return {
      total_campaigns: total,
      active_campaigns: active,
      completed_campaigns: completed,
      total_sms_sent: totalSent,
      total_sms_failed: totalFailed,
      success_rate: Math.round(successRate * 100) / 100,
    };
  }

  /**
   * Delete a campaign
   */
  async remove(id: string): Promise<void> {
    const campaign = await this.findOne(id);

    if (campaign.status === CampaignStatus.SENDING) {
      throw new BadRequestException('Cannot delete a campaign that is currently sending');
    }

    await this.campaignRepository.remove(campaign);
    this.logger.log(`Campaign deleted: ${campaign.name} (${id})`);
  }
}
