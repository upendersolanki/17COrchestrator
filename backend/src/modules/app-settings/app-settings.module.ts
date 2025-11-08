import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppSettingsService } from './app-settings.service';
import { AppSettingsController } from './app-settings.controller';
import { AppSettings } from '../../entities/app-settings.entity';
import { Booth } from '../../entities/booth.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AppSettings, Booth])],
  controllers: [AppSettingsController],
  providers: [AppSettingsService],
  exports: [AppSettingsService],
})
export class AppSettingsModule {}
