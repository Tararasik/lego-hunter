export type OlxAd = {
  id: string | number;
  title: string;
  description: string;
  url: string;
  created_time?: string | null;
  last_refresh_time?: string | null;
  params?: Array<{
    key: string;
    value?: {
      key?: string;
      value?: number | null;
    } | null;
  }> | null;
};
