import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Contact } from '../../entities/contact.entity';
import { SmsContact } from '../../entities/sms-contact.entity';
import { Booth } from '../../entities/booth.entity';

export interface BoothTargetConditions {
  booth_status?: string[]; // ['PENDING', 'INVALID', 'SUBMITTED_UNVERIFIED', 'VERIFIED']
  ac_ids?: string[]; // Filter by specific ACs
  contact_role?: string; // 'worker', 'l1_supervisor', 'l2_manager'
  include_escalation?: boolean; // Include L1/L2 escalation contacts
}

export interface ResolvedContact {
  id: string;
  name: string;
  phone_e164: string;
  booth_number?: string;
  ac_name?: string;
  ac_id?: string;
  booth_status?: string;
  role?: string;
  custom_fields?: Record<string, any>;
}

@Injectable()
export class BoothContactResolverService {
  constructor(
    @InjectRepository(Contact)
    private contactRepository: Repository<Contact>,
    @InjectRepository(SmsContact)
    private smsContactRepository: Repository<SmsContact>,
    @InjectRepository(Booth)
    private boothRepository: Repository<Booth>,
  ) {}

  /**
   * Resolves target contacts for booth-based SMS rules
   * Returns contacts that match the booth targeting conditions
   */
  async resolveBoothTargets(
    conditions: BoothTargetConditions,
  ): Promise<ResolvedContact[]> {
    const queryBuilder = this.contactRepository
      .createQueryBuilder('contact')
      .leftJoinAndSelect('contact.booth', 'booth')
      .leftJoinAndSelect('booth.ac', 'ac')
      .where('contact.active = :active', { active: true })
      .andWhere('contact.phone_e164 IS NOT NULL')
      .andWhere('contact.phone_e164 != :empty', { empty: '' });

    // Filter by booth status
    if (conditions.booth_status && conditions.booth_status.length > 0) {
      queryBuilder.andWhere('booth.status IN (:...statuses)', {
        statuses: conditions.booth_status,
      });
    }

    // Filter by AC IDs
    if (conditions.ac_ids && conditions.ac_ids.length > 0) {
      queryBuilder.andWhere('booth.ac_id IN (:...acIds)', {
        acIds: conditions.ac_ids,
      });
    }

    // Filter by contact role
    if (conditions.contact_role) {
      queryBuilder.andWhere('contact.role = :role', {
        role: conditions.contact_role,
      });
    }

    const boothContacts = await queryBuilder.getMany();

    const resolvedContacts: ResolvedContact[] = [];

    for (const contact of boothContacts) {
      // Add the primary contact
      resolvedContacts.push({
        id: contact.id,
        name: contact.contact_name,
        phone_e164: contact.phone_e164,
        booth_number: contact.booth?.booth_number?.toString() || '',
        ac_name: contact.booth?.ac?.ac_name || '',
        ac_id: contact.booth?.ac_id || '',
        booth_status: contact.booth?.status || '',
        role: contact.role,
        custom_fields: {
          booth_id: contact.booth_id,
          priority: contact.priority,
          language: contact.language,
          var1: contact.booth?.upload_token || '',
          link: contact.booth?.upload_token || '',
          token: contact.booth?.upload_token || '',
        },
      });

      // Include escalation contacts if requested
      if (conditions.include_escalation) {
        // L1 Escalation
        if (contact.escalation_l1_phone && contact.escalation_l1_name) {
          resolvedContacts.push({
            id: `${contact.id}_l1`,
            name: contact.escalation_l1_name,
            phone_e164: contact.escalation_l1_phone,
            booth_number: contact.booth?.booth_number?.toString() || '',
            ac_name: contact.booth?.ac?.ac_name || '',
            ac_id: contact.booth?.ac_id || '',
            booth_status: contact.booth?.status || '',
            role: 'l1_supervisor',
            custom_fields: {
              booth_id: contact.booth_id,
              escalation_level: 1,
              primary_contact_id: contact.id,
              var1: contact.booth?.upload_token || '',
              link: contact.booth?.upload_token || '',
              token: contact.booth?.upload_token || '',
            },
          });
        }

        // L2 Escalation
        if (contact.escalation_l2_phone && contact.escalation_l2_name) {
          resolvedContacts.push({
            id: `${contact.id}_l2`,
            name: contact.escalation_l2_name,
            phone_e164: contact.escalation_l2_phone,
            booth_number: contact.booth?.booth_number?.toString() || '',
            ac_name: contact.booth?.ac?.ac_name || '',
            ac_id: contact.booth?.ac_id || '',
            booth_status: contact.booth?.status || '',
            role: 'l2_manager',
            custom_fields: {
              booth_id: contact.booth_id,
              escalation_level: 2,
              primary_contact_id: contact.id,
              var1: contact.booth?.upload_token || '',
              link: contact.booth?.upload_token || '',
              token: contact.booth?.upload_token || '',
            },
          });
        }
      }
    }

    // Deduplicate by phone number
    const uniqueContacts = this.deduplicateByPhone(resolvedContacts);

    return uniqueContacts;
  }

