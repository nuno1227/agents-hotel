import type { ServerMessage } from '../../../core/src/messages.js';
import { isBrowserRuntime } from '../runtime.js';
import { PostMessageTransport } from './postMessageTransport.js';
import { serverToken } from './serverToken.js';
import type { MessageTransport } from './types.js';
import { WebSocketTransport } from './webSocketTransport.js';

function createTransport(): MessageTransport {
  if (!isBrowserRuntime) {
    return new PostMessageTransport();
  }
  // Standalone browser: connect via WebSocket to the same host serving the SPA.
  // The server token rides the handshake query when this page was opened from
  // the tokened URL the CLI printed — that is what makes the session privileged
  // enough to approve a hook install (server/src/httpServer.ts). Without it the
  // socket still connects and the office still renders; only the hooks toggle
  // is refused (so is launching an agent or attaching to its terminal, which
  // read the same token from serverToken.ts). WebSocketTransport captures the
  // url once, so the token survives reconnects even if the address bar is later
  // cleared.
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws${
    serverToken ? `?token=${encodeURIComponent(serverToken)}` : ''
  }`;
  const ws = new WebSocketTransport(wsUrl);
  if (import.meta.env.MODE === 'gambiarra') {
    const send = ws.send.bind(ws);
    let writes = Promise.resolve();
    ws.send = msg => {
      if (msg.type === 'setLastSeenVersion') {
        localStorage.setItem('gambiarra-agent:seen', msg.version);
        return;
      }
      if (msg.type !== 'saveLayout') return send(msg);
      const body = JSON.stringify(msg.layout);
      const token = new URLSearchParams(location.hash.slice(1)).get('ga');
      writes = writes.then(async () => {
        const r = await fetch('/layout',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body});
        if (!r.ok) throw Error(String(r.status));
      }).catch(() => window.alert('Não foi possível salvar o escritório. Use Settings → Export Layout antes de fechar.'));
    };
  }
  // Vite dev only: there is no server to connect to, so `browserMock` injects
  // ServerMessages as `window` 'message' events. Bridge them into the transport
  // and DON'T open a real socket — there is no /ws on the Vite dev server, so
  // the transport would loop on reconnect. Guarded by DEV so it's tree-shaken
  // out of the production standalone build. Exactly ONE connect() call must
  // remain: WebSocketTransport has no guard, and a second call orphans a live
  // socket whose handlers keep delivering every broadcast a second time.
  if (import.meta.env.DEV || import.meta.env.MODE === 'gambiarra') {
    window.addEventListener('message', (e: MessageEvent) => {
      if (e.source !== window || e.origin !== window.location.origin) return;
      const data = e.data as unknown;
      if (
        data &&
        typeof data === 'object' &&
        typeof (data as { type?: unknown }).type === 'string'
      ) {
        ws.deliver(data as ServerMessage);
      }
    });
  } else {
    ws.connect();
  }
  return ws;
}

/** Singleton transport instance. Import this everywhere instead of vscodeApi. */
export const transport: MessageTransport = createTransport();
export type { MessageTransport } from './types.js';
