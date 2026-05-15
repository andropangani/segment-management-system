
export interface IClientData {
  // 1. Mandatory for Identification
  id: string;

  // 2. Common Evaluation Fields (Standardized)
  age?: number;
  country?: string;
  status?: string;
  totalSpent?: number;
  lastLogin?: string; // ISO Date string for comparison

  // 3. Extensibility (The "Catch-all")
  // This allows you to add any new field during the 50k import 
  // without breaking the TypeScript compiler.
  [key: string]: string | number | boolean | string[] | undefined;
}

export type IUpdateClientPayload = Partial<IClientData> & { id: string };