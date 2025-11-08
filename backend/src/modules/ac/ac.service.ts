import { Injectable, NotFoundException, ConflictException, Logger, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { AC } from '../../entities/ac.entity';
import { Booth, BoothStatus } from '../../entities/booth.entity';
import { parse } from 'csv-parse/sync';

@Injectable()
export class ACService {
  private readonly logger = new Logger(ACService.name);

  constructor(
    @InjectRepository(AC)
    private readonly acRepository: Repository<AC>,
    @InjectRepository(Booth)
    private readonly boothRepository: Repository<Booth>,
  ) {}

  async findAll(filters?: {
    search?: string;
    is_active?: boolean;
    election_date?: string;
    state?: string;
    district?: string;
  }) {
    // Get booth statistics using a single optimized query with JOIN and GROUP BY
    const boothStats = await this.boothRepository
      .createQueryBuilder('booth')
      .select('booth.ac_id', 'ac_id')
      .addSelect('COUNT(*)', 'total_booths')
      .addSelect(
        `COUNT(CASE WHEN booth.status IN ('${BoothStatus.SUBMITTED_UNVERIFIED}', '${BoothStatus.VERIFIED}') THEN 1 END)`,
        'submitted_booths'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.status = '${BoothStatus.VERIFIED}' THEN 1 END)`,
        'verified_booths'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.status = '${BoothStatus.PENDING}' THEN 1 END)`,
        'pending_booths'
      )
      .groupBy('booth.ac_id')
      .getRawMany();

    // Create a map for quick lookup
    const statsMap = new Map();
    boothStats.forEach(stat => {
      const total = parseInt(stat.total_booths) || 0;
      const submitted = parseInt(stat.submitted_booths) || 0;
      statsMap.set(stat.ac_id, {
        total_booths: total,
        submitted_booths: submitted,
        verified_booths: parseInt(stat.verified_booths) || 0,
        pending_booths: parseInt(stat.pending_booths) || 0,
        submission_percentage: total > 0 ? (submitted / total) * 100 : 0,
      });
    });

    // Get all ACs with filters
    let query = this.acRepository.createQueryBuilder('ac');

    // Apply filters
    const conditions: string[] = [];
    const parameters: any = {};

    if (filters?.search) {
      conditions.push('(ac.ac_number ILIKE :search OR ac.ac_name ILIKE :search OR ac.district ILIKE :search)');
      parameters.search = `%${filters.search}%`;
    }

    if (filters?.is_active !== undefined) {
      conditions.push('ac.is_active = :is_active');
      parameters.is_active = filters.is_active;
    }

    if (filters?.election_date) {
      conditions.push('ac.election_date = :election_date');
      parameters.election_date = filters.election_date;
    }

    if (filters?.state) {
      conditions.push('ac.state = :state');
      parameters.state = filters.state;
    }

    if (filters?.district) {
      conditions.push('ac.district = :district');
      parameters.district = filters.district;
    }

    if (conditions.length > 0) {
      query = query.where(conditions.join(' AND '), parameters);
    }

    const acs = await query
      .orderBy('ac.ac_number', 'ASC')
      .getMany();

    // Merge stats with ACs
    return acs.map(ac => ({
      ...ac,
      ...(statsMap.get(ac.id) || {
        total_booths: 0,
        submitted_booths: 0,
        verified_booths: 0,
        pending_booths: 0,
        submission_percentage: 0,
      }),
    }));
  }

  async findOne(id: string) {
    const ac = await this.acRepository.findOne({
      where: { id },
    });

    if (!ac) {
      throw new NotFoundException('AC not found');
    }

    // Calculate statistics using SQL COUNT - much faster
    const stats = await this.boothRepository
      .createQueryBuilder('booth')
      .select('COUNT(*)', 'total_booths')
      .addSelect(
        `COUNT(CASE WHEN booth.status IN ('${BoothStatus.SUBMITTED_UNVERIFIED}', '${BoothStatus.VERIFIED}') THEN 1 END)`,
        'submitted_booths'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.status = '${BoothStatus.VERIFIED}' THEN 1 END)`,
        'verified_booths'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.status = '${BoothStatus.PENDING}' THEN 1 END)`,
        'pending_booths'
      )
      .where('booth.ac_id = :id', { id })
      .getRawOne();

    const total_booths = parseInt(stats.total_booths) || 0;
    const submitted_booths = parseInt(stats.submitted_booths) || 0;

    return {
      ...ac,
      total_booths,
      submitted_booths,
      verified_booths: parseInt(stats.verified_booths) || 0,
      pending_booths: parseInt(stats.pending_booths) || 0,
      submission_percentage: total_booths > 0 ? (submitted_booths / total_booths) * 100 : 0,
    };
  }

  async create(data: {
    ac_number: string;
    ac_name: string;
    district: string;
    election_date: string;
    election_start_time: string;
    election_end_time: string;
    grace_minutes?: number;
  }) {
    // Check if AC number already exists
    const existing = await this.acRepository.findOne({
      where: { ac_number: data.ac_number },
    });

    if (existing) {
      throw new ConflictException('AC number already exists');
    }

    const ac = this.acRepository.create({
      ...data,
    });

    await this.acRepository.save(ac);

    this.logger.log(`AC created: ${ac.ac_number} - ${ac.ac_name}`);

    return ac;
  }

  async update(
    id: string,
    data: {
      ac_name?: string;
      district?: string;
      election_date?: string;
      election_start_time?: string;
      election_end_time?: string;
      grace_minutes?: number;
    }
  ) {
    const ac = await this.findOne(id);

    Object.assign(ac, data);
    await this.acRepository.save(ac);

    this.logger.log(`AC updated: ${ac.ac_number}`);

    return ac;
  }

  async delete(id: string) {
    const ac = await this.findOne(id);

    // Check if AC has booths
    const boothCount = await this.boothRepository.count({
      where: { ac_id: id },
    });

    if (boothCount > 0) {
      throw new ConflictException(
        `Cannot delete AC with ${boothCount} booths. Delete booths first.`
      );
    }

    await this.acRepository.remove(ac);

    this.logger.log(`AC deleted: ${ac.ac_number}`);

    return { ok: true };
  }

  async bulkUpdateStatus(ac_ids: string[], is_active: boolean) {
    // Validate that all ACs exist
    const acs = await this.acRepository.find({
      where: { id: In(ac_ids) },
    });

    if (acs.length !== ac_ids.length) {
      throw new NotFoundException('One or more ACs not found');
    }

    // Update all ACs
    await this.acRepository.update(
      { id: In(ac_ids) },
      { is_active }
    );

    this.logger.log(`Bulk updated ${ac_ids.length} ACs to is_active=${is_active}`);

    return {
      updated: ac_ids.length,
      is_active,
      ac_ids,
    };
  }

  async getStats(id: string) {
    const ac = await this.acRepository.findOne({ where: { id } });

    if (!ac) {
      throw new NotFoundException('AC not found');
    }

    // Get booth statistics using SQL - much faster than loading all booths
    const statusStats = await this.boothRepository
      .createQueryBuilder('booth')
      .select('COUNT(*)', 'total')
      .addSelect(
        `COUNT(CASE WHEN booth.status = '${BoothStatus.PENDING}' THEN 1 END)`,
        'pending'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.status = '${BoothStatus.SUBMITTED_UNVERIFIED}' THEN 1 END)`,
        'submitted_unverified'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.status = '${BoothStatus.VERIFIED}' THEN 1 END)`,
        'verified'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.status = '${BoothStatus.INVALID}' THEN 1 END)`,
        'invalid'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.reminder_cycle = 0 THEN 1 END)`,
        'cycle_0'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.reminder_cycle = 1 THEN 1 END)`,
        'cycle_1'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.reminder_cycle = 2 THEN 1 END)`,
        'cycle_2'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.reminder_cycle >= 3 THEN 1 END)`,
        'cycle_3'
      )
      .where('booth.ac_id = :id', { id })
      .getRawOne();

    const total_booths = parseInt(statusStats.total) || 0;
    const verified = parseInt(statusStats.verified) || 0;
    const submitted_unverified = parseInt(statusStats.submitted_unverified) || 0;
    const submitted_total = verified + submitted_unverified;

    const stats = {
      ac_number: ac.ac_number,
      ac_name: ac.ac_name,
      district: ac.district,
      election_date: ac.election_date,
      cutoff_at: ac.cutoff_at,
      total_booths,
      by_status: {
        pending: parseInt(statusStats.pending) || 0,
        submitted_unverified,
        verified,
        invalid: parseInt(statusStats.invalid) || 0,
      },
      by_reminder_cycle: {
        cycle_0: parseInt(statusStats.cycle_0) || 0,
        cycle_1: parseInt(statusStats.cycle_1) || 0,
        cycle_2: parseInt(statusStats.cycle_2) || 0,
        cycle_3: parseInt(statusStats.cycle_3) || 0,
      },
      submission_percentage: total_booths > 0 ? (submitted_total / total_booths) * 100 : 0,
      verification_percentage: total_booths > 0 ? (verified / total_booths) * 100 : 0,
    };

    return stats;
  }

  async bulkImportFromCSV(fileBuffer: Buffer) {
    this.logger.log('Starting CSV bulk import for ACs');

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
      errors: [] as { row: number; ac_number: string; error: string }[],
    };

    // Get existing AC numbers to check for duplicates
    const existingACs = await this.acRepository.find({ select: ['ac_number'] });
    const existingACNumbers = new Set(existingACs.map(ac => ac.ac_number));

    for (let i = 0; i < records.length; i++) {
      const row = i + 2; // +2 because: +1 for array index, +1 for header row
      const record = records[i];

      try {
        // Validate required fields
        if (!record.ac_number || !record.ac_name || !record.district) {
          results.errors.push({
            row,
            ac_number: record.ac_number || 'N/A',
            error: 'Missing required fields (ac_number, ac_name, district)',
          });
          results.skipped++;
          continue;
        }

        // Check if AC number already exists
        if (existingACNumbers.has(record.ac_number)) {
          results.errors.push({
            row,
            ac_number: record.ac_number,
            error: 'AC number already exists',
          });
          results.skipped++;
          continue;
        }

        // Create AC
        const ac = this.acRepository.create({
          ac_number: record.ac_number,
          ac_name: record.ac_name,
          district: record.district,
          state: record.state || 'Bihar',
          election_date: record.election_date || null,
          election_start_time: record.election_start_time || '07:00:00',
          election_end_time: record.election_end_time || '18:00:00',
          is_active: record.is_active ? record.is_active.toLowerCase() === 'true' : true,
        });

        await this.acRepository.save(ac);

        // Add to existing set to prevent duplicates within the same CSV
        existingACNumbers.add(record.ac_number);
        results.created++;

        this.logger.log(`AC created from CSV: ${ac.ac_number} - ${ac.ac_name}`);
      } catch (error) {
        results.errors.push({
          row,
          ac_number: record.ac_number || 'N/A',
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
