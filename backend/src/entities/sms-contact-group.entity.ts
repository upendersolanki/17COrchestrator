import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToMany,
} from 'typeorm';
import { SmsContact } from './sms-contact.entity';

@Entity('sms_contact_groups')
@Index(['name'], { unique: true })
export class SmsContactGroup {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text', unique: true })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  // Color for UI display (hex code)
  @Column({ type: 'text', default: '#3b82f6' })
  color: string;

  @Column({ type: 'boolean', default: true })
  active: boolean;

  // Statistics
  @Column({ type: 'integer', default: 0 })
  member_count: number;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  // Many-to-many relationship with contacts
  @ManyToMany(() => SmsContact, (contact) => contact.groups)
  contacts: SmsContact[];
}
