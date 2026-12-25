type Tool = { name: string; how: string; line: (address: string) => string; act: string };

const file = (inside: object) => JSON.stringify(inside, null, 2);

/** One short thing to paste for each. The words before it say where it goes. */
export const TOOLS: Tool[] = [
  {
    name: 'Claude Code',
    how: 'Paste this into your terminal.',
    line: (address) => `claude mcp add --transport http himay ${address}`,
    act: 'Copy the line',
  },
  {
    name: 'Claude app',
    how: 'Open Settings, then Connectors. Press “Add custom connector”, name it Himay and paste this address. There is nothing to sign in to.',
    line: (address) => address,
    act: 'Copy the address',
  },
  {
    name: 'Cursor',
    how: 'Put this into the file .cursor/mcp.json in your project.',
    line: (url) => file({ mcpServers: { himay: { url } } }),
    act: 'Copy for the file',
  },
  {
    name: 'VS Code',
    how: 'Put this into the file .vscode/mcp.json in your project.',
    line: (url) => file({ servers: { himay: { type: 'http', url } } }),
    act: 'Copy for the file',
  },
  {
    name: 'Codex',
    how: 'Paste this into your terminal.',
    line: (address) => `codex mcp add himay --url ${address}`,
    act: 'Copy the line',
  },
  {
    name: 'Other',
    how: 'Look for “MCP” or “connectors” in its settings and paste this address. It is a remote server over HTTP, without a sign-in.',
    line: (address) => address,
    act: 'Copy the address',
  },
];

export const HABIT =
  'Before you tell me that a site is finished or safe, call check_before_launch from Himay with its public address. If it answers "stop", fix what it says, publish again and ask again.';

export const ANSWERS: [answer: string, meaning: string][] = [
  ['Stop', 'Something would hurt you or your visitors, such as a secret key anyone can read.'],
  ['Look', 'Nothing has to stop you, but a few things are worth a minute first.'],
  ['Go', 'Nothing was seen that has to wait. It is one look at one page, and no guarantee.'],
];
