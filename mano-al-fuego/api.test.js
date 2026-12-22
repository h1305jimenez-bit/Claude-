const test = require("node:test");
const eq = require("node:assert").strict;
const api = require("./api/partida.js");
const { RETOS } = require("./retos.js");
const { numeroDeDia } = require("./reglas.js");

const J = "7b0c1f1e-3f0a-4c55-9a3e-0d5a1c2b3d4e";
const pedir = async (body, method = "POST") => {
  const r = { setHeader() {}, status(c) { this.codigo = c; return this; }, json(d) { this.datos = d; return this; } };
  return api({ method, body }, r);
};
const partida = (x) => ({ dia: numeroDeDia(), jugador: J, respuestas: [1, 1, 1, 1, 1, 1, 1], ...x });

test("rechaza lo que no es una partida", async () => {
  eq.equal((await pedir({}, "GET")).codigo, 405);
  for (const b of [undefined, {}, partida({ jugador: "x" }), partida({ dia: numeroDeDia() + 2 }), partida({ dia: "2" }),
    partida({ respuestas: [1] }), partida({ respuestas: [4, 1, 1, 1, 1, 1, 1] }), partida({ respuestas: [0.5, 1, 1, 1, 1, 1, 1] })])
    eq.equal((await pedir(b)).codigo, 400);
});
test("sin base de datos responde 503", async () => {
  delete process.env.SUPABASE_URL;
  eq.equal((await pedir(partida())).codigo, 503);
});
test("calcula los puntos en el servidor e ignora los del navegador", async (t) => {
  process.env.SUPABASE_URL = "https://db.test/";
  process.env.SUPABASE_SECRET_KEY = "sb_secret_x";
  const f = t.mock.method(globalThis, "fetch", async () => Response.json({ total: 1 }));
  const dia = numeroDeDia(), reto = RETOS[(dia - 1) % RETOS.length];
  eq.equal((await pedir(partida({ puntos: 700, respuestas: reto.map((a) => (a[1] ? -3 : 3)) }))).codigo, 200);
  const [url, o] = f.mock.calls[0].arguments;
  eq.equal(url, "https://db.test/rest/v1/rpc/mano_registrar");
  eq.equal(JSON.parse(o.body).p_puntos, -1400);
  eq.equal(o.headers.Authorization, undefined);
  f.mock.mockImplementation(async () => new Response("no", { status: 500 }));
  t.mock.method(console, "error", () => {});
  eq.equal((await pedir(partida())).codigo, 502);
});
