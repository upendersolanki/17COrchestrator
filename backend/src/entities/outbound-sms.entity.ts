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
import { Booth } from './booth.entity';
import { SmsCampaign } from './sms-campaign.entity';
import { SmsRule } from './sms-rule.entity';

export enum SMSStatus {
  PENDING = 'pending',
  SENT = 'sent',
  DELIVERED = 'delivered',
  FAILED = 'failed',
  UNDELIVERED = 'undelivered',
}

@Entity('outbound_sms')
@Index(['booth_id'])
@Index(['sent_at'])
@Index(['status'])
export class OutboundSMS {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'timestamptz' })
  sent_at: Date;

  @Column({ type: 'uuid', nullable: true })
  booth_id: string | null;

  @Column({ type: 'text' })
  phone_e164: string;

  @Column({ type: 'text', nullable: true })
  role: string | null;

  @Column({ type: 'text' })
  template: string;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'text', nullable: true })
  provider_message_id: string | null;

  @Column({
    type: 'enum',
    enum: SMSStatus,
    default: SMSStatus.PENDING,
  })
  status: SMSStatus;

  @Column({ type: 'text', nullable: true })
  error: string | null;

  @Column({ type: 'uuid', nullable: true })
  campaign_id: string | null;

  @Column({ type: 'uuid', nullable: true })
  rule_id: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  delivered_at: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @ManyToOne(() => Booth, (booth) => booth.outbound_sms, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'booth_id' })
  booth: Booth | null;

  @ManyToOne(() => SmsCampaign, { nullable: true })
  @JoinColumn({ name: 'campaign_id' })
  campaign: SmsCampaign | null;

  @ManyToOne(() => SmsRule, { nullable: true })
  @JoinColumn({ name: 'rule_id' })
  rule: SmsRule | null;
}
