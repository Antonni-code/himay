/** Three numbers and nothing else: no address, no site, no name and no list anyone could look into. */
export type Total = { since: string; people: number; scans: number };

export const none = (now: number): Total => ({
  since: new Date(now).toISOString().slice(0, 10),
  people: 0,
  scans: 0,
});

/**
 * Whether somebody new just got their first turn. A browser that has been here still holds the key to its reports, so
 * it is not new. Only browsers send `sec-fetch-site`: agents and the command line are no people, but their scans count.
 */
export const isNew = (headers: Headers, reader: string | null): boolean =>
  !reader && headers.get('sec-fetch-site') === 'same-origin';
