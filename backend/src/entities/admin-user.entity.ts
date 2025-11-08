import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';

export enum AdminRole {
  ADMIN = 'admin',
  VERIFIER = 'verifier',
  VIEWER = 'viewer',
}

export enum AdminUserStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  SUSPENDED = 'suspended',
  PENDING = 'pending',
}

@Entity('admin_users')
@Index(['email'], { unique: true })
export class AdminUser {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', unique: true })
  email: string;

  @Column({ type: 'text' })
  password_hash: string;

  @Column({
    type: 'enum',
    enum: AdminRole,
    default: AdminRole.VIEWER,
  })
  role: AdminRole;

  @Column({
    type: 'enum',
    enum: AdminUserStatus,
    default: AdminUserStatus.PENDING,
  })
  status: AdminUserStatus;

  // Email verification
  @Column({ type: 'boolean', default: false })
  email_verified: boolean;

  @Column({ type: 'text', nullable: true })
  email_verification_token: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  email_verification_expires: Date | null;

  // Password reset
  @Column({ type: 'text', nullable: true })
  password_reset_token: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  password_reset_expires: Date | null;

  // Invitation
  @Column({ type: 'text', nullable: true })
  invitation_token: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  invitation_expires: Date | null;

  @Column({ type: 'uuid', nullable: true })
  invited_by: string | null;

  // Account security
  @Column({ type: 'integer', default: 0 })
  failed_login_attempts: number;

  @Column({ type: 'timestamptz', nullable: true })
  locked_until: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  last_login_at: Date | null;

  // Two-factor authentication (optional for future)
  @Column({ type: 'text', nullable: true })
  two_factor_secret: string | null;

  @Column({ type: 'boolean', default: false })
  two_factor_enabled: boolean;

  // Additional profile fields
  @Column({ type: 'text', nullable: true })
  phone: string | null;

  @Column({ type: 'text', nullable: true })
  avatar_url: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deleted_at: Date | null;
}
