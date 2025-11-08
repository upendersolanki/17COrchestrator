import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Booth } from './booth.entity';

export enum UploadProcessingStatus {
  OK = 'ok',
  REJECTED = 'rejected',
  VIRUS_SUSPECT = 'virus_suspect',
}

@Entity('uploads')
@Index(['booth_id'])
@Index(['received_at'])
export class Upload {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  booth_id: string;

  @Column({ type: 'timestamptz' })
  received_at: Date;

  @Column({ type: 'inet', nullable: true })
  source_ip: string | null;

  @Column({ type: 'text', nullable: true })
  user_agent: string | null;

  @Column({ type: 'text' })
  object_key: string;

  @Column({ type: 'text' })
  url: string;

  @Column({ type: 'int' })
  bytes: number;

  @Column({ type: 'text' })
  checksum_sha256: string;

  @Column({ type: 'text', default: 'Part I' })
  inferred_part: string;

  @Column({
    type: 'enum',
    enum: UploadProcessingStatus,
    default: UploadProcessingStatus.OK,
  })
  processing_status: UploadProcessingStatus;

  // AI Validation fields
  @Column({ type: 'boolean', nullable: true })
  ai_validated: boolean | null;

  @Column({ type: 'boolean', nullable: true })
  ai_is_valid: boolean | null;

  @Column({ type: 'boolean', nullable: true })
  ai_is_form17c: boolean | null;

  @Column({ type: 'int', nullable: true })
  ai_quality_score: number | null; // 0-100

  @Column({ type: 'boolean', nullable: true })
  ai_is_complete: boolean | null;

  @Column({ type: 'boolean', nullable: true })
  ai_is_readable: boolean | null;

  @Column({ type: 'boolean', nullable: true })
  ai_is_filled: boolean | null;

  @Column({ type: 'jsonb', nullable: true })
  ai_issues: string[] | null;

  @Column({ type: 'int', nullable: true })
  ai_confidence: number | null; // 0-100

  @Column({ type: 'timestamptz', nullable: true })
  ai_validated_at: Date | null;

  // Manual Verification fields
  @Column({ type: 'boolean', nullable: true })
  manual_verified: boolean | null; // Has been manually reviewed

  @Column({ type: 'boolean', nullable: true })
  manual_is_valid: boolean | null; // Manual validation result

  @Column({ type: 'timestamptz', nullable: true })
  manual_verified_at: Date | null;

  @Column({ type: 'text', nullable: true })
  manual_verified_by: string | null; // Admin user ID who verified

  @Column({ type: 'text', nullable: true })
  manual_remarks: string | null; // Optional remarks

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @ManyToOne(() => Booth, (booth) => booth.uploads, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'booth_id' })
  booth: Booth;
}
