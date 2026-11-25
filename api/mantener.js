// Mantiene despierto el proyecto de Supabase del asistente (el plan gratis lo pausa tras 7 días sin actividad).
// Vercel lo llama una vez por día (ver "crons" en vercel.json). Hace una búsqueda real en la base,
// con un vector fijo, así no gasta en OpenAI. Si existe CRON_SECRET en Vercel, solo responde a Vercel.
const RAG = require('../asistente/rag.js');

const VECTOR_FIJO = '[' + new Array(1536).fill(0.01).join(',') + ']';

module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json');
  const secreto = process.env.CRON_SECRET;
  if (secreto && (req.headers || {}).authorization !== 'Bearer ' + secreto) {
    res.statusCode = 401; return res.end(JSON.stringify({ ok: false }));
  }
  if (!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY)) {
    res.statusCode = 500; return res.end(JSON.stringify({ ok: false, error: 'faltan variables de Supabase' }));
  }
  try {
    const r = await fetch(process.env.SUPABASE_URL.replace(/\/(rest\/v1\/?)?$/, '') + '/rest/v1/rpc/buscar_fragmentos', {
      method: 'POST',
      headers: RAG.cabeceras(process.env.SUPABASE_ANON_KEY),
      body: JSON.stringify({ consulta: VECTOR_FIJO, cantidad: 1 }),
    });
    const filas = r.ok ? await r.json() : [];
    res.statusCode = r.ok ? 200 : 502;
    res.end(JSON.stringify({ ok: r.ok, supabase: r.status, filas: filas.length }));
  } catch (e) {
    res.statusCode = 502; res.end(JSON.stringify({ ok: false, error: String(e.message || e) }));
  }
};
