/**
 * Database entity types for Form 17C Election Monitoring System
 */

export enum BoothStatus {
  PENDING = 'pending',
  SUBMITTED_UNVERIFIED = 'submitted_unverified',
  VERIFIED = 'verified',
  INVALID = 'invalid',
}

export enum ContactRole {
  WORKER = 'worker',
  L1_SUPERVISOR = 'l1_supervisor',
  L2_MANAGER = 'l2_manager',
}

export enum AdminRole {
  ADMIN = 'admin',
  VERIFIER = 'verifier',
  VIEWER = 'viewer',
}

export enum UploadProcessingStatus {
  OK = 'ok',
  REJECTED = 'rejected',
  VIRUS_SUSPECT = 'virus_suspect',
}

export enum SMSStatus {
  PENDING = 'pending',
  SENT = 'sent',
  DELIVERED = 'delivered',
  FAILED = 'failed',
  UNDELIVERED = 'undelivered',
}

export interface AC {
  id: string;
  ac_number: string;
  ac_name: string;
  district: string;
  election_date: string; // YYYY-MM-DD format
  election_start_time: string;
  election_end_time: string;
  grace_minutes: number;
  cutoff_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface Booth {
  id: string;
  ac_id: string;
  booth_number: number;
  booth_uid: string;
  booth_name: string;
  status: BoothStatus;
  part1_object_key: string | null;
  part1_url: string | null;
  submitted_at: Date | null;
  verified_at: Date | null;
  remarks: string | null;
  reminder_cycle: number;
  last_cycle_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface Contact {
  id: string;
  booth_id: string;
  role: ContactRole;
  contact_name: string;
  phone_e164: string;
  phone_secondary: string | null;
  escalation_l1_name: string | null;
  escalation_l1_phone: string | null;
  escalation_l2_name: string | null;
  escalation_l2_phone: string | null;
  priority: number;
  language: string;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Upload {
  id: string;
  booth_id: string;
  received_at: Date;
  source_ip: string | null;
  user_agent: string | null;
  object_key: string;
  url: string;
  bytes: number;
  checksum_sha256: string;
  inferred_part: string;
  processing_status: UploadProcessingStatus;
  created_at: Date;
}

export interface OutboundSMS {
  id: string;
  sent_at: Date;
  booth_id: string;
  phone_e164: string;
  role: string | null;
  template: string;
  body: string;
  provider_message_id: string | null;
  status: SMSStatus;
  error: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: AdminRole;
  created_at: Date;
  updated_at: Date;
}

// Extended types with relations
export interface BoothWithRelations extends Booth {
  ac?: AC;
  contacts?: Contact[];
  uploads?: Upload[];
}

export interface ACWithBooths extends AC {
  booths?: Booth[];
}
