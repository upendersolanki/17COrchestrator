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

export enum RuleTriggerType {
  TIME_BASED = 'time_based',
  BOOTH_BASED = 'booth_based',
}

export enum SchedulingMode {
  FIXED_DATE_TIME = 'fixed_date_time',
  AC_ELECTION_START_TIME = 'ac_election_start_time',
  AC_ELECTION_END_TIME = 'ac_election_end_time',
}

export enum RuleStatus {
  ACTIVE = 'active',
  PAUSED = 'paused',
  ARCHIVED = 'archived',
}

export enum RuleFrequency {
  ONCE = 'once',
  DAILY = 'daily',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
}

@Entity('sms_rules')
@Index(['status'])
@Index(['trigger_type'])
export class SmsRule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text', unique: true })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'uuid' })
  template_id: string;

  @Column({
    type: 'enum',
    enum: RuleTriggerType,
    default: RuleTriggerType.TIME_BASED,
  })
  trigger_type: RuleTriggerType;

  @Column({
    type: 'enum',
    enum: RuleStatus,
    default: RuleStatus.PAUSED,
  })
  status: RuleStatus;

  // Flag to indicate if this rule targets booth contacts
  @Column({ type: 'boolean', default: false })
  booth_targeting_enabled: boolean;

  // Scheduling mode: determines when booth-based SMS are sent
  // 'ac_election_start_time' - Send at AC election start time
  // 'ac_election_end_time' - Send at AC election end time
  @Column({
    type: 'enum',
    enum: SchedulingMode,
    nullable: true,
  })
  scheduling_mode: SchedulingMode;

  // Trigger configuration
  // For time_based: { frequency: 'daily', time: '10:00', start_date: '2025-11-15', days: [1,2,3,4,5] }
  //   - start_date: For 'once' - exact date and time. For recurring - start date of series
  // For booth_based: Uses scheduling_mode to determine timing from AC election times
  @Column({ type: 'jsonb' })
  trigger_config: Record<string, any>;

  // Filter conditions
  // Example: { contact_group: 'customers', custom_field: { payment_status: 'pending' } }
  // For booth_based: { booth_status: ['PENDING', 'INVALID'], ac_ids: ['uuid'], contact_role: 'worker' }
  @Column({ type: 'jsonb', default: {} })
  conditions: Record<string, any>;

  // Frequency for recurring rules
  @Column({
    type: 'enum',
    enum: RuleFrequency,
    default: RuleFrequency.ONCE,
  })
  frequency: RuleFrequency;

  // Cooldown period in minutes to prevent duplicate sends
  @Column({ type: 'integer', default: 1440 }) // 24 hours default
  cooldown_minutes: number;

  // Daily send limit per rule
  @Column({ type: 'integer', nullable: true })
  daily_limit: number;

  // Hourly send limit per rule
  @Column({ type: 'integer', nullable: true })
  hourly_limit: number;

  // Statistics
  @Column({ type: 'integer', default: 0 })
  total_executions: number;

  @Column({ type: 'integer', default: 0 })
  total_sent: number;

  @Column({ type: 'integer', default: 0 })
  total_failed: number;

  @Column({ type: 'timestamptz', nullable: true })
  last_executed_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  next_execution_at: Date | null;

  // Auto-pause on high failure rate
  @Column({ type: 'boolean', default: true })
  auto_pause_on_failure: boolean;

  @Column({ type: 'integer', default: 50 }) // Pause if failure rate > 50%
  failure_threshold_percent: number;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @ManyToOne(() => SmsTemplate)
  @JoinColumn({ name: 'template_id' })
  template: SmsTemplate;
}
