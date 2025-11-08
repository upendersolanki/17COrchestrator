import { Injectable, NotFoundException, ConflictException, Logger, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Booth, BoothStatus } from '../../entities/booth.entity';
import { AC } from '../../entities/ac.entity';
import { AppSettingsService, SETTING_KEYS } from '../app-settings/app-settings.service';
import * as crypto from 'crypto';
import { parse } from 'csv-parse/sync';

@Injectable()
export class BoothService {
  private readonly logger = new Logger(BoothService.name);

  constructor(
    @InjectRepository(Booth)
    private readonly boothRepository: Repository<Booth>,
    @InjectRepository(AC)
    private readonly acRepository: Repository<AC>,
    private readonly appSettingsService: AppSettingsService,
  ) {}

  async findAll(filters: {
    ac_id?: string;
    district?: string;
    state?: string;
    status?: BoothStatus;
    reminder_cycle_gte?: number;
    search?: string;
    page?: number;
    limit?: number;
    election_date?: string;
    ac_is_active?: boolean;
  }) {
    const page = filters.page || 1;
    const limit = Math.min(filters.limit || 100, 1000); // Default 100, max 1000
    const skip = (page - 1) * limit;

    const queryBuilder = this.boothRepository
      .createQueryBuilder('booth')
      .leftJoinAndSelect('booth.ac', 'ac')
      .leftJoinAndSelect('booth.uploads', 'uploads');

    if (filters.ac_id) {
      queryBuilder.andWhere('booth.ac_id = :ac_id', { ac_id: filters.ac_id });
    }

    if (filters.district) {
      queryBuilder.andWhere('ac.district = :district', { district: filters.district });
    }

    if (filters.state) {
      queryBuilder.andWhere('ac.state = :state', { state: filters.state });
    }

    if (filters.election_date) {
      queryBuilder.andWhere('ac.election_date = :election_date', { election_date: filters.election_date });
    }

    if (filters.ac_is_active !== undefined) {
      queryBuilder.andWhere('ac.is_active = :is_active', { is_active: filters.ac_is_active });
    }

    if (filters.status) {
      queryBuilder.andWhere('booth.status = :status', { status: filters.status });
    }

    if (filters.reminder_cycle_gte !== undefined) {
      queryBuilder.andWhere('booth.reminder_cycle >= :cycle', {
        cycle: filters.reminder_cycle_gte,
      });
    }

    if (filters.search) {
      queryBuilder.andWhere(
        '(booth.booth_uid ILIKE :search OR booth.booth_name ILIKE :search OR CAST(booth.booth_number AS TEXT) ILIKE :search OR ac.ac_name ILIKE :search)',
        { search: `%${filters.search}%` }
      );
    }

    const [booths, total] = await queryBuilder
      .skip(skip)
      .take(limit)
      .orderBy('booth.booth_number', 'ASC')
      .getManyAndCount();

    return {
      data: booths,
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string) {
    const booth = await this.boothRepository.findOne({
      where: { id },
      relations: ['ac', 'contacts', 'uploads'],
    });

    if (!booth) {
      throw new NotFoundException('Booth not found');
    }

    return booth;
  }

  async findByBoothUid(booth_uid: string) {
    const booth = await this.boothRepository.findOne({
      where: { booth_uid },
      relations: ['ac'],
    });

    return booth;
  }

  async create(data: {
    ac_id: string;
    booth_number: number;
    booth_name: string;
  }) {
    const ac = await this.acRepository.findOne({ where: { id: data.ac_id } });

    if (!ac) {
      throw new NotFoundException('AC not found');
    }

    // Generate booth UID
    const booth_uid = `${ac.ac_number}-${String(data.booth_number).padStart(3, '0')}`;

    // Check if booth already exists
    const existing = await this.boothRepository.findOne({ where: { booth_uid } });
    if (existing) {
      throw new ConflictException(`Booth ${booth_uid} already exists`);
    }

    // Generate upload token
    const upload_token = crypto.randomBytes(12).toString('base64url'); // 16 characters

    // Get token validity from settings
    const validityDays = parseInt(
      await this.appSettingsService.getValue(SETTING_KEYS.UPLOAD_TOKEN_VALIDITY_DAYS)
    ) || 7;

    // Calculate expiration date
    const token_expires_at = new Date();
    token_expires_at.setDate(token_expires_at.getDate() + validityDays);

    const booth = this.boothRepository.create({
      ...data,
      booth_uid,
      status: BoothStatus.PENDING,
      upload_token,
      token_expires_at,
    });

    await this.boothRepository.save(booth);

    this.logger.log(`Booth created: ${booth_uid} with token: ${upload_token}`);

    return booth;
  }

  async createBulk(booths: Array<{
    ac_id: string;
    booth_number: number;
    booth_name: string;
  }>) {
    const createdBooths = [];

    for (const boothData of booths) {
      const booth = await this.create(boothData);
      createdBooths.push(booth);
    }

    this.logger.log(`Bulk created ${createdBooths.length} booths`);

    return createdBooths;
  }

  async update(id: string, data: {
    booth_name?: string;
    remarks?: string;
  }) {
    const booth = await this.findOne(id);

    Object.assign(booth, data);
    await this.boothRepository.save(booth);

    this.logger.log(`Booth updated: ${booth.booth_uid}`);

    return booth;
  }

  async verify(id: string, data: {
    status: BoothStatus.VERIFIED | BoothStatus.INVALID;
    remarks?: string;
  }) {
    const booth = await this.findOne(id);

    booth.status = data.status;
    booth.remarks = data.remarks || null;
    booth.verified_at = new Date();

    await this.boothRepository.save(booth);

    this.logger.log(`Booth ${data.status}: ${booth.booth_uid}`);

    return booth;
  }

  async delete(id: string) {
    const booth = await this.findOne(id);
    await this.boothRepository.remove(booth);

    this.logger.log(`Booth deleted: ${booth.booth_uid}`);

    return { ok: true };
  }

  /**
   * Get booths pending submission past cutoff time
   */
  async findPendingPastCutoff() {
    return this.boothRepository
      .createQueryBuilder('booth')
      .leftJoinAndSelect('booth.ac', 'ac')
      .where('booth.status IN (:...statuses)', {
        statuses: [BoothStatus.PENDING, BoothStatus.INVALID],
      })
      .andWhere('ac.cutoff_at <= NOW()')
      .andWhere('booth.reminder_cycle < 3')
      .getMany();
  }

  async bulkImportFromCSV(fileBuffer: Buffer) {
    this.logger.log('Starting CSV bulk import for Booths');

    let records: any[];
    try {
      records = parse(fileBuffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } catch (error) {
      throw new BadRequestException('Invalid CSV format: ' + error.message);
    }

    if (!records || records.length === 0) {
      throw new BadRequestException('CSV file is empty');
    }

    const results = {
      total: records.length,
      created: 0,
      skipped: 0,
      errors: [] as { row: number; booth_uid: string; error: string }[],
    };

    // Get all ACs to create a lookup map by ac_number
    const acs = await this.acRepository.find({ select: ['id', 'ac_number'] });
    const acMap = new Map<string, string>();
    acs.forEach(ac => acMap.set(ac.ac_number, ac.id));

    // Get existing booth UIDs to check for duplicates
    const existingBooths = await this.boothRepository.find({ select: ['booth_uid'] });
    const existingBoothUIDs = new Set(existingBooths.map(b => b.booth_uid));

    // Get token validity from settings
    const validityDays = parseInt(
      await this.appSettingsService.getValue(SETTING_KEYS.UPLOAD_TOKEN_VALIDITY_DAYS)
    ) || 7;

    for (let i = 0; i < records.length; i++) {
      const row = i + 2; // +2 because: +1 for array index, +1 for header row
      const record = records[i];

      try {
        // Validate required fields
        if (!record.ac_number || !record.booth_number || !record.booth_name) {
          results.errors.push({
            row,
            booth_uid: record.booth_uid || 'N/A',
            error: 'Missing required fields (ac_number, booth_number, booth_name)',
          });
          results.skipped++;
          continue;
        }

        // Get AC ID from ac_number
        const ac_id = acMap.get(record.ac_number);
        if (!ac_id) {
          results.errors.push({
            row,
            booth_uid: `${record.ac_number}-${record.booth_number}`,
            error: `AC number ${record.ac_number} not found`,
          });
          results.skipped++;
          continue;
        }

        // Generate booth UID
        const booth_uid = `${record.ac_number}-${String(record.booth_number).padStart(3, '0')}`;

        // Check if booth already exists
        if (existingBoothUIDs.has(booth_uid)) {
          results.errors.push({
            row,
            booth_uid,
            error: 'Booth UID already exists',
          });
          results.skipped++;
          continue;
        }

        // Generate upload token
        const upload_token = crypto.randomBytes(12).toString('base64url');

        // Calculate expiration date
        const token_expires_at = new Date();
        token_expires_at.setDate(token_expires_at.getDate() + validityDays);

        // Create booth
        const booth = this.boothRepository.create({
          ac_id,
          booth_number: parseInt(record.booth_number),
          booth_name: record.booth_name,
          booth_uid,
          status: BoothStatus.PENDING,
          upload_token,
          token_expires_at,
        });

        await this.boothRepository.save(booth);

        // Add to existing set to prevent duplicates within the same CSV
        existingBoothUIDs.add(booth_uid);
        results.created++;

        this.logger.log(`Booth created from CSV: ${booth_uid}`);
      } catch (error) {
        results.errors.push({
          row,
          booth_uid: record.booth_uid || 'N/A',
          error: error.message || 'Unknown error',
        });
        results.skipped++;
      }
    }

    this.logger.log(
      `CSV import complete: ${results.created} created, ${results.skipped} skipped, ${results.errors.length} errors`
    );

    return results;
  }
}
