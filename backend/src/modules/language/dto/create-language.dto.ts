import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsBoolean, IsInt, IsOptional } from 'class-validator';

export class CreateLanguageDto {
  @ApiProperty({ example: 'en', description: 'Language code (ISO 639-1)' })
  @IsString()
  @IsNotEmpty()
  language_code: string;

  @ApiProperty({ example: 'English', description: 'Language name in English' })
  @IsString()
  @IsNotEmpty()
  language_name: string;

  @ApiProperty({ example: 'English', description: 'Language name in native script', required: false })
  @IsString()
  @IsOptional()
  native_name?: string;

  @ApiProperty({ example: true, description: 'Whether language is active', required: false })
  @IsBoolean()
  @IsOptional()
  active?: boolean;

  @ApiProperty({ example: 0, description: 'Sort order for display', required: false })
  @IsInt()
  @IsOptional()
  sort_order?: number;
}
