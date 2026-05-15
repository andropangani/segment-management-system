import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import { RuleField, RuleOperator } from '@prisma/client';

export class SegmentRuleDto {
  @IsEnum(RuleField, { message: 'field must be a valid RuleField' })
  field: RuleField;

  @IsEnum(RuleOperator, { message: 'operator must be a valid RuleOperator' })
  operator: RuleOperator;

  @IsString()
  @IsNotEmpty()
  value: string;
}

export class UpdateRulesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SegmentRuleDto)
  rules: SegmentRuleDto[];
}
