// libs/shared/src/schemas/segment-rule.schema.ts
import { z } from 'zod';

export const SegmentRuleSchema = z.object({
  field: z.string(),
  operator: z.enum(['equals', 'gt', 'lt', 'contains', 'in']),
  value: z.any(),
});
