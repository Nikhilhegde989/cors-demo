# CORS Live Visualizer

An interactive demo that lets you watch the browser enforce CORS (Cross-Origin Resource Sharing) policy in real time. Click buttons (or press keyboard shortcuts) to fire requests and see animated packets, live header inspection, and a streaming server log — all updating simultaneously.

## What it demonstrates

| Scenario | Key | Description |
|----------|-----|-------------|
| A | `A` | Origin blocked — request from `:5174`, server only allows `:5173` |
| B | `B` | Origin allowed — open wildcard endpoint (`*`) |
| C | `C` | curl bypasses CORS — no browser enforcing origin policy |
| D | `D` | Simple GET — no preflight triggered |
| E | `E` | POST + `Content-Type: application/json` — triggers preflight |
| F | `F` | GET + `Authorization` header — triggers preflight |
| G | `G` | Preflight succeeds and actual POST fires |

## Architecture

```
Browser (5174)  ──→  API server (3000)
                      /api/strict      — CORS: localhost:5173 only
                      /api/open        — CORS: * (all origins)
                      /api/data        — preflight demo endpoint
                      /api/data-open   — preflight success endpoint
                      /api/spoof       — simulates curl with spoofed Origin
                      /api/logs        — SSE stream for the live terminal
Static server (5174)  serves public/index.html
```

## Getting started

```bash
npm install
```

Run both servers (two terminals):

```bash
# Terminal 1 — API server on :3000
npm run backend

# Terminal 2 — Static file server on :5174
npm run frontend
```

Open `http://localhost:5174` in your browser.

## How it works

- **API server** (`server.js`) — Express app on port 3000. Each endpoint sets a different CORS policy. An SSE endpoint (`/api/logs`) streams every request and response event to connected clients.
- **Static server** (`static-server.js`) — Minimal Node `http` server that serves `public/index.html` from port 5174. This origin is intentionally **not** in the strict endpoint's allowlist, so blocked scenarios are real browser rejections.
- **Frontend** (`public/index.html`) — Single-page UI with animated flow diagrams, header panels, and a sticky live-log terminal driven by the SSE stream.

## Tech stack

- Node.js + Express 5
- Server-Sent Events (SSE) for real-time log streaming
- Vanilla JS + CSS custom properties (dark/light theme)
# cors-demo
