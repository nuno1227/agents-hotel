import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
const file = await readFile(new URL('../upstream/webview-ui/src/browserMock.ts',import.meta.url),'utf8');
const code = stripTypeScriptTypes(file.slice(file.indexOf('let connected = false;')));
const rows = await (await fetch('http://127.0.0.1:8765/sessoes')).json();
assert.ok(rows.length);
const messages = [];
await new Promise(resolve => runInNewContext(code+';startGambiarra(send)',{
  send:m=>messages.push(m),fetch:async()=>({ok:true,json:async()=>rows}),
  window:{setTimeout:resolve},console
}));
assert.equal(messages.filter(m=>m.type==='agentCreated').length,rows.length);
assert.ok(messages.some(m=>m.type==='agentStatus'||m.type==='agentToolStart'));
console.log('Sessões reais convertidas em mensagens do escritório:',rows.length);
