import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToMany,
  ManyToOne,
  JoinTable,
  JoinColumn,
} from 'typeorm';
import { SmsContactGroup } from './sms-contact-group.entity';
import { Contact } from './contact.entity';

@Entity('sms_contacts')
@Index(['phone_e164'], { unique: true })
@Index(['created_at'])
export class SmsContact {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', unique: true })
  phone_e164: string;

  @Column({ type: 'text', nullable: true })
  email: string;

  // Custom fields for personalization (stored as JSON)
  // Example: { "amount": "5000", "due_date": "2025-11-01", "account_no": "123456" }
  @Column({ type: 'jsonb', default: {} })
  custom_fields: Record<string, string>;

  // Tags for filtering (e.g., ["vip", "premium", "active"])
  @Column({ type: 'jsonb', default: [] })
  tags: string[];

  @Column({ type: 'boolean', default: true })
  active: boolean;

  // DND status (Do Not Disturb) - for promotional messages
  @Column({ type: 'boolean', default: false })
  is_dnd: boolean;

  // SMS engagement statistics
  @Column({ type: 'integer', default: 0 })
  total_sms_sent: number;

  @Column({ type: 'integer', default: 0 })
  total_sms_delivered: number;

  @Column({ type: 'integer', default: 0 })
  total_sms_failed: number;

  @Column({ type: 'timestamptz', nullable: true })
  last_sms_sent_at: Date;

  // Notes or additional information
  @Column({ type: 'text', nullable: true })
  notes: string;

  // Link to booth/AC contact (optional)
  @Column({ type: 'uuid', nullable: true })
  contact_id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  // Relationship to booth/AC contact
  @ManyToOne(() => Contact, { nullable: true })
  @JoinColumn({ name: 'contact_id' })
  contact: Contact;

  // Many-to-many relationship with contact groups
  @ManyToMany(() => SmsContactGroup, (group) => group.contacts)
  @JoinTable({
    name: 'sms_contact_group_members',
    joinColumn: { name: 'contact_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'group_id', referencedColumnName: 'id' },
  })
  groups: SmsContactGroup[];
}
