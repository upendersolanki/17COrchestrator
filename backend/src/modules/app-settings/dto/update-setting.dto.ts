import { IsString, IsOptional, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateSettingDto {
  @ApiProperty({ example: 'https://example.com' })
  @IsNotEmpty()
  setting_value: any;

  @ApiProperty({ required: false, example: 'Base URL for booth links' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false, example: 'general' })
  @IsOptional()
  @IsString()
  category?: string;
}
