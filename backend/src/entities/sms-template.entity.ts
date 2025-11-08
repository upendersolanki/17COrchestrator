import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum TemplateCategory {
  PROMOTIONAL = 'promotional',
  TRANSACTIONAL = 'transactional',
  REMINDER = 'reminder',
  ALERT = 'alert',
  CUSTOM = 'custom',
}

export enum TemplateStatus {
  ACTIVE = 'active',
  DRAFT = 'draft',
  ARCHIVED = 'archived',
}

@Entity('sms_templates')
@Index(['category'])
@Index(['status'])
export class SmsTemplate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text', unique: true })
  name: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'enum',
    enum: TemplateCategory,
    default: TemplateCategory.CUSTOM,
  })
  category: TemplateCategory;

  @Column({
    type: 'enum',
    enum: TemplateStatus,
    default: TemplateStatus.DRAFT,
  })
  status: TemplateStatus;

  // Template variables like {name}, {amount}, {date}, etc.
  @Column({ type: 'jsonb', default: [] })
  variables: string[];

  // Character count for SMS pricing estimation
  @Column({ type: 'integer', default: 0 })
  character_count: number;

  // Indicates if template contains Unicode characters
  @Column({ type: 'boolean', default: false })
  is_unicode: boolean;

  // Estimated SMS count (160 chars for GSM-7, 70 for Unicode)
  @Column({ type: 'integer', default: 1 })
  estimated_sms_count: number;

  // Fast2SMS DLT template ID (for registered templates)
  @Column({ type: 'text', nullable: true })
  dlt_template_id: string;

  // Fast2SMS sender ID
  @Column({ type: 'text', nullable: true })
  sender_id: string;

  // Route: promotional (dlt) or transactional (q)
  @Column({ type: 'text', default: 'q' })
  route: string;

  // Usage statistics
  @Column({ type: 'integer', default: 0 })
  usage_count: number;

  @Column({ type: 'timestamptz', nullable: true })
  last_used_at: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
