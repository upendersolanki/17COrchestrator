import { Injectable, Logger, StreamableFile } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AC } from '../../entities/ac.entity';
import { Booth, BoothStatus } from '../../entities/booth.entity';
import { Contact } from '../../entities/contact.entity';
import { StorageService } from '../storage/storage.service';
import archiver from 'archiver';
import { Readable } from 'stream';

@Injectable()
export class ExportService {
  private readonly logger = new Logger(ExportService.name);

  constructor(
    @InjectRepository(AC)
    private readonly acRepository: Repository<AC>,
    @InjectRepository(Booth)
    private readonly boothRepository: Repository<Booth>,
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    private readonly storageService: StorageService,
  ) {}

  /**
   * Export booths data as CSV
   */
  async exportBoothsCSV(filters?: {
    ac_id?: string;
    district?: string;
    status?: BoothStatus;
  }): Promise<string> {
    this.logger.log('Generating booths CSV export');

    // Build query
    const queryBuilder = this.boothRepository
      .createQueryBuilder('booth')
      .leftJoinAndSelect('booth.ac', 'ac')
      .leftJoinAndSelect('booth.contacts', 'contacts')
      .orderBy('ac.ac_number', 'ASC')
      .addOrderBy('booth.booth_number', 'ASC');

    if (filters?.ac_id) {
      queryBuilder.andWhere('booth.ac_id = :ac_id', { ac_id: filters.ac_id });
    }

    if (filters?.district) {
      queryBuilder.andWhere('ac.district = :district', { district: filters.district });
    }

    if (filters?.status) {
      queryBuilder.andWhere('booth.status = :status', { status: filters.status });
    }

    const booths = await queryBuilder.getMany();

    // Generate CSV
    const header = [
      'AC Number',
      'AC Name',
      'District',
      'Booth Number',
      'Booth UID',
      'Booth Name',
      'Status',
      'Submitted At',
      'Verified At',
      'Reminder Cycle',
      'Worker Name',
      'Worker Phone',
      'L1 Name',
      'L1 Phone',
      'L2 Name',
      'L2 Phone',
      'Remarks',
    ];

    const rows = booths.map((booth) => {
      const workers = booth.contacts?.filter((c) => c.role === 'worker') || [];
      const l1 = booth.contacts?.filter((c) => c.role === 'l1_supervisor') || [];
      const l2 = booth.contacts?.filter((c) => c.role === 'l2_manager') || [];

      return [
        booth.ac.ac_number,
        booth.ac.ac_name,
        booth.ac.district,
        booth.booth_number,
        booth.booth_uid,
        booth.booth_name,
        booth.status,
        booth.submitted_at ? booth.submitted_at.toISOString() : '',
        booth.verified_at ? booth.verified_at.toISOString() : '',
        booth.reminder_cycle,
        workers.map((w) => w.contact_name).join('; '),
        workers.map((w) => w.phone_e164).join('; '),
        l1.map((c) => c.contact_name).join('; '),
        l1.map((c) => c.phone_e164).join('; '),
        l2.map((c) => c.contact_name).join('; '),
        l2.map((c) => c.phone_e164).join('; '),
        booth.remarks || '',
      ];
    });

    // Convert to CSV string
    const csv = [header, ...rows].map((row) => row.map(this.escapeCSV).join(',')).join('\n');

    this.logger.log(`CSV export generated: ${booths.length} rows`);

    return csv;
  }

