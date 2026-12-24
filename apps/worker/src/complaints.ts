import { maskText } from './mask.ts';

/** The first 50 errors a page reports, one masked line each. */
export function createComplaints() {
  const list: string[] = [];
  return {
    list,
    add(text: unknown) {
      if (text && list.length < 50) list.push(maskText(String(text).split('\n')[0] ?? '', 300));
    },
  };
}
