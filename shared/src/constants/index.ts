/**
 * Shared constants for Form 17C Election Monitoring System
 */

export const SMS_TEMPLATES = {
  INITIAL: 'initial',
  REMINDER_1: 'reminder_1',
  REMINDER_2: 'reminder_2',
  REMINDER_3: 'reminder_3',
  ESCALATION_L1: 'escalation_l1',
  ESCALATION_L2: 'escalation_l2',
} as const;

export const SMS_TEMPLATE_MESSAGES = {
  [SMS_TEMPLATES.INITIAL]: '17C Part I upload: open your booth link and send a clear photo now: {{link}}',
  [SMS_TEMPLATES.REMINDER_1]: 'Reminder 1/3: Form 17C Part I still pending for booth {{booth_uid}}. Upload now: {{link}}',
  [SMS_TEMPLATES.REMINDER_2]: 'URGENT Reminder 2/3: Booth {{booth_uid}} Part I missing. Upload immediately: {{link}}',
  [SMS_TEMPLATES.REMINDER_3]: 'FINAL Reminder 3/3: Booth {{booth_uid}} Part I CRITICAL. Act now: {{link}}',
  [SMS_TEMPLATES.ESCALATION_L1]: 'Escalation: Booth {{booth_uid}} pending after 2 reminders. Please assist: {{link}}',
  [SMS_TEMPLATES.ESCALATION_L2]: 'Level 2 Alert: Booth {{booth_uid}} still pending. Immediate action required: {{link}}',
} as const;

export const IMAGE_CONSTRAINTS = {
  MAX_SIZE_MB: 10,
  MAX_SIZE_BYTES: 10 * 1024 * 1024,
  TARGET_SIZE_KB: 500,
  MAX_DIMENSION: 1600,
  QUALITY: 0.8,
  ALLOWED_MIME_TYPES: ['image/jpeg', 'image/jpg', 'image/png'],
} as const;

export const REMINDER_CONFIG = {
  MAX_CYCLES: 3,
  DEFAULT_INTERVAL_MINUTES: 15,
  DEFAULT_GRACE_PERIOD_MINUTES: 180,
  ESCALATION_L1_CYCLE: 2,
  ESCALATION_L2_CYCLE: 3,
} as const;

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 50,
  MAX_LIMIT: 1000,
} as const;

export const JWT_CONFIG = {
  DEFAULT_EXPIRY: '24h',
  UPLOAD_LINK_EXPIRY_DAYS: 3,
} as const;

export const RATE_LIMITS = {
  UPLOAD: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_REQUESTS: 10,
  },
  API: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_REQUESTS: 100,
  },
} as const;

export const CACHE_TTL = {
  BOOTH_LIST: 30, // seconds
  DASHBOARD_STATS: 60, // seconds
  AC_LIST: 300, // seconds (5 minutes)
} as const;

export const FILE_PATHS = {
  UPLOADS: (ac_number: string, booth_uid: string, filename: string) =>
    `${ac_number}/${booth_uid}/part1/${filename}`,
} as const;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
} as const;

export const ERROR_MESSAGES = {
  // Auth errors
  INVALID_CREDENTIALS: 'Invalid email or password',
  UNAUTHORIZED: 'Unauthorized access',
  FORBIDDEN: 'You do not have permission to perform this action',
  TOKEN_EXPIRED: 'Token has expired',

  // Upload errors
  INVALID_TOKEN: 'Invalid or expired upload link',
  INVALID_IMAGE_FORMAT: 'Invalid image format. Please upload a JPEG or PNG image',
  IMAGE_TOO_LARGE: 'Image size exceeds maximum allowed size',
  UPLOAD_FAILED: 'Failed to upload image. Please try again',

  // Booth errors
  BOOTH_NOT_FOUND: 'Booth not found',
  BOOTH_ALREADY_VERIFIED: 'Booth has already been verified',

  // AC errors
  AC_NOT_FOUND: 'Assembly Constituency not found',
  AC_NUMBER_EXISTS: 'AC number already exists',

  // Contact errors
  CONTACT_NOT_FOUND: 'Contact not found',
  INVALID_PHONE_NUMBER: 'Invalid phone number format. Use E.164 format (+919876543210)',

  // SMS errors
  SMS_SEND_FAILED: 'Failed to send SMS',
  SMS_PROVIDER_ERROR: 'SMS provider error',

  // Generic errors
  VALIDATION_ERROR: 'Validation error',
  NOT_FOUND: 'Resource not found',
  INTERNAL_ERROR: 'Internal server error',
} as const;
