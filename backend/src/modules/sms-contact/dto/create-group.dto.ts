import { IsString, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateSmsContactGroupDto {
  @ApiProperty({ example: 'VIP Customers' })
  @IsString()
  name: string;

  @ApiProperty({ required: false, example: 'High-value customers' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false, example: '#3b82f6' })
  @IsOptional()
  @IsString()
  color?: string;
}
