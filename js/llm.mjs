// One interface to several language models. Used in the browser (your own key) and by api/ai.js (server key).
const J = { 'content-type': 'application/json' };
const ver = id => (id.match(/\d+(?:\.\d+)?/) || [0])[0] * 1;
const newest = l => l.sort((a, b) => ver(b) - ver(a) || a.length - b.length);
// Gemini plans silently before it writes. Low effort starts answering much sooner; careful jobs keep the model's own default.
const plain = new Set();
const think = (m, o) => o.careful || plain.has(m) ? {} : ver(m) >= 3 ? { thinkingConfig: { thinkingLevel: 'low' } } : /^gemini-2\.5-flash/.test(m) ? { thinkingConfig: { thinkingBudget: 0 } } : {};
export const PROVIDERS = {
  gemini: {
    name: 'Google Gemini', get: 'https://aistudio.google.com/apikey', note: 'Has a free tier. The simplest one to start with.',
    async models(k) { const j = await ask('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': k } }); const l = j.models.filter(m => m.supportedGenerationMethods?.includes('generateContent') && /^models\/gemini-/.test(m.name) && !/image|tts|audio|live|embedding|robotics|computer|exp/.test(m.name)).map(m => m.name.slice(7)); const s = l.filter(x => /^gemini-[\d.]+-flash$/.test(x)), p = l.filter(x => /flash/.test(x) && !/lite/.test(x)); const q = l.filter(x => /^gemini-[\d.]+-flash-lite$/.test(x)); return [...new Set([...newest(s), ...newest(q), ...newest(p), ...newest(l)])]; },
    req: (k, m, sys, msgs, o) => [`https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse`, { ...J, 'x-goog-api-key': k }, { ...(sys ? { systemInstruction: { parts: [{ text: sys }] } } : {}), contents: msgs.map(x => ({ role: x.role === 'assistant' ? 'model' : 'user', parts: [...(x.images || []).map(i => ({ inlineData: { mimeType: i.type, data: i.data } })), { text: x.content }] })), generationConfig: { ...(o.json ? { responseMimeType: 'application/json' } : {}), ...think(m, o) } }],
    text: d => { if (d.promptFeedback?.blockReason) throw err('refused'); return (d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''); }
  },
  openai: oai('OpenAI', 'https://platform.openai.com/api-keys', 'Paid by use. The key behind ChatGPT models.', 'https://api.openai.com/v1', l => { const g = l.filter(x => /^gpt-[\d.]+(-mini)?$/.test(x)); return [...newest(g.filter(x => /mini/.test(x))), ...newest(g.filter(x => !/mini/.test(x)))]; }),
  claude: {
    name: 'Anthropic Claude', get: 'https://platform.claude.com/settings/keys', note: 'Paid by use. Strong at explaining.',
    async models(k) { const j = await ask('https://api.anthropic.com/v1/models?limit=100', { headers: claudeHead(k) }); const l = j.data.map(m => m.id); return [...l.filter(x => /sonnet/.test(x)), ...l.filter(x => /haiku/.test(x)), ...l.filter(x => !/sonnet|haiku/.test(x))]; },
    req: (k, m, sys, msgs) => ['https://api.anthropic.com/v1/messages', claudeHead(k), { model: m, max_tokens: 8000, stream: true, ...(sys ? { system: sys } : {}), messages: msgs.map(x => ({ role: x.role, content: [...(x.images || []).map(i => ({ type: 'image', source: { type: 'base64', media_type: i.type, data: i.data } })), { type: 'text', text: x.content }] })) }],
    text: d => { if (d.type === 'error') throw err('busy', d.error?.message); return d.type === 'content_block_delta' ? d.delta.text || '' : ''; }
  },
  groq: oai('Groq', 'https://console.groq.com/keys', 'Free tier, very fast open models.', 'https://api.groq.com/openai/v1', l => [...l.filter(x => /gpt-oss-120b/.test(x)), ...l.filter(x => /llama|qwen|kimi|gpt-oss/.test(x) && !/guard|safeguard|120b/.test(x))]),
  open: {
    name: 'Nova online', hidden: true,
    req: (k, m, sys, msgs, o) => ['https://text.pollinations.ai/openai', J, { model: 'openai', stream: true, messages: [...(sys ? [{ role: 'system', content: sys }] : []), ...msgs.map(x => ({ role: x.role, content: x.content }))] }],
    text: d => { if (d.error) throw err('busy', d.error.message || d.error); return d.choices?.[0]?.delta?.content || d.choices?.[0]?.message?.content || ''; }
  },
  openrouter: oai('OpenRouter', 'https://openrouter.ai/keys', 'One key for many models, some of them free.', 'https://openrouter.ai/api/v1', l => [...l.filter(x => /:free$/.test(x)), ...l.filter(x => /^(google\/gemini|openai\/gpt|anthropic\/claude)/.test(x))])
};
function claudeHead(k) { return { ...J, 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }; }
function oai(name, get, note, base, pick) {
  return {
    name, get, note, async models(k) { const j = await ask(base + '/models', { headers: { authorization: 'Bearer ' + k } }); return pick(j.data.map(m => m.id)); },
    req: (k, m, sys, msgs) => [base + '/chat/completions', { ...J, authorization: 'Bearer ' + k }, { model: m, stream: true, messages: [...(sys ? [{ role: 'system', content: sys }] : []), ...msgs.map(x => ({ role: x.role, content: x.images?.length ? [{ type: 'text', text: x.content }, ...x.images.map(i => ({ type: 'image_url', image_url: { url: `data:${i.type};base64,${i.data}` } }))] : x.content }))] }],
    text: d => { if (d.error) throw err('busy', d.error.message); return d.choices?.[0]?.delta?.content || ''; }
  };
}
export function err(code, detail, wait) { const e = new Error(detail || code); e.code = code; e.wait = wait || 0; return e; }
async function check(r) {
  if (r.ok) return r; let t = ''; try { t = await r.text(); } catch { }
  const bad = r.status === 401 || r.status === 403 || (r.status === 400 && /api.?key/i.test(t));
  throw err(bad ? 'key' : r.status === 429 || r.status === 402 ? 'limit' : r.status === 413 ? 'big' : r.status === 404 ? 'model' : r.status >= 500 ? 'busy' : 'request', t.slice(0, 300), +r.headers.get('retry-after') || 0);
}
async function net(u, o) { try { return await fetch(u, o); } catch (e) { throw e.name === 'AbortError' ? e : err('offline', e.message); } }
async function ask(u, o) { return (await check(await net(u, o))).json(); }
export async function stream(provider, key, model, sys, msgs, o = {}) {
  const P = PROVIDERS[provider], [u, headers, body] = P.req(key, model, sys, msgs, o);
  // nothing back in time: give up on this model so the next one can answer
  const stop = new AbortController(), limit = o.first ? setTimeout(() => stop.abort(), o.first) : 0, slow = e => { throw stop.signal.aborted ? err('busy', 'slow') : e; };
  let r;
  try { r = await check(await net(u, { method: 'POST', headers, body: JSON.stringify(body), signal: stop.signal })); }
  catch (e) { clearTimeout(limit); if (e.code === 'request' && body.generationConfig?.thinkingConfig) { plain.add(model); return stream(provider, key, model, sys, msgs, o); } slow(e); }
  if (/json/.test(r.headers.get('content-type') || '')) { clearTimeout(limit); const t = P.text(await r.json()); if (!t) throw err('refused'); o.onText?.(t, t); return t; }
  const rd = r.body.getReader(), td = new TextDecoder(); let buf = '', out = '';
  for (; ;) {
    const { done, value } = await rd.read().catch(slow); buf += done ? '\n' : td.decode(value, { stream: true });
    let i; while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l.startsWith('data:')) continue; const s = l.slice(5).trim(); if (!s || s === '[DONE]') continue;
      let d; try { d = JSON.parse(s); } catch { continue; } const t = P.text(d); if (t) { clearTimeout(limit); out += t; o.onText?.(t, out); }
    }
    if (done) break;
  }
  clearTimeout(limit); if (!out) throw err('refused'); return out;
}
