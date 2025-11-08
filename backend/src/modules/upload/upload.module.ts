import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Booth } from '../../entities/booth.entity';
import { Upload } from '../../entities/upload.entity';
import { AC } from '../../entities/ac.entity';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';
import { ImageValidationService } from './image-validation.service';
import { AppSettingsModule } from '../app-settings/app-settings.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Booth, Upload, AC]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('security.linkSigningSecret'),
      }),
    }),
    AppSettingsModule,
  ],
  controllers: [UploadController],
  providers: [UploadService, ImageValidationService],
  exports: [UploadService, ImageValidationService],
})
export class UploadModule {}
