import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AC } from '../../entities/ac.entity';
import { Booth } from '../../entities/booth.entity';
import { ACController } from './ac.controller';
import { ACService } from './ac.service';

@Module({
  imports: [TypeOrmModule.forFeature([AC, Booth])],
  controllers: [ACController],
  providers: [ACService],
  exports: [ACService],
})
export class ACModule {}
