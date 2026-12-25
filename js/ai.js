// Nova: the study assistant. Chooses a model, streams replies, and falls back when one is busy.
import { PROVIDERS, stream, err } from './llm.mjs?v=3';
const server = fetch('api/ai').then(r => r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : {}).then(j => j.ready ? j : null).catch(() => null);
const mine = () => mem.get('ai'), shared = () => store.docs.get('secrets/ai')?.d;
const b64s = async f => { const b = await shrink(f, 1400), u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { type: 'image/jpeg', data: btoa(s) }; };
const SAY = { key: 'That key was not accepted. Check it in AI settings.', limit: 'The AI limit for now is used up. Wait a minute, or add another key.', big: 'That is too much text at once. Use a shorter section.', busy: 'The AI service is busy. Try again in a moment.', offline: 'The AI service could not be reached. Check your connection.', refused: 'The AI gave no answer to that. Try wording it differently.', invalid_json: 'The reply came back in the wrong shape. Try again.', code: 'The class code is missing or wrong. Enter it in AI settings.', none: 'Connect an AI first.', model: 'That model is not available. Choose another in AI settings.' };
const AI = window.AI = {
  PROVIDERS, say: e => SAY[e?.code] || 'The AI could not finish that. Try again.',
  async source() { const m = mine(); if (m?.k) return { ...m, via: 'key' }; const s = shared(); if (s?.k) return { ...s, via: 'class' }; const v = await server; if (v) return { via: 'server', name: v.name }; return null; },
  async label() { const s = await AI.source(); return s ? (s.name || PROVIDERS[s.p].name) : ''; },
  async server() { return server; },
  async connect(p, k) { const models = await PROVIDERS[p].models(k); if (!models.length) throw err('model'); return models.slice(0, 40); },
  async run(msgs, o = {}) {
    const s = await AI.source(); if (!s) { ACT.aiset(); throw err('none'); }
    msgs = await Promise.all(msgs.map(async m => ({ role: m.role, content: String(m.content), ...(m.images?.length ? { images: await Promise.all([m.images].flat().map(b64s)) } : {}) })));
    const onText = (t, all) => o.onText?.(all);
    if (s.via === 'server') {
      let r; try { r = await fetch('api/ai', { method: 'POST', headers: { 'content-type': 'application/json', 'x-class-code': mem.get('code', '') }, body: JSON.stringify({ sys: o.sys, msgs, json: o.json }) }); } catch { throw err('offline'); }
      if (!r.ok) { const j = await r.json().catch(() => ({})); if (j.code === 'code') ACT.aiset(); throw err(j.code || 'busy'); }
      const rd = r.body.getReader(), td = new TextDecoder(); let out = ''; for (; ;) { const { done, value } = await rd.read(); if (done) break; const t = td.decode(value, { stream: true }); out += t; onText(t, out); } if (!out) throw err('refused'); return out;
    }
    const list = [s.m, ...(s.alt || [])].filter(Boolean); let last;
    for (const m of [...new Set(list)].slice(0, 3)) try { return await stream(s.p, s.k, m, o.sys, msgs, { json: o.json, onText }); } catch (e) { last = e; if (!['busy', 'model', 'limit'].includes(e.code)) throw e; }
    throw last;
  },
  async ask(sys, text, o = {}) { return AI.run([{ role: 'user', content: text, images: o.images }], { ...o, sys }); },
  async json(sys, text, o = {}) { const t = await AI.ask(sys, text, { ...o, json: true }); for (const s of [t, t.replace(/\\(?!["\\/bfnrtu]|u[0-9a-f]{4})/g, '\\\\')]) { const i = s.search(/[[{]/), a = s.slice(i), e = Math.max(a.lastIndexOf(']'), a.lastIndexOf('}')); try { const j = JSON.parse(a.slice(0, e + 1)); return Array.isArray(j) ? j : Object.values(j).find(Array.isArray) || j; } catch { } } throw err('invalid_json'); }
};
// "\times", "\frac" and "\beta" are valid JSON escapes by accident (tab, form feed, backspace); put the backslash back
AI.fix = s => String(s ?? '').replace(/\t(?=[a-z])/g, '\\t').replace(/\f/g, '\\f').replace(/[\b]/g, '\\b').replace(/\r(?=[a-z])/g, '\\r').replace(/\n(?=(?:u|e|eq|abla|ot)\b)/g, '\\n');
dispatchEvent(new Event('ai'));
