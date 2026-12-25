/** Two units for sizes and one for time, so nobody has to know what a B or an ms is. */
export const size = (bytes: number): string =>
  bytes < 1000
    ? `${bytes > 0 ? Math.max(0.1, bytes / 1000).toFixed(1) : 0} KB`
    : bytes < 1e6
      ? `${Math.round(bytes / 1000)} KB`
      : `${(bytes / 1e6).toFixed(1)} MB`;

export const time = (ms: number): string => `${(ms / 1000).toFixed(ms < 1000 ? 2 : 1)} s`;

const KINDS: Record<string, string> = {
  Document: 'Page',
  Stylesheet: 'Design file',
  Script: 'Code',
  Image: 'Picture',
  Font: 'Font',
  Media: 'Video or sound',
  Fetch: 'Data',
  XHR: 'Data',
  Ping: 'Signal',
  EventSource: 'Live stream',
  WebSocket: 'Open line',
  Preflight: 'Permission check',
};

export const kind = (type: string): string => KINDS[type] ?? 'Other file';

/** The last part of an address, which is what people call the file. */
export const nameOf = (url: string): string => {
  const [path = '', query] = url.replace(/^\w+:\/\//, '').split('?');
  const parts = path.split('/').filter(Boolean);
  // A masked part says nothing on its own, so the part before it comes along: "users/{email}".
  const last = parts.findLastIndex((part) => !/^\{\w+\}$/.test(part));
  return last > 0 ? parts.slice(last).join('/') : query ? `${path}?…` : path;
};

export const count = (many: number, one: string, more = `${one}s`): string =>
  `${many.toLocaleString('en')} ${many === 1 ? one : more}`;
