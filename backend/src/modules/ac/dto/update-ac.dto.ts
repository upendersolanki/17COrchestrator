import { IsString, IsDateString, IsOptional, IsInt, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateACDto {
  @ApiProperty({ example: 'Andheri West', description: 'AC name', required: false })
  @IsString()
  @IsOptional()
  ac_name?: string;

  @ApiProperty({ example: 'Mumbai', description: 'District name', required: false })
  @IsString()
  @IsOptional()
  district?: string;

  @ApiProperty({ example: 'Bihar', description: 'State name', required: false })
  @IsString()
  @IsOptional()
  state?: string;

  @ApiProperty({ example: '2025-05-15', description: 'Election date (YYYY-MM-DD)', required: false })
  @IsDateString()
  @IsOptional()
  election_date?: string;

  @ApiProperty({ example: '07:00:00', description: 'Election start time (HH:MM:SS)', required: false })
  @IsString()
  @IsOptional()
  election_start_time?: string;

  @ApiProperty({ example: '18:00:00', description: 'Election end time (HH:MM:SS)', required: false })
  @IsString()
  @IsOptional()
  election_end_time?: string;
}
