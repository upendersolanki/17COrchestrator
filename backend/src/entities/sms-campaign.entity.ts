import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { SmsTemplate } from './sms-template.entity';

export enum CampaignStatus {
  DRAFT = 'draft',
  SCHEDULED = 'scheduled',
  SENDING = 'sending',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export enum CampaignType {
  MANUAL = 'manual',
  AUTOMATED = 'automated',
  SCHEDULED = 'scheduled',
}

@Entity('sms_campaigns')
@Index(['status'])
@Index(['created_at'])
@Index(['scheduled_at'])
export class SmsCampaign {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'uuid', nullable: true })
  template_id: string;

  @Column({
    type: 'enum',
    enum: CampaignType,
    default: CampaignType.MANUAL,
  })
  type: CampaignType;

  @Column({
    type: 'enum',
    enum: CampaignStatus,
    default: CampaignStatus.DRAFT,
  })
  status: CampaignStatus;

  // Target recipients (contact IDs or group IDs)
  @Column({ type: 'jsonb', default: { contact_ids: [], group_ids: [] } })
  targets: {
    contact_ids: string[];
    group_ids: string[];
  };

  // Scheduled send time (null for immediate send)
  @Column({ type: 'timestamptz', nullable: true })
  scheduled_at: Date;

  // Actual start time
  @Column({ type: 'timestamptz', nullable: true })
  started_at: Date;

  // Completion time
  @Column({ type: 'timestamptz', nullable: true })
  completed_at: Date;

  // Campaign statistics
  @Column({ type: 'integer', default: 0 })
  total_recipients: number;

  @Column({ type: 'integer', default: 0 })
  total_sent: number;

  @Column({ type: 'integer', default: 0 })
  total_delivered: number;

  @Column({ type: 'integer', default: 0 })
  total_failed: number;

  @Column({ type: 'integer', default: 0 })
  total_pending: number;

  // Estimated cost (in credits or currency)
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  estimated_cost: number;

  // Actual cost
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  actual_cost: number;

  // Error log for failures
  @Column({ type: 'jsonb', default: [] })
  error_log: Array<{
    phone: string;
    error: string;
    timestamp: string;
  }>;

  // Reference to automation rule (if automated)
  @Column({ type: 'uuid', nullable: true })
  rule_id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @ManyToOne(() => SmsTemplate, { nullable: true })
  @JoinColumn({ name: 'template_id' })
  template: SmsTemplate;
}
