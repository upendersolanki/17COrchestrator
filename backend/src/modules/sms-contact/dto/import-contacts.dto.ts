import { IsArray } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ImportContactsDto {
  @ApiProperty({
    example: [
      {
        name: 'John Doe',
        phone_e164: '+919876543210',
        email: 'john@example.com',
        custom_fields: { amount: '5000' },
        tags: ['vip'],
        group_ids: ['group-1'],
      },
    ],
  })
  @IsArray()
  contacts: Array<{
    name: string;
    phone_e164: string;
    email?: string;
    custom_fields?: Record<string, string>;
    tags?: string[];
    notes?: string;
    group_ids?: string[];
  }>;
}
