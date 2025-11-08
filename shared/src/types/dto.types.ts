/**
 * Data Transfer Objects (DTOs) for API requests and responses
 */

import { BoothStatus, ContactRole, AdminRole, SMSStatus } from './database.types';

// ============================================
// AUTH DTOs
// ============================================

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface LoginResponseDto {
  access_token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: AdminRole;
  };
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: AdminRole;
  iat?: number;
  exp?: number;
}

// ============================================
// UPLOAD LINK DTOs
// ============================================

export interface UploadLinkPayload {
  b: string; // booth_uid
  exp: number; // Unix timestamp
}

export interface GenerateUploadLinkDto {
  booth_uid: string;
  expiry_days?: number;
}

export interface UploadLinkResponseDto {
  booth_uid: string;
  upload_link: string;
  token: string;
  expires_at: string;
}

// ============================================
// UPLOAD DTOs
// ============================================

export interface UploadImageRequestDto {
  token: string;
  imageBase64: string;
  ua?: string;
}

export interface UploadImageResponseDto {
  ok: boolean;
  error?: string;
  booth_uid?: string;
  submitted_at?: string;
}

// ============================================
// AC DTOs
// ============================================

export interface CreateACDto {
  ac_number: string;
  ac_name: string;
  district: string;
  election_date: string;
  election_start_time: string;
  election_end_time: string;
  grace_minutes?: number;
}

export interface UpdateACDto {
  ac_name?: string;
  district?: string;
  election_date?: string;
  election_start_time?: string;
  election_end_time?: string;
  grace_minutes?: number;
}

export interface ACResponseDto {
  id: string;
  ac_number: string;
  ac_name: string;
  district: string;
  election_date: string;
  election_start_time: string;
  election_end_time: string;
  grace_minutes: number;
  cutoff_at: string;
  total_booths?: number;
  submitted_booths?: number;
  verified_booths?: number;
  pending_booths?: number;
}

// ============================================
// BOOTH DTOs
// ============================================

export interface CreateBoothDto {
  ac_id: string;
  booth_number: number;
  booth_name: string;
}

export interface UpdateBoothDto {
  booth_name?: string;
  remarks?: string;
}

export interface VerifyBoothDto {
  status: BoothStatus.VERIFIED | BoothStatus.INVALID;
  remarks?: string;
}

export interface BoothResponseDto {
  id: string;
  ac_id: string;
  booth_number: number;
  booth_uid: string;
  booth_name: string;
  status: BoothStatus;
  part1_url: string | null;
  submitted_at: string | null;
  verified_at: string | null;
  remarks: string | null;
  reminder_cycle: number;
  last_cycle_at: string | null;
  ac?: {
    ac_number: string;
    ac_name: string;
    district: string;
  };
  contacts?: ContactResponseDto[];
}

export interface BoothListQueryDto {
  ac_id?: string;
  district?: string;
  status?: BoothStatus;
  reminder_cycle_gte?: number;
  page?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: 'ASC' | 'DESC';
}

export interface BoothListResponseDto {
  data: BoothResponseDto[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

// ============================================
// CONTACT DTOs
// ============================================

export interface CreateContactDto {
  booth_id: string;
  role: ContactRole;
  contact_name: string;
  phone_e164: string;
  priority?: number;
  language?: string;
}

export interface UpdateContactDto {
  contact_name?: string;
  phone_e164?: string;
  role?: ContactRole;
  priority?: number;
  language?: string;
  active?: boolean;
}

export interface ContactResponseDto {
  id: string;
  booth_id: string;
  role: ContactRole;
  contact_name: string;
  phone_e164: string;
  priority: number;
  language: string;
  active: boolean;
}

export interface BulkImportContactsDto {
  contacts: Array<{
    booth_uid: string;
    role: ContactRole;
    contact_name: string;
    phone_e164: string;
    priority?: number;
    language?: string;
  }>;
}

// ============================================
// SMS DTOs
// ============================================

export interface SendInitialSMSDto {
  ac_id?: string; // If not provided, send to all ACs
  booth_ids?: string[]; // Optional: send to specific booths only
}

export interface SendReminderDto {
  booth_id: string;
  force?: boolean; // Force send even if cycle limit reached
}

export interface SMSBlastResponseDto {
  ok: boolean;
  total_sent: number;
  failed: number;
  booth_ids: string[];
}

export interface RunRemindersResponseDto {
  ok: boolean;
  processed: number;
  reminders_sent: number;
  escalations_sent: number;
  details: Array<{
    booth_uid: string;
    cycle: number;
    workers_notified: number;
    l1_notified: number;
    l2_notified: number;
  }>;
}

export interface SMSLogResponseDto {
  id: string;
  sent_at: string;
  booth_uid: string;
  phone_e164: string;
  role: string | null;
  template: string;
  body: string;
  status: SMSStatus;
  error: string | null;
}

// ============================================
// DASHBOARD DTOs
// ============================================

export interface DashboardStatsDto {
  total_acs: number;
  total_booths: number;
  submitted_booths: number;
  verified_booths: number;
  pending_booths: number;
  invalid_booths: number;
  submission_percentage: number;
  verification_percentage: number;
  ac_stats: Array<{
    ac_id: string;
    ac_number: string;
    ac_name: string;
    district: string;
    total_booths: number;
    submitted_booths: number;
    verified_booths: number;
    pending_booths: number;
    submission_percentage: number;
  }>;
  reminder_stats: {
    cycle_0: number;
    cycle_1: number;
    cycle_2: number;
    cycle_3: number;
  };
}

// ============================================
// EXPORT DTOs
// ============================================

export interface ExportBoothsQueryDto {
  ac_id?: string;
  district?: string;
  status?: BoothStatus;
}

export interface ExportImagesQueryDto {
  ac_id?: string;
  district?: string;
  status?: BoothStatus.VERIFIED | BoothStatus.SUBMITTED_UNVERIFIED;
}

// ============================================
// ADMIN USER DTOs
// ============================================

export interface CreateAdminUserDto {
  name: string;
  email: string;
  password: string;
  role: AdminRole;
}

export interface UpdateAdminUserDto {
  name?: string;
  email?: string;
  password?: string;
  role?: AdminRole;
}

export interface AdminUserResponseDto {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  created_at: string;
}
