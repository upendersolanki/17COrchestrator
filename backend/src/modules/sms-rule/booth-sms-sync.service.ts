import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { SmsContact } from '../../entities/sms-contact.entity';
import { SmsContactGroup } from '../../entities/sms-contact-group.entity';
import { Contact } from '../../entities/contact.entity';
import { Booth } from '../../entities/booth.entity';
import { AC } from '../../entities/ac.entity';

export interface SyncGroupConfig {
  name: string;
  description?: string;
  filter: {
    booth_status?: string[];
    ac_ids?: string[];
    contact_role?: string;
  };
}

@Injectable()
export class BoothSmsSyncService {
  private readonly logger = new Logger(BoothSmsSyncService.name);

  constructor(
    @InjectRepository(SmsContact)
    private readonly smsContactRepository: Repository<SmsContact>,
    @InjectRepository(SmsContactGroup)
    private readonly groupRepository: Repository<SmsContactGroup>,
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    @InjectRepository(Booth)
    private readonly boothRepository: Repository<Booth>,
    @InjectRepository(AC)
    private readonly acRepository: Repository<AC>,
  ) {}

  /**
   * Create or update a sync group
   */
  async createSyncGroup(config: SyncGroupConfig): Promise<SmsContactGroup> {
    // Check if group already exists
    let group = await this.groupRepository.findOne({
      where: { name: config.name },
    });

    if (!group) {
      group = this.groupRepository.create({
        name: config.name,
        description: config.description || 'Auto-synced booth contact group',
      });
    } else {
      group.description = config.description || group.description;
    }

    await this.groupRepository.save(group);

    // Perform initial sync
    await this.syncGroupContacts(group.id, config.filter);

    this.logger.log(`Sync group created/updated: ${config.name} (${group.id})`);

    return group;
  }

  /**
   * Sync booth contacts to an SMS contact group
   */
  async syncGroupContacts(
    groupId: string,
    filter: {
      booth_status?: string[];
      ac_ids?: string[];
      contact_role?: string;
    },
  ): Promise<{
    group_id: string;
    total_synced: number;
    total_added: number;
    total_updated: number;
    total_removed: number;
  }> {
    const group = await this.groupRepository.findOne({
      where: { id: groupId },
      relations: ['contacts'],
    });

    if (!group) {
      throw new Error(`Group with ID ${groupId} not found`);
    }

    // Get booth contacts matching the filter
    const queryBuilder = this.contactRepository
      .createQueryBuilder('contact')
      .leftJoinAndSelect('contact.booth', 'booth')
      .leftJoinAndSelect('booth.ac', 'ac')
      .where('contact.active = :active', { active: true })
      .andWhere('contact.phone_e164 IS NOT NULL')
      .andWhere('contact.phone_e164 != :empty', { empty: '' });

    // Apply filters
    if (filter.booth_status && filter.booth_status.length > 0) {
      queryBuilder.andWhere('booth.status IN (:...statuses)', {
        statuses: filter.booth_status,
      });
    }

    if (filter.ac_ids && filter.ac_ids.length > 0) {
      queryBuilder.andWhere('booth.ac_id IN (:...acIds)', {
        acIds: filter.ac_ids,
      });
    }

    if (filter.contact_role) {
      queryBuilder.andWhere('contact.role = :role', {
        role: filter.contact_role,
      });
    }

    const boothContacts = await queryBuilder.getMany();

    // Get existing SMS contacts in this group
    const existingSmsContacts = group.contacts || [];
    const existingPhoneMap = new Map(
      existingSmsContacts.map((c) => [c.phone_e164, c]),
    );
    const targetPhones = new Set(boothContacts.map((c) => c.phone_e164));

    let totalAdded = 0;
    let totalUpdated = 0;
    let totalRemoved = 0;

    const updatedGroupContacts: SmsContact[] = [];

    // Add or update contacts
    for (const boothContact of boothContacts) {
      let smsContact = existingPhoneMap.get(boothContact.phone_e164);

      const customFields = {
        booth_id: boothContact.booth_id,
        booth_number: boothContact.booth?.booth_number?.toString() || '',
        ac_id: boothContact.booth?.ac_id || '',
        ac_name: boothContact.booth?.ac?.ac_name || '',
        booth_status: boothContact.booth?.status || '',
        contact_role: boothContact.role,
        priority: String(boothContact.priority),
        language: boothContact.language,
        synced_from: 'booth_contact',
        synced_at: new Date().toISOString(),
      };

      if (smsContact) {
        // Update existing
        smsContact.name = boothContact.contact_name;
        smsContact.custom_fields = customFields;
        smsContact.tags = this.generateTags(boothContact);
        smsContact.contact_id = boothContact.id;

        await this.smsContactRepository.save(smsContact);
        updatedGroupContacts.push(smsContact);
        totalUpdated++;
      } else {
        // Check if SMS contact exists globally (by phone)
        smsContact = await this.smsContactRepository.findOne({
          where: { phone_e164: boothContact.phone_e164 },
          relations: ['groups'],
        });

        if (!smsContact) {
          // Create new SMS contact
          smsContact = this.smsContactRepository.create({
            name: boothContact.contact_name,
            phone_e164: boothContact.phone_e164,
            contact_id: boothContact.id,
            custom_fields: customFields,
            tags: this.generateTags(boothContact),
            active: true,
          });

          await this.smsContactRepository.save(smsContact);
        }

        // Add to this group
        updatedGroupContacts.push(smsContact);
        totalAdded++;
      }
    }

    // Count removed contacts
    for (const existingContact of existingSmsContacts) {
      if (!targetPhones.has(existingContact.phone_e164)) {
        totalRemoved++;
      }
    }

    // Update the group's contacts
    group.contacts = updatedGroupContacts;
    await this.groupRepository.save(group);

    // Update group statistics
    await this.groupRepository.update(groupId, {
      member_count: updatedGroupContacts.length,
    });

    this.logger.log(
      `Synced group ${group.name}: +${totalAdded}, ~${totalUpdated}, -${totalRemoved}`,
    );

    return {
      group_id: groupId,
      total_synced: updatedGroupContacts.length,
      total_added: totalAdded,
      total_updated: totalUpdated,
      total_removed: totalRemoved,
    };
  }

