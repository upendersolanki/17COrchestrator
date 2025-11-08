import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Contact } from '../../entities/contact.entity';
import { Booth } from '../../entities/booth.entity';
import { AC } from '../../entities/ac.entity';

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    @InjectRepository(Booth)
    private readonly boothRepository: Repository<Booth>,
    @InjectRepository(AC)
    private readonly acRepository: Repository<AC>,
  ) {}

  async findAll(filters?: {
    booth_id?: string;
    ac_id?: string;
    district?: string;
    role?: string;
    search?: string;
    active?: boolean;
    page?: number;
    limit?: number;
  }) {
    const page = filters?.page || 1;
    const limit = Math.min(filters?.limit || 100, 1000); // Default 100, max 1000
    const skip = (page - 1) * limit;

    const queryBuilder = this.contactRepository
      .createQueryBuilder('contact')
      .leftJoinAndSelect('contact.booth', 'booth')
      .leftJoinAndSelect('booth.ac', 'ac');

    if (filters?.booth_id) {
      queryBuilder.andWhere('contact.booth_id = :booth_id', {
        booth_id: filters.booth_id,
      });
    }

    if (filters?.ac_id) {
      queryBuilder.andWhere('booth.ac_id = :ac_id', { ac_id: filters.ac_id });
    }

    if (filters?.district) {
      queryBuilder.andWhere('ac.district = :district', { district: filters.district });
    }

    if (filters?.role) {
      queryBuilder.andWhere('contact.role = :role', { role: filters.role });
    }

    if (filters?.search) {
      queryBuilder.andWhere(
        '(contact.contact_name ILIKE :search OR contact.phone_e164 ILIKE :search)',
        { search: `%${filters.search}%` }
      );
    }

    if (filters?.active !== undefined) {
      queryBuilder.andWhere('contact.active = :active', { active: filters.active });
    }

    const [contacts, total] = await queryBuilder
      .skip(skip)
      .take(limit)
      .orderBy('contact.priority', 'ASC')
      .getManyAndCount();

    return {
      data: contacts,
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit),
    };
  }

  async findByBooth(boothId: string) {
    const booth = await this.boothRepository.findOne({ where: { id: boothId } });

    if (!booth) {
      throw new NotFoundException('Booth not found');
    }

    return this.contactRepository.find({
      where: { booth_id: boothId },
      order: { priority: 'ASC' },
    });
  }

  async findOne(id: string) {
    const contact = await this.contactRepository.findOne({
      where: { id },
      relations: ['booth', 'booth.ac'],
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    return contact;
  }

  async create(data: {
    booth_id: string;
    role: string;
    contact_name: string;
    phone_e164: string;
    priority?: number;
    language?: string;
    escalation_l1_name?: string;
    escalation_l1_role?: string;
    escalation_l1_phone?: string;
    escalation_l2_name?: string;
    escalation_l2_role?: string;
    escalation_l2_phone?: string;
  }) {
    // Validate booth exists
    const booth = await this.boothRepository.findOne({
      where: { id: data.booth_id },
    });

    if (!booth) {
      throw new NotFoundException('Booth not found');
    }

    // Validate phone format (E.164)
    if (!this.isValidE164Phone(data.phone_e164)) {
      throw new BadRequestException(
        'Invalid phone number format. Use E.164 format (e.g., +919876543210)'
      );
    }

    // Validate escalation phone formats if provided
    if (data.escalation_l1_phone && !this.isValidE164Phone(data.escalation_l1_phone)) {
      throw new BadRequestException(
        'Invalid L1 escalation phone format. Use E.164 format (e.g., +919876543210)'
      );
    }

    if (data.escalation_l2_phone && !this.isValidE164Phone(data.escalation_l2_phone)) {
      throw new BadRequestException(
        'Invalid L2 escalation phone format. Use E.164 format (e.g., +919876543210)'
      );
    }

    const contact = this.contactRepository.create({
      ...data,
      priority: data.priority || 1,
      language: data.language || 'en',
    });

    await this.contactRepository.save(contact);

    this.logger.log(
      `Contact created: ${contact.contact_name} (${contact.role}) for booth ${booth.booth_uid}`
    );

    return contact;
  }

  async update(
    id: string,
    data: {
      contact_name?: string;
      phone_e164?: string;
      role?: string;
      priority?: number;
      language?: string;
      active?: boolean;
    }
  ) {
    const contact = await this.findOne(id);

    // Validate phone format if updating
    if (data.phone_e164 && !this.isValidE164Phone(data.phone_e164)) {
      throw new BadRequestException(
        'Invalid phone number format. Use E.164 format (e.g., +919876543210)'
      );
    }

    Object.assign(contact, data);
    await this.contactRepository.save(contact);

    this.logger.log(`Contact updated: ${contact.id}`);

    return contact;
  }

  async delete(id: string) {
    const contact = await this.findOne(id);
    await this.contactRepository.remove(contact);

    this.logger.log(`Contact deleted: ${id}`);

    return { ok: true };
  }

  /**
   * Normalize phone number to E.164 format
   * If 10-digit number, prefix with +91
   */
  private normalizePhoneNumber(phone: string): string {
    if (!phone) return phone;

    // Remove spaces and dashes
    const cleaned = phone.replace(/[\s-]/g, '');

    // If it's a 10-digit number, add +91 prefix
    if (/^\d{10}$/.test(cleaned)) {
      return `+91${cleaned}`;
    }

    // Return as-is if already in E.164 format or other format
    return cleaned;
  }

  /**
   * Bulk import contacts from array
   */
  async bulkImport(
    contacts: Array<{
      ac_number: string;
      booth_number: number;
      role: string;
      contact_name: string;
      phone_e164: string;
      priority?: number;
      language?: string;
      escalation_l1_name?: string;
      escalation_l1_role?: string;
      escalation_l1_phone?: string;
      escalation_l2_name?: string;
      escalation_l2_role?: string;
      escalation_l2_phone?: string;
    }>
  ) {
    const results = {
      total: contacts.length,
      success: 0,
      failed: 0,
      errors: [] as Array<{ row: number; error: string; data: any }>,
    };

    for (let i = 0; i < contacts.length; i++) {
      const contactData = contacts[i];

      try {
        // Find AC by ac_number
        const ac = await this.acRepository.findOne({
          where: { ac_number: contactData.ac_number },
        });

        if (!ac) {
          throw new Error(`AC not found: ${contactData.ac_number}`);
        }

        // Find booth by ac_id and booth_number
        const booth = await this.boothRepository.findOne({
          where: {
            ac_id: ac.id,
            booth_number: contactData.booth_number,
          },
        });

        if (!booth) {
          throw new Error(
            `Booth ${contactData.booth_number} not found in AC ${contactData.ac_number}`
          );
        }

        // Normalize phone numbers
        const normalizedPhone = this.normalizePhoneNumber(contactData.phone_e164);
        const normalizedL1Phone = contactData.escalation_l1_phone
          ? this.normalizePhoneNumber(contactData.escalation_l1_phone)
          : undefined;
        const normalizedL2Phone = contactData.escalation_l2_phone
          ? this.normalizePhoneNumber(contactData.escalation_l2_phone)
          : undefined;

        // Validate phone
        if (!this.isValidE164Phone(normalizedPhone)) {
          throw new Error(`Invalid phone format: ${contactData.phone_e164}`);
        }

        // Create contact with all fields
        await this.create({
          booth_id: booth.id,
          role: contactData.role,
          contact_name: contactData.contact_name,
          phone_e164: normalizedPhone,
          priority: contactData.priority,
          language: contactData.language,
          escalation_l1_name: contactData.escalation_l1_name,
          escalation_l1_role: contactData.escalation_l1_role,
          escalation_l1_phone: normalizedL1Phone,
          escalation_l2_name: contactData.escalation_l2_name,
          escalation_l2_role: contactData.escalation_l2_role,
          escalation_l2_phone: normalizedL2Phone,
        });

        results.success++;
      } catch (error) {
        results.failed++;
        results.errors.push({
          row: i + 1,
          error: error.message,
          data: contactData,
        });
      }
    }

    this.logger.log(
      `Bulk import completed: ${results.success} success, ${results.failed} failed`
    );

    return results;
  }

  /**
   * Parse CSV string to contact array
   */
  parseCSV(csvContent: string): Array<{
    ac_number: string;
    booth_number: number;
    role: string;
    contact_name: string;
    phone_e164: string;
    priority?: number;
    language?: string;
    escalation_l1_name?: string;
    escalation_l1_role?: string;
    escalation_l1_phone?: string;
    escalation_l2_name?: string;
    escalation_l2_role?: string;
    escalation_l2_phone?: string;
  }> {
    const lines = csvContent.trim().split('\n');

    // Remove header
    const header = lines.shift();

    if (!header) {
      throw new BadRequestException('CSV file is empty');
    }

    const contacts = [];

    for (const line of lines) {
      if (!line.trim()) continue;

      const [
        ac_number,
        booth_number,
        role,
        contact_name,
        phone_e164,
        priority,
        language,
        escalation_l1_name,
        escalation_l1_role,
        escalation_l1_phone,
        escalation_l2_name,
        escalation_l2_role,
        escalation_l2_phone,
      ] = line.split(',').map((s) => s.trim());

      contacts.push({
        ac_number,
        booth_number: booth_number ? parseInt(booth_number) : 0,
        role,
        contact_name,
        phone_e164,
        priority: priority ? parseInt(priority) : undefined,
        language: language || undefined,
        escalation_l1_name: escalation_l1_name || undefined,
        escalation_l1_role: escalation_l1_role || undefined,
        escalation_l1_phone: escalation_l1_phone || undefined,
        escalation_l2_name: escalation_l2_name || undefined,
        escalation_l2_role: escalation_l2_role || undefined,
        escalation_l2_phone: escalation_l2_phone || undefined,
      });
    }

    return contacts;
  }

  /**
   * Validate E.164 phone number format
   */
  private isValidE164Phone(phone: string): boolean {
    // E.164 format: +[country code][number]
    // Example: +919876543210
    const e164Regex = /^\+[1-9]\d{1,14}$/;
    return e164Regex.test(phone);
  }
}
