// Nova: the study assistant. Chooses a model, streams replies, and falls back when one is busy.
import { PROVIDERS, stream, err } from './llm.mjs?v=12';
const server = fetch('api/ai').then(r => r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : {}).then(j => j.ready ? j : null).catch(() => null);
const mine = () => mem.get('ai'), shared = () => store.docs.get('secrets/ai')?.d;
const b64s = async f => { const b = await shrink(f, 1400), u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { type: 'image/jpeg', data: btoa(s) }; };
const SAY = { key: 'That key was not accepted. Check it in AI settings.', limit: 'The AI limit for now is used up. Wait a minute, or add another key.', big: 'That is too much text at once. Use a shorter section.', busy: 'The AI service is busy. Try again in a moment.', offline: 'The AI service could not be reached. Check your connection.', refused: 'The AI gave no answer to that. Try wording it differently.', invalid_json: 'The reply came back in the wrong shape. Try again.', code: 'The class code is missing or wrong. Enter it in AI settings.', none: 'The online AI is off or there is no connection.', vision: 'Reading photos needs a vision model. Add a free Gemini key in AI settings, or type the working out instead.', model: 'That model is not available. Choose another in AI settings.' };
const AI = window.AI = {
  PROVIDERS, say: e => e?.own || SAY[e?.code] || 'The AI could not finish that. Try again.',
  // order: your own key, a key shared by the class, the site's server, Chrome's built-in model, the free online model
  async source() {
    const m = mine(); if (m?.k) return { ...m, via: 'key' }; const s = shared(); if (s?.k) return { ...s, via: 'class' }; const v = await server; if (v && mem.get('code')) return { via: 'server', name: v.name };
    if (mem.get('chromeai') && await AI.chrome() === 'available') return { via: 'chrome', name: 'Chrome built-in AI' };
    return mem.get('solo') || !navigator.onLine ? null : { via: 'open', p: 'open', m: 'openai', name: 'Nova online' };
  },
  async chrome() { try { return window.LanguageModel ? await LanguageModel.availability({ expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] }) : 'unavailable'; } catch { return 'unavailable'; } },
  async label() { const s = await AI.source(); return s ? (s.name || PROVIDERS[s.p].name) : 'Nova on this device'; },
  wait: () => Math.max(0, Math.ceil((mem.get('openat', 0) - Date.now()) / 1e3)),
  async slot(key, say) { for (let w; (w = Math.ceil((mem.get(key, 0) - Date.now()) / 1e3)) > 0;) { say?.(w); await new Promise(r => setTimeout(r, Math.min(1000, w * 1000))); } },
  // free picture service: one picture every 45 seconds
  async paint(prompt, say) {
    await AI.slot('paintat', w => say?.(`The free picture service allows one every 45 seconds. Starting in ${w} s…`)); say?.('Painting the picture…'); mem.set('paintat', Date.now() + 47e3);
    let r; try { r = await fetch('https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt.slice(0, 500) + '. Clear educational illustration, accurate, no text, no letters, no labels') + `?width=768&height=576&safe=true&seed=${Math.floor(Math.random() * 1e6)}`); } catch { throw err('offline'); }
    if (r.status === 402 || r.status === 429) { mem.set('paintat', Date.now() + (+r.headers.get('retry-after') || 60) * 1e3); throw err('limit'); } const b = await r.blob(); if (!r.ok || !b.type.startsWith('image/')) throw err('busy'); return b;
  },
  async server() { return server; },
  async connect(p, k) { const models = await PROVIDERS[p].models(k); if (!models.length) throw err('model'); return models.slice(0, 40); },
  async run(msgs, o = {}) {
    const s = await AI.source(); if (!s) throw err('none'); const pics = msgs.some(m => m.images?.length); if (pics && s.via === 'open') throw err('vision');
    msgs = await Promise.all(msgs.map(async m => ({ role: m.role, content: String(m.content), ...(m.images?.length ? { images: await Promise.all([m.images].flat().map(b64s)) } : {}) })));
    const onText = (t, all) => o.onText?.(all);
    if (s.via === 'server') {
      let r; try { r = await fetch('api/ai', { method: 'POST', headers: { 'content-type': 'application/json', 'x-class-code': mem.get('code', '') }, body: JSON.stringify({ sys: o.sys, msgs, json: o.json }) }); } catch { throw err('offline'); }
      if (!r.ok) { const j = await r.json().catch(() => ({})); if (j.code === 'code') ACT.aiset(); throw err(j.code || 'busy'); }
      const rd = r.body.getReader(), td = new TextDecoder(); let out = ''; for (; ;) { const { done, value } = await rd.read(); if (done) break; const t = td.decode(value, { stream: true }); out += t; onText(t, out); } if (!out) throw err('refused'); return out;
    }
    if (s.via === 'chrome') {
      const file = new Map; if (pics) for (const m of msgs) for (const i of m.images || []) file.set(i, await (await fetch(`data:${i.type};base64,${i.data}`)).blob());
      const conv = m => ({ role: m.role, content: m.images?.length ? [...m.images.map(i => ({ type: 'image', value: file.get(i) })), { type: 'text', value: m.content.slice(0, 9000) }] : m.content.slice(0, 9000) }); let ses;
      try { ses = await LanguageModel.create({ expectedInputs: [{ type: 'text', languages: ['en'] }, ...(pics ? [{ type: 'image' }] : [])], expectedOutputs: [{ type: 'text', languages: ['en'] }], initialPrompts: [...(o.sys ? [{ role: 'system', content: o.sys.slice(0, 9000) }] : []), ...msgs.slice(-5, -1).map(conv)] }); let out = ''; for await (const t of ses.promptStreaming([conv(msgs.at(-1))])) { out += t; onText(t, out); } if (!out) throw err('refused'); return out; } catch (e) { throw e.code && typeof e.code === 'string' ? e : err(pics ? 'vision' : 'busy', e.message); } finally { ses?.destroy(); }
    }
    if (s.via === 'open') { // one reply at a time, 45 seconds apart, 16,000 characters in
      let sys = o.sys || '', use = msgs.slice(-6), size = () => sys.length + use.reduce((a, m) => a + m.content.length + 40, 0); while (size() > 15000 && use.length > 1) use = use.slice(1); if (size() > 15000) sys = sys.slice(0, Math.max(1500, 15000 - use[0].content.length)); if (size() > 15000) use = [{ ...use[0], content: use[0].content.slice(0, 15000 - sys.length) }];
      const job = (AI.q || Promise.resolve()).catch(() => { }).then(async () => { await AI.slot('openat', o.onWait); o.onWait?.(0); mem.set('openat', Date.now() + 60e3); try { return await stream('open', '', s.m, sys, use, { onText }); } catch (e) { if (e.code === 'offline') mem.set('openat', 0); if (e.code === 'limit') mem.set('openat', Date.now() + Math.min(3600, e.wait || 60) * 1e3); throw e; } finally { const w = mem.get('openat', 0) - Date.now(); if (w > 0 && w <= 60e3) mem.set('openat', Date.now() + 46e3); } }); AI.q = job; return job;
    }
    const lite = (s.models || s.alt || []).find(x => /flash-lite$/.test(x)), list = [s.m, lite, ...(s.alt || [])].filter(Boolean); let last;
    for (const m of [...new Set(list)].slice(0, 3)) try { return await stream(s.p, s.k, m, o.sys, msgs, { json: o.json, careful: o.careful, first: pics || o.careful ? 60000 : 20000, onText }); } catch (e) { last = e; if (!['busy', 'model', 'limit'].includes(e.code)) throw e; }
    throw last;
  },
  async ask(sys, text, o = {}) { return AI.run([{ role: 'user', content: text, images: o.images }], { ...o, sys }); },
  async json(sys, text, o = {}) { const t = await AI.ask(sys, text, { ...o, json: true }); for (const s of [t, t.replace(/\\(?!["\\/bfnrtu]|u[0-9a-f]{4})/g, '\\\\')]) { const i = s.search(/[[{]/), a = s.slice(i), e = Math.max(a.lastIndexOf(']'), a.lastIndexOf('}')); try { const j = JSON.parse(a.slice(0, e + 1)); return o.whole ? j : Array.isArray(j) ? j : Object.values(j).find(Array.isArray) || j; } catch { } } throw err('invalid_json'); }
};
// "\times", "\frac" and "\beta" are valid JSON escapes by accident (tab, form feed, backspace); put the backslash back
AI.fix = s => String(s ?? '').replace(/\t(?=[a-z])/g, '\\t').replace(/\f/g, '\\f').replace(/[\b]/g, '\\b').replace(/\r(?=[a-z])/g, '\\r').replace(/\n(?=(?:u|e|eq|abla|ot)\b)/g, '\\n');
dispatchEvent(new Event('ai'));
