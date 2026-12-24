import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const keyFile = (): string =>
  join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'himay', 'keys.json');

/** A scan belongs to whoever holds the key it was started with. One key per server, so an id still opens tomorrow. */
export async function keyFor(server: string, file = keyFile()): Promise<string> {
  const known: Record<string, unknown> = await readFile(file, 'utf8').then(JSON.parse, () => ({}));
  const old = known[server];
  if (typeof old === 'string' && /^[\w-]{22}$/.test(old)) return old;
  const key = randomBytes(16).toString('base64url');
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  await writeFile(file, `${JSON.stringify({ ...known, [server]: key }, null, 2)}\n`, { mode: 0o600 });
  return key;
}
