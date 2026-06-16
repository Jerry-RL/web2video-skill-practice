export type L1GateId =
  | "SCRIPT-STRUCT"
  | "OUTLINE-STRUCT"
  | "CHAPTER-FILES"
  | "CHAPTER-NO-REGISTRY"
  | "NARRATIONS-SYNC"
  | "TSC"
  | "REGISTRY-MATCH"
  | "VITE-BUILD";

export interface L1Result {
  pass: boolean;
  gate: L1GateId;
  message?: string;
  evidence?: Record<string, unknown>;
}

export interface ContentPlanL1Report {
  pass: boolean;
  results: L1Result[];
}
