import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AC } from '../../entities/ac.entity';
import { Booth } from '../../entities/booth.entity';
import { Contact } from '../../entities/contact.entity';
import { StorageModule } from '../storage/storage.module';
import { ExportController } from './export.controller';
import { ExportService } from './export.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([AC, Booth, Contact]),
    StorageModule,
  ],
  controllers: [ExportController],
  providers: [ExportService],
  exports: [ExportService],
})
export class ExportModule {}
