import { IsString, IsOptional, IsUUID, IsEnum, IsArray, IsDateString, IsObject, ValidateNested, ValidateIf } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { CampaignType } from '../../../entities/sms-campaign.entity';

class CampaignTargetsDto {
  @ApiProperty({ example: ['contact-uuid-1', 'contact-uuid-2'], default: [] })
  @IsArray()
  @IsUUID('4', { each: true })
  contact_ids: string[];

  @ApiProperty({ example: ['group-uuid-1'], default: [] })
  @IsArray()
  @IsUUID('4', { each: true })
  group_ids: string[];
}

export class CreateSmsCampaignDto {
  @ApiProperty({ example: 'Payment Reminder Campaign' })
  @IsString()
  name: string;

  @ApiProperty({ required: false, example: 'Monthly payment reminder campaign' })
  @ValidateIf((o) => o.description && o.description.length > 0)
  @IsString()
  description?: string;

  @ApiProperty({ example: 'template-uuid' })
  @IsUUID()
  template_id: string;

  @ApiProperty({ enum: CampaignType, default: CampaignType.MANUAL })
  @IsOptional()
  @IsEnum(CampaignType)
  type?: CampaignType;

  @ApiProperty({
    example: { contact_ids: ['contact-uuid-1', 'contact-uuid-2'], group_ids: ['group-uuid-1'] },
  })
  @ValidateNested()
  @Type(() => CampaignTargetsDto)
  targets: CampaignTargetsDto;

  @ApiProperty({ required: false, example: '2025-11-01T10:00:00Z' })
  @ValidateIf((o) => o.scheduled_at && o.scheduled_at.length > 0)
  @IsDateString()
  scheduled_at?: string;

  @ApiProperty({ required: false, example: 'rule-uuid' })
  @ValidateIf((o) => o.rule_id && o.rule_id.length > 0)
  @IsUUID()
  rule_id?: string;
}
