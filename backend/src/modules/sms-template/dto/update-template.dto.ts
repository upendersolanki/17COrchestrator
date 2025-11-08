import { IsString, IsEnum, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TemplateCategory, TemplateStatus } from '../../../entities/sms-template.entity';

export class UpdateTemplateDto {
  @ApiProperty({ required: false, example: 'Payment Reminder' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false, example: 'Hi {name}, your payment of Rs.{amount} is due on {due_date}.' })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiProperty({ required: false, example: 'Template for payment reminders' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false, enum: TemplateCategory })
  @IsOptional()
  @IsEnum(TemplateCategory)
  category?: TemplateCategory;

  @ApiProperty({ required: false, enum: TemplateStatus })
  @IsOptional()
  @IsEnum(TemplateStatus)
  status?: TemplateStatus;

  @ApiProperty({ required: false, example: 'TXTIND' })
  @IsOptional()
  @IsString()
  sender_id?: string;

  @ApiProperty({ required: false, example: '1107168885033816632' })
  @IsOptional()
  @IsString()
  dlt_template_id?: string;

  @ApiProperty({ required: false, example: 'q' })
  @IsOptional()
  @IsString()
  route?: string;
}
