import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import configuration from './config/configuration';
import { dataSourceOptions } from './config/typeorm.config';

// Modules
import { AuthModule } from './modules/auth/auth.module';
import { ACModule } from './modules/ac/ac.module';
import { BoothModule } from './modules/booth/booth.module';
import { ContactModule } from './modules/contact/contact.module';
import { UploadModule } from './modules/upload/upload.module';
import { SMSModule } from './modules/sms/sms.module';
import { ReminderModule } from './modules/reminder/reminder.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { ExportModule } from './modules/export/export.module';
import { HealthModule } from './modules/health/health.module';
import { StorageModule } from './modules/storage/storage.module';
import { RoleModule } from './modules/role/role.module';
import { LanguageModule } from './modules/language/language.module';
import { SmsTemplateModule } from './modules/sms-template/sms-template.module';
import { SmsContactModule } from './modules/sms-contact/sms-contact.module';
import { SmsCampaignModule } from './modules/sms-campaign/sms-campaign.module';
import { SmsRuleModule } from './modules/sms-rule/sms-rule.module';
import { AppSettingsModule } from './modules/app-settings/app-settings.module';
import { UploadsStaticModule } from './modules/uploads-static/uploads-static.module';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),

    // Database
    TypeOrmModule.forRoot(dataSourceOptions),

    // Redis & BullMQ
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get('redis.host'),
          port: configService.get('redis.port'),
          password: configService.get('redis.password') || undefined,
        },
      }),
    }),

    // Rate limiting
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        throttlers: [{
          ttl: configService.get<number>('rateLimit.windowMs') || 900000,
          limit: configService.get<number>('rateLimit.maxRequests') || 100,
        }],
      }),
    }),

    // Scheduler for cron jobs
    ScheduleModule.forRoot(),

    // Feature modules
    AuthModule,
    ACModule,
    BoothModule,
    ContactModule,
    RoleModule,
    LanguageModule,
    UploadModule,
    SMSModule,
    SmsTemplateModule,
    SmsContactModule,
    SmsCampaignModule,
    SmsRuleModule,
    AppSettingsModule,
    ReminderModule,
    DashboardModule,
    ExportModule,
    HealthModule,
    StorageModule,
    UploadsStaticModule,
  ],
})
export class AppModule {}
