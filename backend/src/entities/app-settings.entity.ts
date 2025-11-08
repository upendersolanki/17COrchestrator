import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('app_settings')
export class AppSettings {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Unique key for each setting
  @Column({ type: 'text', unique: true })
  setting_key: string;

  // Setting value stored as JSON for flexibility
  @Column({ type: 'jsonb' })
  setting_value: any;

  // Description of what this setting does
  @Column({ type: 'text', nullable: true })
  description: string;

  // Category for grouping settings
  @Column({ type: 'text', default: 'general' })
  category: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
