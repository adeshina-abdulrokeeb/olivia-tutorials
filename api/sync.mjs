// Optional encrypted backup for one class. Stores only ciphertext; the class key never reaches this server.
// Needs an Upstash Redis store connected to the Vercel project (KV_REST_API_URL and KV_REST_API_TOKEN).
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(cmds) {
  const r = await fetch(url + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ ready: !!(url && token) });
  if (req.method !== 'POST') return res.status(405).end();
  if (!url || !token) return res.status(503).json({ error: 'not set up' });
  const { room, push, since } = req.body || {};
  if (!/^ot[0-9a-f]{32}$/.test(room || '')) return res.status(400).json({ error: 'bad room' });
  try {
    if (Array.isArray(push)) {
      const docs = push.slice(0, 20).filter(d => /^[\w+/=]{24}$/.test(d?.[0]) && typeof d[1] === 'string' && d[1].length < 4e5);
      if (!docs.length) return res.status(200).json({ ok: 0 });
      const [size] = await redis([['HLEN', room + ':d']]);
      if (size > 8000) return res.status(507).json({ error: 'full' });
      const [end] = await redis([['INCRBY', room + ':n', docs.length]]);
      await redis(docs.flatMap(([k, v], i) => [['HSET', room + ':d', k, v], ['ZADD', room + ':z', end - docs.length + i + 1, k]]));
      return res.status(200).json({ ok: docs.length });
    }
    const got = await redis([['ZRANGEBYSCORE', room + ':z', '(' + (Number(since) || 0), '+inf', 'WITHSCORES', 'LIMIT', 0, 40]]);
    const list = got[0] || [], keys = list.filter((_, i) => i % 2 === 0);
    if (!keys.length) return res.status(200).json({ docs: [], seq: Number(since) || 0 });
    const [docs] = await redis([['HMGET', room + ':d', ...keys]]);
    return res.status(200).json({ docs: docs.filter(Boolean), seq: Number(list[list.length - 1]) });
  } catch (e) { console.error(e); return res.status(502).json({ error: 'storage unavailable' }); }
}
