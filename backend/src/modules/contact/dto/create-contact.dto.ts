import { IsString, IsNotEmpty, IsInt, IsOptional, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateContactDto {
  @ApiProperty({ example: 'uuid-of-booth', description: 'Booth ID' })
  @IsString()
  @IsNotEmpty()
  booth_id: string;

  @ApiProperty({
    example: 'worker',
    description: 'Contact role key (must match a role_key from roles table)',
  })
  @IsString()
  @IsNotEmpty()
  role: string;

  @ApiProperty({ example: 'Rajesh Kumar', description: 'Contact name' })
  @IsString()
  @IsNotEmpty()
  contact_name: string;

  @ApiProperty({
    example: '+919876543210',
    description: 'Phone number in E.164 format',
  })
  @IsString()
  @IsNotEmpty()
  phone_e164: string;

  @ApiProperty({
    example: 1,
    description: 'Contact priority (lower number = higher priority)',
    required: false,
  })
  @IsInt()
  @Min(1)
  @IsOptional()
  priority?: number;

  @ApiProperty({
    example: 'en',
    description: 'Preferred language code (en, hi, mr, etc.)',
    required: false,
  })
  @IsString()
  @IsOptional()
  language?: string;

  @ApiProperty({
    example: 'Rajesh Kumar',
    description: 'L1 escalation contact name',
    required: false,
  })
  @IsString()
  @IsOptional()
  escalation_l1_name?: string;

  @ApiProperty({
    example: 'l1_supervisor',
    description: 'L1 escalation contact role',
    required: false,
  })
  @IsString()
  @IsOptional()
  escalation_l1_role?: string;

  @ApiProperty({
    example: '+919876543210',
    description: 'L1 escalation contact phone',
    required: false,
  })
  @IsString()
  @IsOptional()
  escalation_l1_phone?: string;

  @ApiProperty({
    example: 'Suresh Kumar',
    description: 'L2 escalation contact name',
    required: false,
  })
  @IsString()
  @IsOptional()
  escalation_l2_name?: string;

  @ApiProperty({
    example: 'l2_manager',
    description: 'L2 escalation contact role',
    required: false,
  })
  @IsString()
  @IsOptional()
  escalation_l2_role?: string;

  @ApiProperty({
    example: '+919876543210',
    description: 'L2 escalation contact phone',
    required: false,
  })
  @IsString()
  @IsOptional()
  escalation_l2_phone?: string;
}
