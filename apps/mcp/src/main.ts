#!/usr/bin/env node
import { createClient } from '@himay/client';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createServer } from './server.ts';

// Standard output carries the protocol, so everything for a person goes to standard error.
const handle = serveStdio(() => createServer(createClient()), {
  onerror: (error) => console.error(error.message),
});
process.once('SIGINT', () => handle.close());
