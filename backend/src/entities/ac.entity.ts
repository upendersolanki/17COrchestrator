import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { Booth } from './booth.entity';

@Entity('acs')
export class AC {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text', unique: true })
  ac_number: string;

  @Column({ type: 'text' })
  ac_name: string;

  @Column({ type: 'text' })
  district: string;

  @Column({ type: 'text', default: 'Bihar' })
  state: string;

  @Column({
    type: 'date',
    transformer: {
      to: (value: string | Date) => value,
      from: (value: Date) => {
        if (!value) return null;
        // Return date as YYYY-MM-DD string to prevent timezone issues
        if (value instanceof Date) {
          const year = value.getFullYear();
          const month = String(value.getMonth() + 1).padStart(2, '0');
          const day = String(value.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        }
        return value;
      },
    },
  })
  election_date: string;

  @Column({ type: 'time' })
  election_start_time: string;

  @Column({ type: 'time' })
  election_end_time: string;

  @Column({ type: 'timestamptz', nullable: true })
  cutoff_at: Date;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @OneToMany(() => Booth, (booth) => booth.ac)
  booths: Booth[];
}
