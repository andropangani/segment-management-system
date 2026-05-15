// libs/shared/src/constants/enums.ts

export enum OutboxStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  FAILED = 'FAILED',
}

export enum QueueNames {
  EVALUATION = 'evaluation-queue',
  GATEWAY_NOTIFY = 'gateway-notify-queue',
}

export enum DeltaType {
  ADDED = 'ADDED',
  REMOVED = 'REMOVED',
  NO_CHANGE = 'NO_CHANGE',
}