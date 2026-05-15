import { IsString, IsEnum, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { SegmentBehavior, RuleField, RuleOperator, SegmentType } from '@prisma/client';

export class CreateSegmentRuleDto {
  @IsEnum(RuleField)
  field: RuleField;

  @IsEnum(RuleOperator)
  operator: RuleOperator;

  @IsString()
  value: string;
}

export class CreateSegmentDto {
  @IsString()
  name: string;

  @IsEnum(SegmentType)
  type: SegmentType;

  @IsEnum(SegmentBehavior)
  behavior: SegmentBehavior;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateSegmentRuleDto)
  rules: CreateSegmentRuleDto[];
}
