import type { Message } from './sessions.ts';

/** Finds the request whose code asked for another one. */
export function createInitiators(byRaw: Map<string, string>) {
  const documents = new Map<string, string>();
  return {
    document: (frame: string, id: string) => void documents.set(frame, id),
    of({ initiator, frameId, documentURL }: Message): string | null {
      const page = documents.get(frameId) ?? byRaw.get(documentURL) ?? null;
      // A page's own inline script often starts the chain, so the first frame from another file says more.
      for (let stack = initiator?.stack, depth = 0; stack && depth < 10; stack = stack.parent, depth++) {
        for (const { url } of stack.callFrames ?? []) {
          const id = byRaw.get(url);
          if (id && id !== page) return id;
        }
      }
      return byRaw.get(initiator?.url) ?? page;
    },
  };
}
