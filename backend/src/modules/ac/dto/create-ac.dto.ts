import { IsString, IsNotEmpty, IsDateString, IsOptional, IsInt, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateACDto {
  @ApiProperty({ example: '146', description: 'AC number (unique identifier)' })
  @IsString()
  @IsNotEmpty()
  ac_number: string;

  @ApiProperty({ example: 'Andheri West', description: 'AC name' })
  @IsString()
  @IsNotEmpty()
  ac_name: string;

  @ApiProperty({ example: 'Mumbai', description: 'District name' })
  @IsString()
  @IsOptional()
  district: string;

  @ApiProperty({ example: 'Bihar', description: 'State name' })
  @IsString()
  @IsNotEmpty()
  state: string;

  @ApiProperty({ example: '2025-05-15', description: 'Election date (YYYY-MM-DD)' })
  @IsDateString()
  election_date: string;

  @ApiProperty({ example: '07:00:00', description: 'Election start time (HH:MM:SS)' })
  @IsString()
  @IsNotEmpty()
  election_start_time: string;

  @ApiProperty({ example: '18:00:00', description: 'Election end time (HH:MM:SS)' })
  @IsString()
  @IsNotEmpty()
  election_end_time: string;
}
