// POST { dia, jugador, respuestas } → { total, superados, juradas[7] }
// Los puntos se calculan aquí: nunca se aceptan los que diga el navegador.
const { RETOS } = require("../retos.js");
const { resumir, numeroDeDia } = require("../reglas.js");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validar(b) {
  if (!b || typeof b.jugador !== "string" || !UUID.test(b.jugador)) return false;
  // Se admite un día de margen porque cada quien juega según su hora local.
  if (!Number.isInteger(b.dia) || b.dia < 1 || Math.abs(b.dia - numeroDeDia()) > 1) return false;
  return Array.isArray(b.respuestas) && b.respuestas.length === 7 && b.respuestas.every((r) => Number.isInteger(r) && Math.abs(r) <= 3);
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Usa POST" });
  let b;
  try { b = req.body; } catch { /* JSON mal formado */ }
  if (!validar(b)) return res.status(400).json({ error: "Partida no válida" });

  const url = process.env.SUPABASE_URL;
  const clave = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave) return res.status(503).json({ error: "Base de datos sin configurar" });

  const reto = RETOS[(b.dia - 1) % RETOS.length];
  const headers = { apikey: clave, "Content-Type": "application/json" };
  // Las claves antiguas son JWT y van también como Bearer; las nuevas (sb_secret_) no.
  if (clave.startsWith("eyJ")) headers.Authorization = `Bearer ${clave}`;
  try {
    const r = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/mano_registrar`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        p_dia: b.dia, p_jugador: b.jugador, p_respuestas: b.respuestas,
        p_puntos: resumir(b.respuestas, reto).puntos, p_claves: reto.map((a) => (a[1] ? 1 : -1)),
      }),
    });
    if (!r.ok) throw new Error(`Supabase respondió ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return res.status(200).json(await r.json());
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: "No se pudo guardar la partida" });
  }
};
