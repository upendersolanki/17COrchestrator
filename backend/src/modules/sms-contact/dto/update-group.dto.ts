import { IsString, IsOptional, IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateSmsContactGroupDto {
  @ApiProperty({ required: false, example: 'VIP Customers' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false, example: 'High-value customers' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false, example: '#3b82f6' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiProperty({ required: false, example: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
