import { IsString, IsEmail, IsOptional, IsObject, IsArray, IsBoolean, ValidateIf } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateSmsContactDto {
  @ApiProperty({ required: false, example: 'John Doe' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false, example: '+919876543210' })
  @IsOptional()
  @IsString()
  phone_e164?: string;

  @ApiProperty({ required: false, example: 'john@example.com' })
  @IsOptional()
  @ValidateIf((o) => o.email && o.email.length > 0)
  @IsEmail()
  email?: string;

  @ApiProperty({ required: false, example: { amount: '5000', due_date: '2025-11-01' } })
  @IsOptional()
  @IsObject()
  custom_fields?: Record<string, string>;

  @ApiProperty({ required: false, example: ['vip', 'premium'] })
  @IsOptional()
  @IsArray()
  tags?: string[];

  @ApiProperty({ required: false, example: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiProperty({ required: false, example: false })
  @IsOptional()
  @IsBoolean()
  is_dnd?: boolean;

  @ApiProperty({ required: false, example: 'Important customer' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ required: false, example: ['group-id-1', 'group-id-2'] })
  @IsOptional()
  @IsArray()
  group_ids?: string[];
}
