-- 1. Rename the existing Enum type to the new name
ALTER TYPE "DeltaType" RENAME TO "OutboxType";

-- 2. Add the new value 'PROFILE_UPDATED' to the renamed Enum
ALTER TYPE "OutboxType" ADD VALUE 'PROFILE_UPDATED';

-- 3. Since the column name 'type' isn't changing (just the Enum it points to),
-- PostgreSQL already knows 'type' now points to 'OutboxType'.
-- No ALTER TABLE RENAME is needed for the column itself, 
-- but we ensure the column is linked to the renamed type.