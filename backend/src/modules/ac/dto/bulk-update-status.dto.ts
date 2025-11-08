import { IsArray, IsBoolean, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BulkUpdateStatusDto {
  @ApiProperty({
    description: 'Array of AC IDs to update',
    example: ['uuid-1', 'uuid-2'],
  })
  @IsArray()
  @IsUUID('4', { each: true })
  ac_ids: string[];

  @ApiProperty({
    description: 'Set AC(s) as active or inactive',
    example: true,
  })
  @IsBoolean()
  is_active: boolean;
}