  /**
   * Generate tags for an SMS contact based on booth contact data
   */
  private generateTags(boothContact: Contact): string[] {
    const tags: string[] = ['booth_contact'];

    if (boothContact.booth?.status) {
      tags.push(`status:${boothContact.booth.status.toLowerCase()}`);
    }

    if (boothContact.role) {
      tags.push(`role:${boothContact.role}`);
    }

    if (boothContact.booth?.ac?.ac_name) {
      tags.push(
        `ac:${boothContact.booth.ac.ac_name.toLowerCase().replace(/\s+/g, '_')}`,
      );
    }

    return tags;
  }


  /**
   * Create predefined sync groups for common scenarios
   */
  async createPredefinedGroups(): Promise<void> {
    const predefinedGroups: SyncGroupConfig[] = [
      {
        name: 'Pending Booth Workers',
        description: 'Workers from booths with PENDING status',
        filter: {
          booth_status: ['PENDING'],
          contact_role: 'worker',
        },
      },
      {
        name: 'Unverified Booth Workers',
        description: 'Workers from booths with unverified submissions',
        filter: {
          booth_status: ['SUBMITTED_UNVERIFIED'],
          contact_role: 'worker',
        },
      },
      {
        name: 'Invalid Booth Workers',
        description: 'Workers from booths marked as INVALID',
        filter: {
          booth_status: ['INVALID'],
          contact_role: 'worker',
        },
      },
      {
        name: 'Verified Booth Workers',
        description: 'Workers from verified booths',
        filter: {
          booth_status: ['VERIFIED'],
          contact_role: 'worker',
        },
      },
      {
        name: 'All L1 Supervisors',
        description: 'All L1 supervisors across all booths',
        filter: {
          contact_role: 'l1_supervisor',
        },
      },
      {
        name: 'All L2 Managers',
        description: 'All L2 managers across all booths',
        filter: {
          contact_role: 'l2_manager',
        },
      },
    ];

    for (const config of predefinedGroups) {
      try {
        await this.createSyncGroup(config);
      } catch (error) {
        this.logger.error(
          `Failed to create predefined group: ${config.name}`,
          error,
        );
      }
    }

    this.logger.log(
      `Created ${predefinedGroups.length} predefined sync groups`,
    );
  }

  /**
   * Get sync group statistics
   */
  async getSyncGroupStats(groupId: string): Promise<{
    group_name: string;
    total_contacts: number;
    status_breakdown: Record<string, number>;
    role_breakdown: Record<string, number>;
  }> {
    const group = await this.groupRepository.findOne({
      where: { id: groupId },
      relations: ['contacts'],
    });

    if (!group) {
      throw new Error(`Group with ID ${groupId} not found`);
    }

    const contacts = group.contacts || [];

    // Calculate breakdowns
    const statusBreakdown: Record<string, number> = {};
    const roleBreakdown: Record<string, number> = {};

    for (const contact of contacts) {
      const status = contact.custom_fields?.booth_status || 'unknown';
      const role = contact.custom_fields?.contact_role || 'unknown';

      statusBreakdown[status] = (statusBreakdown[status] || 0) + 1;
      roleBreakdown[role] = (roleBreakdown[role] || 0) + 1;
    }

    return {
      group_name: group.name,
      total_contacts: contacts.length,
      status_breakdown: statusBreakdown,
      role_breakdown: roleBreakdown,
    };
  }

  /**
   * Remove all contacts from a group
   */
  async clearSyncGroup(groupId: string): Promise<void> {
    const group = await this.groupRepository.findOne({
      where: { id: groupId },
      relations: ['contacts'],
    });

    if (!group) {
      throw new Error(`Group with ID ${groupId} not found`);
    }

    const contactCount = group.contacts?.length || 0;

    // Clear all contacts from the group
    group.contacts = [];
    await this.groupRepository.save(group);

    // Update group statistics
    await this.groupRepository.update(groupId, {
      member_count: 0,
    });

    this.logger.log(
      `Cleared sync group: ${group.name} (${contactCount} contacts removed)`,
    );
  }
}
