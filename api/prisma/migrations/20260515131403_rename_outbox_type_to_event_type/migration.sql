-- Create the new enum type
CREATE TYPE "OUTBOX_EVENT_TYPE" AS ENUM ('TRANSACTION_RECEIVED', 'SEGMENT_UPDATED', 'CLIENT_UPDATED', 'MEMBERSHIP_CHANGED');

-- Alter the column type with a USING clause to cast existing strings safely
ALTER TABLE "Outbox" 
  ALTER COLUMN "type" TYPE "OUTBOX_EVENT_TYPE" 
  USING ("type"::text::"OUTBOX_EVENT_TYPE");

-- Drop the old enum type (Replace "ClientEventType" with "OutBoxType" if that was your previous name in the DB)
DROP TYPE "OutBoxType";