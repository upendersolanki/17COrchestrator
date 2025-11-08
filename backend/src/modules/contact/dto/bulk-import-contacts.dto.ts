import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty } from 'class-validator';

export class BulkImportContactsDto {
  @ApiProperty({
    description: 'CSV string or array of contact objects',
    example: [
      {
        ac_number: '001',
        booth_number: 1,
        role: 'worker',
        contact_name: 'Rajesh Kumar',
        phone_e164: '+919876543210',
        priority: 1,
        language: 'en',
        escalation_l1_name: 'Supervisor Name',
        escalation_l1_role: 'l1_supervisor',
        escalation_l1_phone: '+919876543211',
        escalation_l2_name: 'Manager Name',
        escalation_l2_role: 'l2_manager',
        escalation_l2_phone: '+919876543212',
      },
    ],
    oneOf: [
      { type: 'string', description: 'CSV format string' },
      { type: 'array', description: 'Array of contact objects' },
    ],
  })
  @IsNotEmpty()
  data:
    | string
    | Array<{
        ac_number: string;
        booth_number: number;
        role: string;
        contact_name: string;
        phone_e164: string;
        priority?: number;
        language?: string;
        escalation_l1_name?: string;
        escalation_l1_role?: string;
        escalation_l1_phone?: string;
        escalation_l2_name?: string;
        escalation_l2_role?: string;
        escalation_l2_phone?: string;
      }>;
}