  /**
   * Export verified images as ZIP
   */
  async exportImagesZIP(filters?: {
    ac_id?: string;
    district?: string;
    status?: BoothStatus.VERIFIED | BoothStatus.SUBMITTED_UNVERIFIED;
  }): Promise<Readable> {
    this.logger.log('Generating images ZIP export');

    // Build query
    const queryBuilder = this.boothRepository
      .createQueryBuilder('booth')
      .leftJoinAndSelect('booth.ac', 'ac')
      .where('booth.part1_object_key IS NOT NULL')
      .andWhere('booth.part1_url IS NOT NULL');

    if (filters?.ac_id) {
      queryBuilder.andWhere('booth.ac_id = :ac_id', { ac_id: filters.ac_id });
    }

    if (filters?.district) {
      queryBuilder.andWhere('ac.district = :district', { district: filters.district });
    }

    if (filters?.status) {
      queryBuilder.andWhere('booth.status = :status', { status: filters.status });
    } else {
      // Default: only verified images
      queryBuilder.andWhere('booth.status IN (:...statuses)', {
        statuses: [BoothStatus.VERIFIED, BoothStatus.SUBMITTED_UNVERIFIED],
      });
    }

    const booths = await queryBuilder.getMany();

    this.logger.log(`Found ${booths.length} booths with images`);

    // Create ZIP archive
    const archive = archiver('zip', {
      zlib: { level: 9 }, // Maximum compression
    });

    // Add images to archive
    for (const booth of booths) {
      if (!booth.part1_object_key) continue;

      try {
        // Get file extension
        const ext = booth.part1_object_key.split('.').pop() || 'jpg';

        // Create organized path: AC_NUMBER/BOOTH_UID/part1.ext
        const archivePath = `${booth.ac.ac_number}/${booth.booth_uid}/part1.${ext}`;

        // Download image from S3/MinIO and add to archive
        this.logger.log(`Downloading image for booth ${booth.booth_uid}: ${booth.part1_object_key}`);
        const imageStream = await this.storageService.downloadFileStream(booth.part1_object_key);
        archive.append(imageStream, { name: archivePath });
      } catch (error) {
        this.logger.error(`Failed to add image for booth ${booth.booth_uid}`, error);
        // Add error note instead of failing the entire export
        const errorNote = `Failed to download image for booth ${booth.booth_uid}\nError: ${error.message}\nObject Key: ${booth.part1_object_key}`;
        archive.append(errorNote, { name: `${booth.ac.ac_number}/${booth.booth_uid}/ERROR.txt` });
      }
    }

    // Add manifest
    const manifest = {
      generated_at: new Date().toISOString(),
      total_images: booths.length,
      filters,
      booths: booths.map((b) => ({
        booth_uid: b.booth_uid,
        ac_number: b.ac.ac_number,
        status: b.status,
        submitted_at: b.submitted_at,
        object_key: b.part1_object_key,
      })),
    };

    archive.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });

    // Finalize archive
    archive.finalize();

    this.logger.log('ZIP export generated');

    return archive;
  }

  /**
   * Export contacts as CSV
   */
  async exportContactsCSV(filters?: { booth_id?: string; role?: string }): Promise<string> {
    this.logger.log('Generating contacts CSV export');

    const queryBuilder = this.contactRepository
      .createQueryBuilder('contact')
      .leftJoinAndSelect('contact.booth', 'booth')
      .leftJoinAndSelect('booth.ac', 'ac')
      .orderBy('ac.ac_number', 'ASC')
      .addOrderBy('booth.booth_number', 'ASC')
      .addOrderBy('contact.priority', 'ASC');

    if (filters?.booth_id) {
      queryBuilder.andWhere('contact.booth_id = :booth_id', {
        booth_id: filters.booth_id,
      });
    }

    if (filters?.role) {
      queryBuilder.andWhere('contact.role = :role', { role: filters.role });
    }

    const contacts = await queryBuilder.getMany();

    // Generate CSV
    const header = [
      'AC Number',
      'AC Name',
      'Booth Number',
      'Booth UID',
      'Booth Name',
      'Contact Name',
      'Phone (E.164)',
      'Role',
      'Priority',
      'Language',
      'Active',
    ];

    const rows = contacts.map((contact) => [
      contact.booth.ac.ac_number,
      contact.booth.ac.ac_name,
      contact.booth.booth_number,
      contact.booth.booth_uid,
      contact.booth.booth_name,
      contact.contact_name,
      contact.phone_e164,
      contact.role,
      contact.priority,
      contact.language,
      contact.active ? 'Yes' : 'No',
    ]);

    const csv = [header, ...rows].map((row) => row.map(this.escapeCSV).join(',')).join('\n');

    this.logger.log(`Contacts CSV export generated: ${contacts.length} rows`);

    return csv;
  }

  /**
   * Escape CSV field
   */
  private escapeCSV(field: any): string {
    if (field === null || field === undefined) return '';

    const str = String(field);

    // If field contains comma, quote, or newline, wrap in quotes and escape quotes
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }

    return str;
  }
}
// Force recompile
