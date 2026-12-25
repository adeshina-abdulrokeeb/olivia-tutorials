// Keeps the AI key on the server. Set one of the keys below, plus CLASS_CODE, in the Vercel project settings.
import { PROVIDERS, stream } from '../js/llm.mjs';
export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '4mb' } } };
const KEYS = { gemini: process.env.GEMINI_API_KEY, claude: process.env.ANTHROPIC_API_KEY, openai: process.env.OPENAI_API_KEY, groq: process.env.GROQ_API_KEY, openrouter: process.env.OPENROUTER_API_KEY };
const CODE = process.env.CLASS_CODE;
let model = process.env.AI_MODEL;

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  const p = Object.keys(KEYS).find(k => KEYS[k]);
  if (req.method === 'GET') return res.status(200).json({ ready: !!(p && CODE), name: p && CODE ? PROVIDERS[p].name : '' });
  if (req.method !== 'POST') return res.status(405).end();
  if (!p || !CODE) return res.status(503).json({ code: 'setup' });
  if (req.headers['x-class-code'] !== CODE) return res.status(401).json({ code: 'code' });
  const { sys, msgs, json } = req.body || {};
  if (!Array.isArray(msgs) || !msgs.length || msgs.length > 40 || msgs.some(m => typeof m?.content !== 'string' || !['user', 'assistant'].includes(m.role))) return res.status(400).json({ code: 'request' });
  let open = false;
  try {
    model ||= (await PROVIDERS[p].models(KEYS[p]))[0];
    await stream(p, KEYS[p], model, String(sys || ''), msgs, { json: !!json, onText: t => { if (!open) { open = true; res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'x-accel-buffering': 'no' }); } res.write(t); } });
    res.end();
  } catch (e) { console.error(e.code || e.message); open ? res.destroy() : res.status(e.code === 'limit' ? 429 : 502).json({ code: e.code || 'busy' }); }
}
