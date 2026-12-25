import type { Sent } from '@himay/schema';
import { findKeys, replaceKeys } from './secrets.ts';

type Kind = Sent['kind'];

/** Not "swiper@11.0.5" or "logo@2x.png", which look the same to a careless eye and are everywhere. */
const EMAIL =
  /[\w.+-]{1,64}(?:@|%40)(?:[\w-]{1,63}\.){1,4}(?!(?:m?js|css|map|png|jpe?g|webp|avif|gif|svg|json|html?)\b)[a-z]{2,24}(?![\w-])/i;
const EMAILS = new RegExp(EMAIL, 'gi');
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const HASH = /^(?:[0-9a-f]{32}|[0-9a-f]{40}|[0-9a-f]{64})$/i;
const ASSET =
  /\.(?:m?js|css|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp4|webm|json|html?|php|aspx?|wasm)$/i;

const decode = (text: string): string => {
  try {
    return decodeURIComponent(text.replace(/(?<=\S)\+/g, ' '));
  } catch {
    return text;
  }
};

/** Long and mixed enough that it is more likely an identifier than something a person wrote. */
const opaque = (text: string, least: number): boolean =>
  text.length >= least && /^[\w.~+/=:-]+$/.test(text) && /\d/.test(text) && /[a-z]/i.test(text);

export function kindOf(raw: string): Kind {
  if (raw === '') return 'empty';
  const text = decode(decode(raw));
  if (EMAIL.test(text)) return 'email';
  if (findKeys(text).length) return 'token';
  if (/^-?\d+(?:\.\d+)?$/.test(text)) return 'number';
  if (UUID.test(text)) return 'id';
  if (HASH.test(text)) return 'hash';
  if (/^(?:https?:)?\/\/\S+$/i.test(text)) return 'url';
  if (/^\s*[[{]/.test(text)) return 'json';
  if (/^(?:\+|00)[\d\s().-]{7,18}$/.test(text) || /^\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}$/.test(text))
    return 'phone';
  if (opaque(text, 16)) return 'token';
  return /^[\p{L}\d_.-]{1,40}$/u.test(text) ? 'word' : 'text';
}

/** One line, and nothing a person cannot see: hidden characters could carry words for an AI that reads the report. */
const visible = (text: string): string =>
  text.replace(/[\p{Cc}\p{Z}]+/gu, ' ').replace(/[\p{Cf}\p{DI}]/gu, '');

/** For names, console lines and headers: readable, minus anything that looks like a value about someone. */
export function maskText(text: string, max: number): string {
  // A key cut in half would no longer look like one, so a cut text loses its last word.
  const whole = text.length > max * 4 ? text.slice(0, max * 4).replace(/\S*$/, '') : text;
  const addressed = visible(whole).replace(/\b(?:https?|wss?):\/\/[^\s"'`<>)\]]+/gi, (url) => maskUrl(url));
  const masked = replaceKeys(addressed)
    .replace(EMAILS, '{email}')
    .replace(/\+?\d[\d\s().-]{7,18}\d/g, '{number}')
    .replace(/[\w~+/=-]{20,}/g, (word) => (opaque(word, 20) && !word.includes('/') ? '{token}' : word));
  return masked.length > max ? `${masked.slice(0, max - 1)}…` : masked;
}

function maskSegment(raw: string): string {
  const text = decode(raw);
  if (EMAIL.test(text)) return '{email}';
  if (findKeys(text).length) return '{token}';
  if (UUID.test(text)) return '{id}';
  if (ASSET.test(text)) return raw;
  if (HASH.test(text)) return '{hash}';
  return opaque(text, 24) ? '{token}' : raw;
}

/** A field has a name of one word. A sentence in its place is a value, or a page that talks to whoever reads this. */
const maskName = (raw: string): string => {
  const name = decode(raw);
  return kindOf(name) === 'word' || !/[@\d\s]/.test(name) ? maskText(name, 80) : `{${kindOf(name)}}`;
};

const pairs = (query: string): [string, string][] =>
  query
    .split('&')
    .filter(Boolean)
    .map((part) => {
      const at = part.indexOf('=');
      return at < 0 ? [part, ''] : [part.slice(0, at), part.slice(at + 1)];
    });

/** Keeps the shape of an address and drops what was in it: names stay, values become their kind. */
export function maskUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return '{address}';
  }
  if (!/^(?:https?|wss?):$/.test(url.protocol)) return `${url.protocol}…`;
  const path = url.pathname.split('/').map(maskSegment).join('/');
  const all = pairs(url.search.slice(1));
  const query = all.slice(0, 40).map(([name, value]) => `${maskName(name)}={${kindOf(value)}}`);
  if (all.length > 40) query.push('…');
  const masked = `${url.protocol}//${url.host}${path}${query.length ? `?${query.join('&')}` : ''}`;
  return masked.length > 2000 ? `${masked.slice(0, 1999)}…` : masked;
}

const describe = (place: Sent['place'], name: string, value: string): Sent => ({
  name: maskName(name),
  place,
  kind: kindOf(value),
  length: decode(value).length,
});

/** What an address and a body carried, by name and kind. */
export function describeSent(raw: string, body: string | undefined): Sent[] {
  const sent: Sent[] = [];
  const url = URL.parse(raw);
  for (const segment of url?.pathname.split('/') ?? []) {
    const kind = /^\{(\w+)\}$/.exec(maskSegment(segment))?.[1];
    if (kind) sent.push({ name: 'path', place: 'path', kind: kind as Kind, length: decode(segment).length });
  }
  for (const [name, value] of pairs(url?.search.slice(1) ?? '')) sent.push(describe('query', name, value));
  if (body) sent.push(...describeBody(body));
  return sent.slice(0, 200);
}

function describeBody(body: string): Sent[] {
  try {
    const flat: Sent[] = [];
    const walk = (value: unknown, name: string, depth: number) => {
      if (flat.length >= 200 || depth > 5) return;
      if (value !== null && typeof value === 'object') {
        for (const [key, item] of Object.entries(value))
          walk(item, Array.isArray(value) ? name : key, depth + 1);
      } else flat.push(describe('body', name, String(value ?? '')));
    };
    walk(JSON.parse(body), 'body', 0);
    return flat;
  } catch {
    const form = /^[\w.%[\]~-]+=[^\s]*$/.test(body.slice(0, 2000));
    return form
      ? pairs(body)
          .slice(0, 200)
          .map(([name, value]) => describe('body', name, value))
      : [describe('body', 'body', body)];
  }
}
