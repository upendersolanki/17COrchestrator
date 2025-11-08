export default () => ({
  node_env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  base_url: process.env.BASE_URL || 'http://localhost:3000',
  admin_app_url: process.env.ADMIN_APP_URL || 'http://localhost:3001',
  pwa_url: process.env.PWA_URL || 'http://localhost:3002',

  database: {
    url: process.env.DATABASE_URL,
  },

  redis: (() => {
    // Parse REDIS_URL if provided (e.g., redis://redis:6379)
    if (process.env.REDIS_URL) {
      try {
        const url = new URL(process.env.REDIS_URL);
        return {
          host: url.hostname,
          port: parseInt(url.port || '6379', 10),
          password: url.password || process.env.REDIS_PASSWORD || '',
        };
      } catch (e) {
        console.warn('Failed to parse REDIS_URL, falling back to individual env vars');
      }
    }
    // Fallback to individual environment variables
    return {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD || '',
    };
  })(),

  storage: {
    // Storage mode: 'local' for local filesystem, 's3' or undefined for AWS S3
    mode: process.env.STORAGE_MODE,
    // Local storage path (only used when mode=local)
    localPath: process.env.STORAGE_LOCAL_PATH,
    bucket: process.env.STORAGE_BUCKET || process.env.S3_BUCKET_UPLOADS || process.env.AWS_S3_UPLOADS_BUCKET || 'form17c-images',
    // endpoint is optional - only set for MinIO/local, leave undefined for AWS S3
    endpoint: process.env.S3_ENDPOINT,
    // accessKey/secretKey are optional - only set for MinIO/local or explicit credentials
    // Leave undefined to use EC2 instance role or environment credentials
    accessKey: process.env.S3_ACCESS_KEY || process.env.AWS_ACCESS_KEY_ID,
    secretKey: process.env.S3_SECRET_KEY || process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION || process.env.S3_REGION || 'us-east-1',
    // forcePathStyle: true for MinIO, false (or undefined) for AWS S3
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
  },

  security: {
    linkSigningSecret: process.env.LINK_SIGNING_SECRET,
    jwtSecret: process.env.JWT_SECRET,
    jwtExpiry: process.env.JWT_EXPIRY || '24h',
  },

  sms: {
    provider: process.env.SMS_PROVIDER || 'twilio',
    twilio: {
      sid: process.env.TWILIO_SID,
      token: process.env.TWILIO_TOKEN,
      from: process.env.TWILIO_FROM,
    },
    gupshup: {
      apikey: process.env.GUPSHUP_APIKEY,
      sender: process.env.GUPSHUP_SENDER,
    },
    msg91: {
      apikey: process.env.MSG91_APIKEY,
      sender: process.env.MSG91_SENDER,
    },
    fast2sms: {
      apikey: process.env.FAST2SMS_APIKEY,
      sender_id: process.env.FAST2SMS_SENDER_ID,
      route: process.env.FAST2SMS_ROUTE,
      entity_id: process.env.FAST2SMS_ENTITY_ID,
    },
    templates: {
      initial: process.env.SMS_TEMPLATE_INITIAL,
      reminder_1: process.env.SMS_TEMPLATE_REMINDER_1,
      reminder_2: process.env.SMS_TEMPLATE_REMINDER_2,
      reminder_3: process.env.SMS_TEMPLATE_REMINDER_3,
      escalation_l1: process.env.SMS_TEMPLATE_ESCALATION_L1,
      escalation_l2: process.env.SMS_TEMPLATE_ESCALATION_L2,
    },
  },

  reminders: {
    intervalMinutes: parseInt(process.env.REMINDER_INTERVAL_MINUTES || '15', 10),
    defaultGracePeriodMinutes: parseInt(process.env.DEFAULT_GRACE_PERIOD_MINUTES || '180', 10),
  },

  images: {
    maxSizeMB: parseInt(process.env.MAX_IMAGE_SIZE_MB || '10', 10),
    targetSizeKB: parseInt(process.env.TARGET_IMAGE_SIZE_KB || '500', 10),
    maxDimension: parseInt(process.env.MAX_IMAGE_DIMENSION || '1600', 10),
    quality: parseFloat(process.env.IMAGE_QUALITY || '0.8'),
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  },

  cors: {
    origins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3001', 'http://localhost:3002'],
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
});
