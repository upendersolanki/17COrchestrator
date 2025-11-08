import { Injectable, Logger, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, In } from 'typeorm';
import { SmsContact } from '../../entities/sms-contact.entity';
import { SmsContactGroup } from '../../entities/sms-contact-group.entity';
import { Contact } from '../../entities/contact.entity';
import { CreateSmsContactDto } from './dto/create-contact.dto';
import { UpdateSmsContactDto } from './dto/update-contact.dto';
import { ImportContactsDto } from './dto/import-contacts.dto';

@Injectable()
export class SmsContactService {
  private readonly logger = new Logger(SmsContactService.name);

  constructor(
    @InjectRepository(SmsContact)
    private readonly contactRepository: Repository<SmsContact>,
    @InjectRepository(SmsContactGroup)
    private readonly groupRepository: Repository<SmsContactGroup>,
    @InjectRepository(Contact)
    private readonly boothContactRepository: Repository<Contact>,
  ) {}

  /**
   * Validate phone number format (E.164)
   */
  private validatePhoneNumber(phone: string): boolean {
    // E.164 format: +[country code][number]
    const e164Regex = /^\+[1-9]\d{1,14}$/;
    return e164Regex.test(phone);
  }

  /**
   * Create a new SMS contact
   */
  async create(createContactDto: CreateSmsContactDto): Promise<SmsContact> {
    // Validate phone number
    if (!this.validatePhoneNumber(createContactDto.phone_e164)) {
      throw new BadRequestException(`Invalid phone number format: ${createContactDto.phone_e164}. Must be in E.164 format (e.g., +919876543210)`);
    }

    // Check if contact already exists
    const existing = await this.contactRepository.findOne({
      where: { phone_e164: createContactDto.phone_e164 },
    });

    if (existing) {
      throw new ConflictException(`Contact with phone number ${createContactDto.phone_e164} already exists`);
    }

    // Extract group IDs
    const { group_ids, ...contactData } = createContactDto;

    const contact = this.contactRepository.create(contactData);

    // Handle group associations
    if (group_ids && group_ids.length > 0) {
      const groups = await this.groupRepository.findBy({
        id: In(group_ids),
      });

      if (groups.length !== group_ids.length) {
        throw new BadRequestException('One or more group IDs are invalid');
      }

      contact.groups = groups;
    }

    const saved = await this.contactRepository.save(contact);

    // Update group member counts
    if (group_ids && group_ids.length > 0) {
      await this.updateGroupMemberCounts(group_ids);
    }

    this.logger.log(`SMS contact created: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Get all contacts with optional filtering
   */
  async findAll(params?: {
    search?: string;
    active?: boolean;
    is_dnd?: boolean;
    tag?: string;
    group_id?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    data: SmsContact[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = params?.page || 1;
    const limit = params?.limit || 50;
    const skip = (page - 1) * limit;

    const queryBuilder = this.contactRepository
      .createQueryBuilder('contact')
      .leftJoinAndSelect('contact.groups', 'group');

    // Apply filters
    if (params?.search) {
      queryBuilder.andWhere(
        '(contact.name ILIKE :search OR contact.phone_e164 LIKE :search OR contact.email ILIKE :search)',
        { search: `%${params.search}%` },
      );
    }

    if (params?.active !== undefined) {
      queryBuilder.andWhere('contact.active = :active', { active: params.active });
    }

    if (params?.is_dnd !== undefined) {
      queryBuilder.andWhere('contact.is_dnd = :is_dnd', { is_dnd: params.is_dnd });
    }

    if (params?.tag) {
      queryBuilder.andWhere('contact.tags @> :tag', {
        tag: JSON.stringify([params.tag]),
      });
    }

    if (params?.group_id) {
      queryBuilder.andWhere('group.id = :group_id', { group_id: params.group_id });
    }

    // Get total count
    const total = await queryBuilder.getCount();

    // Get paginated results
    const data = await queryBuilder
      .orderBy('contact.created_at', 'DESC')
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
   * Get a single contact by ID
   */
  async findOne(id: string): Promise<SmsContact> {
    const contact = await this.contactRepository.findOne({
      where: { id },
      relations: ['groups'],
    });

    if (!contact) {
      throw new NotFoundException(`Contact with ID ${id} not found`);
    }

    return contact;
  }

  /**
   * Update a contact
   */
  async update(id: string, updateContactDto: UpdateSmsContactDto): Promise<SmsContact> {
    const contact = await this.findOne(id);

    // Validate phone number if it's being changed
    if (updateContactDto.phone_e164 && updateContactDto.phone_e164 !== contact.phone_e164) {
      if (!this.validatePhoneNumber(updateContactDto.phone_e164)) {
        throw new BadRequestException(`Invalid phone number format: ${updateContactDto.phone_e164}`);
      }

      // Check if new phone number already exists
      const existing = await this.contactRepository.findOne({
        where: { phone_e164: updateContactDto.phone_e164 },
      });

      if (existing) {
        throw new ConflictException(`Contact with phone number ${updateContactDto.phone_e164} already exists`);
      }
    }

    // Extract group IDs
    const { group_ids, ...contactData } = updateContactDto;

    // Update basic fields
    Object.assign(contact, contactData);

    // Handle group associations
    let affectedGroupIds: string[] = [];
    if (group_ids) {
      const oldGroupIds = contact.groups?.map((g) => g.id) || [];

      if (group_ids.length > 0) {
        const groups = await this.groupRepository.findBy({
          id: In(group_ids),
        });

        if (groups.length !== group_ids.length) {
          throw new BadRequestException('One or more group IDs are invalid');
        }

        contact.groups = groups;
      } else {
        contact.groups = [];
      }

      // Collect all affected groups (both old and new)
      affectedGroupIds = [...new Set([...oldGroupIds, ...group_ids])];
    }

    const saved = await this.contactRepository.save(contact);

    // Update group member counts AFTER saving the contact
    if (affectedGroupIds.length > 0) {
      await this.updateGroupMemberCounts(affectedGroupIds);
    }

    this.logger.log(`SMS contact updated: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Delete a contact
   */
  async remove(id: string): Promise<void> {
    const contact = await this.findOne(id);
    const groupIds = contact.groups?.map((g) => g.id) || [];

    await this.contactRepository.remove(contact);

    // Update group member counts
    if (groupIds.length > 0) {
      await this.updateGroupMemberCounts(groupIds);
    }

    this.logger.log(`SMS contact deleted: ${contact.name} (${id})`);
  }

  /**
   * Bulk import contacts from CSV data
   */
  async bulkImport(importData: ImportContactsDto): Promise<{
    total: number;
    successful: number;
    failed: number;
    errors: Array<{ row: number; phone: string; error: string }>;
  }> {
    const errors = [];
    let successful = 0;
    let failed = 0;
    const affectedGroupIds = new Set<string>();

    for (let i = 0; i < importData.contacts.length; i++) {
      const contactData = importData.contacts[i];

      try {
        // Validate phone number
        if (!this.validatePhoneNumber(contactData.phone_e164)) {
          throw new Error('Invalid phone number format');
        }

        // Check if contact already exists
        const existing = await this.contactRepository.findOne({
          where: { phone_e164: contactData.phone_e164 },
          relations: ['groups'],
        });

        if (existing) {
          // Update existing contact
          const { group_ids, ...updateData } = contactData;

          // Track old groups
          if (existing.groups) {
            existing.groups.forEach((g) => affectedGroupIds.add(g.id));
          }

          Object.assign(existing, updateData);

          if (group_ids && group_ids.length > 0) {
            const groups = await this.groupRepository.findBy({
              id: In(group_ids),
            });
            existing.groups = groups;
            // Track new groups
            groups.forEach((g) => affectedGroupIds.add(g.id));
          }

          await this.contactRepository.save(existing);
          successful++;
        } else {
          // Create new contact
          const { group_ids, ...newContactData } = contactData;
          const contact = this.contactRepository.create(newContactData);

          if (group_ids && group_ids.length > 0) {
            const groups = await this.groupRepository.findBy({
              id: In(group_ids),
            });
            contact.groups = groups;
            // Track groups
            groups.forEach((g) => affectedGroupIds.add(g.id));
          }

          await this.contactRepository.save(contact);
          successful++;
        }
      } catch (error) {
        failed++;
        errors.push({
          row: i + 1,
          phone: contactData.phone_e164,
          error: error.message,
        });
        this.logger.error(`Failed to import contact ${contactData.phone_e164}`, error);
      }
    }

    // Update group member counts for all affected groups
    if (affectedGroupIds.size > 0) {
      await this.updateGroupMemberCounts(Array.from(affectedGroupIds));
    }

    this.logger.log(`Bulk import completed: ${successful} successful, ${failed} failed`);

    return {
      total: importData.contacts.length,
      successful,
      failed,
      errors,
    };
  }

  /**
   * Export contacts to CSV format
   */
  async exportToCSV(params?: {
    active?: boolean;
    is_dnd?: boolean;
    group_id?: string;
  }): Promise<string> {
    const queryBuilder = this.contactRepository
      .createQueryBuilder('contact')
      .leftJoinAndSelect('contact.groups', 'group');

    // Apply filters
    if (params?.active !== undefined) {
      queryBuilder.andWhere('contact.active = :active', { active: params.active });
    }

    if (params?.is_dnd !== undefined) {
      queryBuilder.andWhere('contact.is_dnd = :is_dnd', { is_dnd: params.is_dnd });
    }

    if (params?.group_id) {
      queryBuilder.andWhere('group.id = :group_id', { group_id: params.group_id });
    }

    const contacts = await queryBuilder.getMany();

    // Build CSV
    const headers = [
      'name',
      'phone_e164',
      'email',
      'tags',
      'active',
      'is_dnd',
      'notes',
      'groups',
      'custom_fields',
    ];

    const rows = contacts.map((contact) => [
      contact.name,
      contact.phone_e164,
      contact.email || '',
      contact.tags.join(';') || '',
      contact.active ? 'true' : 'false',
      contact.is_dnd ? 'true' : 'false',
      contact.notes || '',
      contact.groups?.map((g) => g.name).join(';') || '',
      JSON.stringify(contact.custom_fields),
    ]);

    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');

    return csv;
  }

  /**
   * Update group member counts
   */
  private async updateGroupMemberCounts(groupIds: string[]): Promise<void> {
    for (const groupId of groupIds) {
      const count = await this.contactRepository
        .createQueryBuilder('contact')
        .leftJoin('contact.groups', 'group')
        .where('group.id = :groupId', { groupId })
        .getCount();

      await this.groupRepository.update(groupId, { member_count: count });
    }
  }

  /**
   * Increment SMS statistics for a contact
   */
  async incrementSMSStats(id: string, type: 'sent' | 'delivered' | 'failed'): Promise<void> {
    const contact = await this.findOne(id);

    if (type === 'sent') {
      contact.total_sms_sent += 1;
      contact.last_sms_sent_at = new Date();
    } else if (type === 'delivered') {
      contact.total_sms_delivered += 1;
    } else if (type === 'failed') {
      contact.total_sms_failed += 1;
    }

    await this.contactRepository.save(contact);
  }

  /**
   * Get contacts by group ID
   */
  async findByGroup(groupId: string): Promise<SmsContact[]> {
    return this.contactRepository
      .createQueryBuilder('contact')
      .leftJoin('contact.groups', 'group')
      .where('group.id = :groupId', { groupId })
      .andWhere('contact.active = :active', { active: true })
      .getMany();
  }

  /**
   * Get contacts by tag
   */
  async findByTag(tag: string): Promise<SmsContact[]> {
    return this.contactRepository
      .createQueryBuilder('contact')
      .where('contact.tags @> :tag', { tag: JSON.stringify([tag]) })
      .andWhere('contact.active = :active', { active: true })
      .getMany();
  }

  /**
   * Sync booth/AC contacts to SMS contacts
   * This allows booth contacts to be added to SMS groups and automation rules
   */
  async syncFromBoothContacts(params?: {
    contact_ids?: string[];
    active_only?: boolean;
    update_existing?: boolean;
  }): Promise<{
    total: number;
    synced: number;
    skipped: number;
    errors: Array<{ contact_id: string; phone: string; error: string }>;
  }> {
    const errors = [];
    let synced = 0;
    let skipped = 0;

    // Build query for booth contacts
    const queryBuilder = this.boothContactRepository
      .createQueryBuilder('contact')
      .leftJoinAndSelect('contact.booth', 'booth')
      .leftJoinAndSelect('booth.ac', 'ac');

    // Apply filters
    if (params?.contact_ids && params.contact_ids.length > 0) {
      queryBuilder.andWhere('contact.id IN (:...ids)', { ids: params.contact_ids });
    }

    if (params?.active_only !== false) {
      queryBuilder.andWhere('contact.active = :active', { active: true });
    }

    const boothContacts = await queryBuilder.getMany();

    for (const boothContact of boothContacts) {
      try {
        // Validate phone number
        if (!this.validatePhoneNumber(boothContact.phone_e164)) {
          errors.push({
            contact_id: boothContact.id,
            phone: boothContact.phone_e164,
            error: 'Invalid phone number format (not E.164)',
          });
          skipped++;
          continue;
        }

        // Check if SMS contact already exists for this phone number
        let smsContact = await this.contactRepository.findOne({
          where: { phone_e164: boothContact.phone_e164 },
          relations: ['contact'],
        });

        if (smsContact) {
          if (params?.update_existing) {
            // Update existing SMS contact
            smsContact.name = boothContact.contact_name;
            smsContact.contact_id = boothContact.id;
            smsContact.active = boothContact.active;
            smsContact.tags = [boothContact.role, ...(boothContact.booth?.ac?.ac_name ? [boothContact.booth.ac.ac_name] : [])];
            smsContact.custom_fields = {
              role: boothContact.role,
              booth_number: boothContact.booth?.booth_number?.toString() || '',
              booth_name: boothContact.booth?.booth_name || '',
              ac_number: boothContact.booth?.ac?.ac_number?.toString() || '',
              ac_name: boothContact.booth?.ac?.ac_name || '',
              priority: boothContact.priority.toString(),
              language: boothContact.language,
            };

            await this.contactRepository.save(smsContact);
            synced++;
          } else {
            // Contact exists but not linked - link it
            if (!smsContact.contact_id) {
              smsContact.contact_id = boothContact.id;
              await this.contactRepository.save(smsContact);
              synced++;
            } else {
              skipped++;
            }
          }
        } else {
          // Create new SMS contact
          smsContact = this.contactRepository.create({
            name: boothContact.contact_name,
            phone_e164: boothContact.phone_e164,
            contact_id: boothContact.id,
            active: boothContact.active,
            tags: [boothContact.role, ...(boothContact.booth?.ac?.ac_name ? [boothContact.booth.ac.ac_name] : [])],
            custom_fields: {
              role: boothContact.role,
              booth_number: boothContact.booth?.booth_number?.toString() || '',
              booth_name: boothContact.booth?.booth_name || '',
              ac_number: boothContact.booth?.ac?.ac_number?.toString() || '',
              ac_name: boothContact.booth?.ac?.ac_name || '',
              priority: boothContact.priority.toString(),
              language: boothContact.language,
            },
          });

          await this.contactRepository.save(smsContact);
          synced++;
        }
      } catch (error) {
        errors.push({
          contact_id: boothContact.id,
          phone: boothContact.phone_e164,
          error: error.message,
        });
        skipped++;
        this.logger.error(`Failed to sync contact ${boothContact.phone_e164}`, error);
      }
    }

    this.logger.log(`Contact sync completed: ${synced} synced, ${skipped} skipped`);

    return {
      total: boothContacts.length,
      synced,
      skipped,
      errors,
    };
  }

  /**
   * Get all booth contacts that can be synced
   */
  async getAvailableBoothContacts(): Promise<Array<Contact & {
    booth?: any;
    is_synced: boolean;
    sms_contact_id?: string;
  }>> {
    const boothContacts = await this.boothContactRepository
      .createQueryBuilder('contact')
      .leftJoinAndSelect('contact.booth', 'booth')
      .leftJoinAndSelect('booth.ac', 'ac')
      .where('contact.active = :active', { active: true })
      .orderBy('contact.contact_name', 'ASC')
      .getMany();

    // Check which ones are already synced
    const result = await Promise.all(
      boothContacts.map(async (contact) => {
        const smsContact = await this.contactRepository.findOne({
          where: { contact_id: contact.id },
          select: ['id'],
        });

        return {
          ...contact,
          is_synced: !!smsContact,
          sms_contact_id: smsContact?.id,
        };
      }),
    );

    return result;
  }
}
