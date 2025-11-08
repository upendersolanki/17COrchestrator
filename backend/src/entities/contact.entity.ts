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

@Entity('contacts')
@Index(['booth_id', 'role', 'active'])
export class Contact {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  booth_id: string;

  @Column({ type: 'text' })
  role: string; // Changed from enum to text to support dynamic roles

  @Column({ type: 'text' })
  contact_name: string;

  @Column({ type: 'text' })
  phone_e164: string;

  @Column({ type: 'int', default: 1 })
  priority: number;

  @Column({ type: 'text', default: 'en' })
  language: string;

  @Column({ type: 'boolean', default: true })
  active: boolean;

  @Column({ type: 'text', nullable: true })
  escalation_l1_name: string;

  @Column({ type: 'text', nullable: true })
  escalation_l1_role: string;

  @Column({ type: 'text', nullable: true })
  escalation_l1_phone: string;

  @Column({ type: 'text', nullable: true })
  escalation_l2_name: string;

  @Column({ type: 'text', nullable: true })
  escalation_l2_role: string;

  @Column({ type: 'text', nullable: true })
  escalation_l2_phone: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @ManyToOne(() => Booth, (booth) => booth.contacts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'booth_id' })
  booth: Booth;
}
