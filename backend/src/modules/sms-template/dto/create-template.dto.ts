import { IsString, IsEnum, IsOptional, IsArray, IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TemplateCategory } from '../../../entities/sms-template.entity';

export class CreateTemplateDto {
  @ApiProperty({ example: 'Payment Reminder' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'Hi {name}, your payment of Rs.{amount} is due on {due_date}.' })
  @IsString()
  content: string;

  @ApiProperty({ required: false, example: 'Template for payment reminders' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: TemplateCategory, default: TemplateCategory.CUSTOM })
  @IsOptional()
  @IsEnum(TemplateCategory)
  category?: TemplateCategory;

  @ApiProperty({ required: false, example: 'TXTIND' })
  @IsOptional()
  @IsString()
  sender_id?: string;

  @ApiProperty({ required: false, example: '1107168885033816632' })
  @IsOptional()
  @IsString()
  dlt_template_id?: string;

  @ApiProperty({ required: false, example: 'q', description: 'Route: q=promotional, dlt=transactional' })
  @IsOptional()
  @IsString()
  route?: string;
}
