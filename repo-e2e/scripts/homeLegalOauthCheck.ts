import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

interface FixtureProfile {
  id: number;
  login: string;
}

let nextProfileId = 240;
const authorizations = new Map<string, { redirect: string; profile: FixtureProfile }>();
const profiles = new Map<string, FixtureProfile>();
const server = createServer(async (req, res) => {
  const url = new URL(req.url!, 'http://127.0.0.1');
  if (req.method === 'GET' && url.pathname === '/authorize') {
    const redirect = url.searchParams.get('redirect_uri');
    const state = url.searchParams.get('state');
    if (
      !redirect ||
      !state ||
      !/^http:\/\/127\.0\.0\.1:\d+\/api\/auth\/passport\/callback$/.test(redirect) ||
      !/^[\w.-]+$/.test(state) ||
      url.searchParams.get('client_id') !== 'managed-test-client'
    ) {
      res.writeHead(400).end();
      return;
    }
    const id = ++nextProfileId;
    const profile = { id, login: `e2e-fixture-home-legal-oauth-${id}` };
    const code = randomUUID();
    authorizations.set(code, { redirect, profile });
    // Pause at the provider so the spec can inspect the start response before the real callback.
    res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' }).end(`
      <form action="${redirect}" method="get">
        <input type="hidden" name="state" value="${state}">
        <input type="hidden" name="code" value="${code}">
        <button type="submit" data-fixture-account="${profile.login}">Return to Cabloy</button>
      </form>`);
    return;
  }
  if (req.method === 'POST' && url.pathname === '/token') {
    let body = '';
    req.setEncoding('utf8');
    try {
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 8192) {
          res.writeHead(413).end();
          return;
        }
      }
    } catch {
      return;
    }
    const params = new URLSearchParams(body);
    const code = params.get('code') ?? '';
    const authorization = authorizations.get(code);
    if (!authorization || params.get('redirect_uri') !== authorization.redirect) {
      res.writeHead(400).end();
      return;
    }
    authorizations.delete(code);
    const accessToken = randomUUID();
    profiles.set(accessToken, authorization.profile);
    res
      .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      .end(JSON.stringify({ access_token: accessToken, token_type: 'bearer' }));
    return;
  }
  if (req.method === 'GET' && url.pathname === '/profile') {
    const token = /^Bearer (.+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const profile = token ? profiles.get(token) : undefined;
    if (!profile) {
      res.writeHead(401).end();
      return;
    }
    profiles.delete(token!);
    res
      .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      .end(JSON.stringify(profile));
    return;
  }
  res.writeHead(404).end();
});

server.listen(0, '127.0.0.1');
await once(server, 'listening');
try {
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Loopback listener unavailable');
  const child = spawn(
    'npm',
    ['run', 'test:e2e', '--', 'home-legal-oauth-check', ...process.argv.slice(2)],
    {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      env: {
        ...process.env,
        CABLOY_HOME_LEGAL_E2E: '1',
        CABLOY_LOCAL_OAUTH_CHECK_PORT: String(address.port),
      },
      stdio: 'inherit',
    },
  );
  const [code] = await once(child, 'close');
  process.exitCode = code ?? 1;
} finally {
  server.closeAllConnections();
  server.close();
}
