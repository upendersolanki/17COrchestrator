import { Module } from '@nestjs/common';
import { UploadsStaticController } from './uploads-static.controller';

@Module({
  controllers: [UploadsStaticController],
})
export class UploadsStaticModule {}
