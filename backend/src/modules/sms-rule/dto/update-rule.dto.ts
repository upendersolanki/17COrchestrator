import { PartialType } from '@nestjs/swagger';
import { CreateSmsRuleDto } from './create-rule.dto';

export class UpdateSmsRuleDto extends PartialType(CreateSmsRuleDto) {}
