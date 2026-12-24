// biome-ignore lint/suspicious/noExplicitAny: Chromium's own messages; the recorder reads them defensively.
export type Message = Record<string, any>;
export type Send = (method: string, params?: object) => Promise<Message>;
export type Session = { send: Send; on: (method: string, hear: (params: Message) => void) => unknown };
export type OnMessage = (method: string, params: Message, send: Send) => void;

const EVENTS = [
  'Network.requestWillBeSent',
  'Network.responseReceived',
  'Network.dataReceived',
  'Network.loadingFinished',
  'Network.loadingFailed',
  'Network.requestServedFromCache',
  'Network.webSocketCreated',
  'Network.webSocketClosed',
  'Page.lifecycleEvent',
  'Page.frameNavigated',
  'Runtime.consoleAPICalled',
  'Runtime.exceptionThrown',
  'Log.entryAdded',
] as const;

const NETWORK = { maxTotalBufferSize: 60_000_000, maxResourceBufferSize: 5_000_000, maxPostDataSize: 65_536 };

/** Some Chromium versions forget that pauses are skipped when a page moves to a new process. */
const goOn = (send: Send) => {
  for (const method of ['Debugger.setSkipAllPauses', 'Debugger.resume'])
    void send(method, { skip: true }).catch(() => {});
};

/**
 * Listens to the page and to every frame and worker under it. Playwright shows one session at a time, so children
 * are reached through their parent. Each child waits until we listen, so its first request is not missed.
 */
export async function listenEverywhere(root: Session, on: OnMessage): Promise<Send> {
  const sendRoot = root.send.bind(root);

  const open = async (send: Send, isPage: boolean) => {
    const quiet = (method: string, params?: object) => send(method, params).catch(() => ({}));
    await Promise.all([
      quiet('Network.enable', NETWORK),
      quiet('Runtime.enable'),
      quiet('Log.enable'),
      // Only with this does Chromium say which script made a picture, and tracking pixels are pictures.
      // Pauses are skipped, or a page could stop its own scan with a `debugger` line.
      quiet('Debugger.enable'),
      quiet('Debugger.setSkipAllPauses', { skip: true }),
      quiet('Debugger.setAsyncCallStackDepth', { maxDepth: 4 }),
      quiet('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: false }),
      ...(isPage ? [quiet('Page.enable'), quiet('Page.setLifecycleEventsEnabled', { enabled: true })] : []),
    ]);
    await quiet('Runtime.runIfWaitingForDebugger');
  };

  const adopt = (parent: Send) => {
    const children = new Map<string, { hear: (message: Message) => void; end: () => void }>();
    return (method: string, params: Message): boolean => {
      if (method === 'Target.attachedToTarget') {
        const { sessionId } = params;
        const child = createChild(parent, sessionId, on, adopt);
        children.set(sessionId, child);
        void open(child.send, params.targetInfo.type === 'iframe');
      } else if (method === 'Target.receivedMessageFromTarget') {
        children.get(params.sessionId)?.hear(JSON.parse(params.message));
      } else if (method === 'Target.detachedFromTarget') {
        children.get(params.sessionId)?.end();
        children.delete(params.sessionId);
      } else return false;
      return true;
    };
  };

  const family = adopt(sendRoot);
  for (const method of [
    'Target.attachedToTarget',
    'Target.receivedMessageFromTarget',
    'Target.detachedFromTarget',
  ] as const) {
    root.on(method, (params) => void family(method, params));
  }
  root.on('Debugger.paused', () => goOn(sendRoot));
  for (const method of EVENTS) root.on(method, (params) => on(method, params, sendRoot));
  await open(sendRoot, true);
  return sendRoot;
}

type Adopt = (parent: Send) => (method: string, params: Message) => boolean;

function createChild(parent: Send, sessionId: string, on: OnMessage, adopt: Adopt) {
  const waiting = new Map<number, { done: (value: Message) => void; fail: (error: Error) => void }>();
  let last = 0;
  const send: Send = (method, params = {}) =>
    new Promise((done, fail) => {
      const id = ++last;
      waiting.set(id, { done, fail });
      parent('Target.sendMessageToTarget', {
        sessionId,
        message: JSON.stringify({ id, method, params }),
      }).catch(fail);
    });
  const family = adopt(send);
  return {
    send,
    hear: (message: Message) => {
      if (message.id !== undefined) {
        const reply = waiting.get(message.id);
        waiting.delete(message.id);
        if (message.error) reply?.fail(new Error(message.error.message));
        else reply?.done(message.result);
      } else if (message.method === 'Debugger.paused') goOn(send);
      else if (!family(message.method, message.params)) on(message.method, message.params, send);
    },
    end: () => {
      for (const { fail } of waiting.values()) fail(new Error('gone'));
      waiting.clear();
    },
  };
}
