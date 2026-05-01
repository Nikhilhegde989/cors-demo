const express = require('express');
const cors = require('cors');

const app = express();
let clients = [];

function broadcast(data) {
  const msg = `data: ${JSON.stringify(data)}\n\n`;
  // Write to each client; silently drop any whose connection has broken
  clients = clients.filter(client => {
    try {
      client.write(msg);
      return true;
    } catch {
      return false;
    }
  });
}

// SSE log stream — always open to all origins
app.get('/api/logs', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
  });
  res.flushHeaders();
  clients.push(res);

  const hb = setInterval(() => {
    try { res.write(': hb\n\n'); } catch { /* client already gone */ }
  }, 20000);

  req.on('close', () => {
    clearInterval(hb);
    clients = clients.filter(c => c !== res);
  });
});

// Log incoming requests; use res.on('finish') for the response log
// /spoof handles its own broadcasting with a simulated origin so it's excluded here
// OPTIONS (preflight) requests are handled and logged by the app.options() handler below
app.use('/api', (req, res, next) => {
  if (req.path === '/logs' || req.path === '/spoof' || req.method === 'OPTIONS') return next();

  broadcast({ type: 'in', method: req.method, path: req.path, origin: req.headers.origin || '(no origin)' });

  res.on('finish', () => {
    broadcast({ type: 'out', path: req.path, status: res.statusCode, acao: res.getHeader('access-control-allow-origin') || null });
  });

  next();
});

// Only allows :5173 — blocked when called from :5174
app.get('/api/strict', cors({ origin: 'http://localhost:5173' }), (req, res) => {
  broadcast({ type: 'process', path: req.path });
  res.json({ message: 'secret data', time: new Date().toISOString() });
});

// Wildcard — accessible from any origin
app.get('/api/open', cors({ origin: '*' }), (req, res) => {
  broadcast({ type: 'process', path: req.path });
  res.json({ message: 'public data', time: new Date().toISOString() });
});

// Simulates a request arriving with a spoofed Origin header (as curl would do).
// Broadcasts under that spoofed origin so the FE terminal shows what the server sees.
// Always responds with CORS open so the FE button can read the result.
app.get('/api/spoof', cors({ origin: '*' }), (req, res) => {
  const spoofedAs = req.query.as || 'https://www.google.com';
  broadcast({ type: 'in',      method: 'GET', path: '/api/strict', origin: spoofedAs });
  broadcast({ type: 'process', path: '/api/strict' });
  // The strict endpoint only allows :5173 — google.com won't get an ACAO header
  broadcast({ type: 'out',     path: '/api/strict', status: 200, acao: null, source: 'curl' });
  res.json({ message: 'secret data', time: new Date().toISOString() });
});

// Preflight for /api/data-open — allows ALL origins, so preflight succeeds
// and the actual POST fires. Contrast to /api/data where :5174 is denied.
app.options('/api/data-open', (req, res) => {
  const origin = req.headers.origin || '(no origin)';
  broadcast({ type: 'in',      method: 'OPTIONS', path: '/api/data-open', origin, preflight: true });
  broadcast({ type: 'process', path: '/api/data-open', preflight: true, preflightAllowed: true });

  res.set({
    'Access-Control-Allow-Origin':  '*',
    'Access-Control-Allow-Methods': 'GET, POST',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  broadcast({ type: 'out', path: '/api/data-open', status: 204, acao: '*', preflight: true });
  res.status(204).end();
});

app.post('/api/data-open', cors({ origin: '*' }), (req, res) => {
  broadcast({ type: 'process', path: '/api/data-open' });
  res.json({ message: 'data received', time: new Date().toISOString() });
});

// Preflight (OPTIONS) for /api/data — only :5173 is in the allowlist.
// This causes preflight to fail for requests from :5174, demonstrating that
// a non-simple request (POST+JSON or GET+Authorization) never reaches the server.
app.options('/api/data', (req, res) => {
  const origin = req.headers.origin || '(no origin)';
  broadcast({ type: 'in',      method: 'OPTIONS', path: '/api/data', origin, preflight: true });
  broadcast({ type: 'process', path: '/api/data', preflight: true });

  const allowed = 'http://localhost:5173';
  const acao    = origin === allowed ? allowed : null;
  if (acao) {
    res.set({
      'Access-Control-Allow-Origin':  acao,
      'Access-Control-Allow-Methods': 'GET, POST',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
  }
  broadcast({ type: 'out', path: '/api/data', status: 204, acao, preflight: true });
  res.status(204).end();
});

// Simple GET — open to all origins, no preflight needed
app.get('/api/data', cors({ origin: '*' }), (req, res) => {
  broadcast({ type: 'process', path: '/api/data' });
  res.json({ message: 'data fetched', time: new Date().toISOString() });
});


app.listen(3000, () => {
  console.log('API  → http://localhost:3000');
  console.log('/api/strict → CORS: http://localhost:5173 only');
  console.log('/api/open   → CORS: * (all origins)');
  console.log('/api/spoof  → simulates spoofed Origin via query ?as=<origin>');
});