  /**
   * Resolves contacts from SMS Contact groups (for Option 3 hybrid approach)
   */
  async resolveSmsContactsByGroup(
    groupId: string,
  ): Promise<ResolvedContact[]> {
    const smsContacts = await this.smsContactRepository.find({
      where: {
        active: true,
      },
      relations: ['groups'],
    });

    // Filter by group in memory since it's a many-to-many relationship
    const filteredContacts = smsContacts.filter((contact) =>
      contact.groups?.some((group) => group.id === groupId),
    );

    return filteredContacts.map((contact) => ({
      id: contact.id,
      name: contact.name,
      phone_e164: contact.phone_e164,
      custom_fields: contact.custom_fields,
    }));
  }

  /**
   * Resolves contacts by booth IDs
   */
  async resolveByBoothIds(boothIds: string[]): Promise<ResolvedContact[]> {
    const contacts = await this.contactRepository.find({
      where: {
        booth_id: In(boothIds),
        active: true,
      },
      relations: ['booth', 'booth.ac'],
    });

    return contacts.map((contact) => ({
      id: contact.id,
      name: contact.contact_name,
      phone_e164: contact.phone_e164,
      booth_number: contact.booth?.booth_number?.toString() || '',
      ac_name: contact.booth?.ac?.ac_name || '',
      ac_id: contact.booth?.ac_id || '',
      booth_status: contact.booth?.status || '',
      role: contact.role,
      custom_fields: {
        booth_id: contact.booth_id,
        priority: contact.priority,
        language: contact.language,
      },
    }));
  }

  /**
   * Resolves contacts by AC IDs
   */
  async resolveByAcIds(acIds: string[]): Promise<ResolvedContact[]> {
    const booths = await this.boothRepository.find({
      where: {
        ac_id: In(acIds),
      },
      select: ['id'],
    });

    const boothIds = booths.map((booth) => booth.id);
    return this.resolveByBoothIds(boothIds);
  }

  /**
   * Deduplicates contacts by phone number
   * Keeps the first occurrence of each phone number
   */
  private deduplicateByPhone(
    contacts: ResolvedContact[],
  ): ResolvedContact[] {
    const seen = new Set<string>();
    const unique: ResolvedContact[] = [];

    for (const contact of contacts) {
      if (!seen.has(contact.phone_e164)) {
        seen.add(contact.phone_e164);
        unique.push(contact);
      }
    }

    return unique;
  }

  /**
   * Gets booth statistics for a given set of conditions
   * Useful for preview/count before executing rule
   */
  async getBoothTargetCount(
    conditions: BoothTargetConditions,
  ): Promise<number> {
    const contacts = await this.resolveBoothTargets(conditions);
    return contacts.length;
  }

  /**
   * Gets booth details for a rule preview
   */
  async getBoothTargetPreview(
    conditions: BoothTargetConditions,
    limit: number = 10,
  ): Promise<ResolvedContact[]> {
    const allContacts = await this.resolveBoothTargets(conditions);
    return allContacts.slice(0, limit);
  }
}
