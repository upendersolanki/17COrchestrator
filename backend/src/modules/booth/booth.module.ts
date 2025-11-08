import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booth } from '../../entities/booth.entity';
import { AC } from '../../entities/ac.entity';
import { BoothController } from './booth.controller';
import { BoothService } from './booth.service';
import { UploadModule } from '../upload/upload.module';
import { AppSettingsModule } from '../app-settings/app-settings.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Booth, AC]),
    UploadModule,
    AppSettingsModule,
  ],
  controllers: [BoothController],
  providers: [BoothService],
  exports: [BoothService],
})
export class BoothModule {}
