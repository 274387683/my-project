export interface SeedExpansionProductConfig {
  seeds: string[];
  intent: string[];
  standards: string[];
  applications: string[];
  specs: string[];
  exclusions: string[];
}

export interface SeedExpansionState {
  products: Record<string, SeedExpansionProductConfig>;
}
