import { IsString, IsOptional, IsUUID, IsEnum, IsObject, IsNumber, IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { RuleTriggerType, RuleFrequency, SchedulingMode } from '../../../entities/sms-rule.entity';

export class CreateSmsRuleDto {
  @ApiProperty({ example: 'Payment Reminder Rule' })
  @IsString()
  name: string;

  @ApiProperty({ required: false, example: 'Send payment reminder 3 days before due date' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 'template-uuid' })
  @IsUUID()
  template_id: string;

  @ApiProperty({ enum: RuleTriggerType, default: RuleTriggerType.TIME_BASED })
  @IsEnum(RuleTriggerType)
  trigger_type: RuleTriggerType;

  @ApiProperty({
    example: { frequency: 'daily', time: '10:00', start_date: '2025-11-15', days: [1, 2, 3, 4, 5] },
    description: 'Trigger configuration - format depends on trigger_type. For time_based: include start_date (for once: exact date, for recurring: series start date)',
  })
  @IsObject()
  trigger_config: Record<string, any>;

  @ApiProperty({
    required: false,
    example: { contact_group_id: 'group-uuid', tag: 'vip', custom_field: { payment_status: 'pending' } },
    description: 'Filter conditions for selecting contacts',
  })
  @IsOptional()
  @IsObject()
  conditions?: Record<string, any>;

  @ApiProperty({ enum: RuleFrequency, default: RuleFrequency.ONCE })
  @IsEnum(RuleFrequency)
  frequency: RuleFrequency;

  @ApiProperty({ required: false, example: 1440, description: 'Cooldown period in minutes (default: 24 hours)' })
  @IsOptional()
  @IsNumber()
  cooldown_minutes?: number;

  @ApiProperty({ required: false, example: 1000, description: 'Maximum SMS to send per day' })
  @IsOptional()
  @IsNumber()
  daily_limit?: number;

  @ApiProperty({ required: false, example: 100, description: 'Maximum SMS to send per hour' })
  @IsOptional()
  @IsNumber()
  hourly_limit?: number;

  @ApiProperty({ required: false, example: true, description: 'Auto-pause rule on high failure rate' })
  @IsOptional()
  @IsBoolean()
  auto_pause_on_failure?: boolean;

  @ApiProperty({ required: false, example: 50, description: 'Failure rate threshold for auto-pause (%)' })
  @IsOptional()
  @IsNumber()
  failure_threshold_percent?: number;

  @ApiProperty({ required: false, example: false, description: 'Enable booth-based targeting' })
  @IsOptional()
  @IsBoolean()
  booth_targeting_enabled?: boolean;

  @ApiProperty({
    required: false,
    enum: SchedulingMode,
    description: 'Scheduling mode for booth-based rules: ac_election_start_time or ac_election_end_time'
  })
  @IsOptional()
  @IsEnum(SchedulingMode)
  scheduling_mode?: SchedulingMode;
}
