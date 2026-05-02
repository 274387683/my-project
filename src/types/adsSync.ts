export interface AdsSyncKeyword {
  keyword: string;
  searchVolume: string;
  competition?: string;
  cpc?: string;
  source?: string;
  syncedAt?: string;
}

export interface AdsSyncBatch {
  count: number;
  source: string;
  receivedAt: string;
  keywords: AdsSyncKeyword[];
}

export interface AdsSyncLatestResponse {
  batch: AdsSyncBatch | null;
}
