import { DeltaType } from "../index";

export interface ClientUpdatePayload {
  clientId: string;
  previousData: Record<string, any>;
  newData: Record<string, any>;
  updatedAt: string;
}

export interface DeltaEvent {
  clientId: string;
  segmentId: string;
  type: DeltaType;
  timestamp: number;
}



export interface ClientEvaluationPayload {
  clientId: string;
  targetSegmentId?: string;
}