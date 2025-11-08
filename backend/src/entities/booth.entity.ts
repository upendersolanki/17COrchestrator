import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { AC } from './ac.entity';
import { Contact } from './contact.entity';
import { Upload } from './upload.entity';
import { OutboundSMS } from './outbound-sms.entity';

export enum BoothStatus {
  PENDING = 'pending',
  SUBMITTED_UNVERIFIED = 'submitted_unverified',
  VERIFIED = 'verified',
  INVALID = 'invalid',
}

@Entity('booths')
@Index(['ac_id', 'booth_number'])
@Index(['status'])
@Index(['reminder_cycle'])
@Index(['submitted_at'])
@Index(['verified_at'])
@Index(['ac_id', 'status'])
@Index(['upload_token'])
export class Booth {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ac_id: string;

  @Column({ type: 'int' })
  booth_number: number;

  @Column({ type: 'text', unique: true })
  booth_uid: string;

  @Column({ type: 'text' })
  booth_name: string;

  @Column({
    type: 'enum',
    enum: BoothStatus,
    default: BoothStatus.PENDING,
  })
  status: BoothStatus;

  @Column({ type: 'text', nullable: true })
  part1_object_key: string | null;

  @Column({ type: 'text', nullable: true })
  part1_url: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  submitted_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  verified_at: Date | null;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;

  @Column({ type: 'int', default: 0 })
  reminder_cycle: number;

  @Column({ type: 'timestamptz', nullable: true })
  last_cycle_at: Date | null;

  @Column({ type: 'text', nullable: true, unique: true })
  upload_token: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  token_expires_at: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @ManyToOne(() => AC, (ac) => ac.booths, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ac_id' })
  ac: AC;

  @OneToMany(() => Contact, (contact) => contact.booth)
  contacts: Contact[];

  @OneToMany(() => Upload, (upload) => upload.booth)
  uploads: Upload[];

  @OneToMany(() => OutboundSMS, (sms) => sms.booth)
  outbound_sms: OutboundSMS[];
}
