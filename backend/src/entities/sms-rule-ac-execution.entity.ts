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
import { SmsRule } from './sms-rule.entity';
import { AC } from './ac.entity';

export enum AcExecutionStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

@Entity('sms_rule_ac_executions')
@Index(['rule_id'])
@Index(['ac_id'])
@Index(['status'], { where: '"status" = \'pending\'' })
@Index(['execution_time'], {
  where: '"status" = \'pending\' AND "execution_time" <= NOW()',
})
export class SmsRuleAcExecution {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  rule_id: string;

  @Column({ type: 'uuid' })
  ac_id: string;

  @Column({ type: 'timestamptz' })
  execution_time: Date;

  @Column({ type: 'timestamptz', nullable: true })
  executed_at: Date;

  @Column({
    type: 'text',
    default: AcExecutionStatus.PENDING,
  })
  status: string;

  @Column({ type: 'integer', default: 0 })
  total_sent: number;

  @Column({ type: 'integer', default: 0 })
  total_failed: number;

  @Column({ type: 'text', nullable: true })
  error_message: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @ManyToOne(() => SmsRule, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'rule_id' })
  rule: SmsRule;

  @ManyToOne(() => AC, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ac_id' })
  ac: AC;
}
