import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UploadImageDto {
  @ApiProperty({ description: 'Signed JWT token for upload authorization' })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({ description: 'Base64-encoded image data' })
  @IsString()
  @IsNotEmpty()
  imageBase64: string;

  @ApiProperty({ description: 'User agent string (optional)', required: false })
  @IsString()
  @IsOptional()
  ua?: string;
}
