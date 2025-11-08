import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UploadByBoothDto {
  @ApiProperty({ description: 'Booth UID (format: AC-BOOTH, e.g., 1-001)' })
  @IsString()
  @IsNotEmpty()
  booth_uid: string;

  @ApiProperty({ description: 'Base64-encoded image data' })
  @IsString()
  @IsNotEmpty()
  imageBase64: string;

  @ApiProperty({ description: 'User agent string (optional)', required: false })
  @IsString()
  @IsOptional()
  ua?: string;
}
