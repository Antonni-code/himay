export const size = (bytes: number): string =>
  bytes < 1000
    ? `${Math.round(bytes)} B`
    : bytes < 1e6
      ? `${Math.round(bytes / 1000)} KB`
      : `${(bytes / 1e6).toFixed(1)} MB`;

export const time = (ms: number): string =>
  ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;

const KINDS: Record<string, string> = {
  Document: 'Page',
  Stylesheet: 'Stylesheet',
  Script: 'Script',
  Image: 'Picture',
  Font: 'Font',
  Media: 'Video or sound',
  Fetch: 'Data request',
  XHR: 'Data request',
  Ping: 'Beacon',
  EventSource: 'Live stream',
  WebSocket: 'Open line',
  Preflight: 'Permission check',
};

export const kind = (type: string): string => KINDS[type] ?? 'Other file';
