const test = require("node:test");
const eq = require("node:assert").strict;
const R = require("./reglas.js");
const { RETOS, AVANCES } = require("./retos.js");

test("cada reto tiene 7 afirmaciones completas y sin repetir", () => {
  eq.equal(AVANCES.length, RETOS.length);
  for (const r of RETOS) {
    eq.equal(r.length, 7);
    for (const [t, v, p] of r) eq.ok(t && typeof v === "boolean" && p);
    const verdades = r.filter((x) => x[1]).length;
    eq.ok(verdades >= 2 && verdades <= 5);
  }
  const textos = RETOS.flat().map((x) => x[0]);
  eq.equal(new Set(textos).size, textos.length);
});
test("puntos por nivel, fallo y tiempo", () => {
  eq.equal(R.calificar(3, true).puntos, 100);
  eq.equal(R.calificar(-3, true).puntos, -200);
  eq.equal(R.calificar(-2, false).puntos, 70);
  eq.equal(R.calificar(1, false).puntos, 0);
  eq.equal(R.calificar(0, false).estado, "tiempo");
});
test("cada nivel conviene en su propio rango de certeza", () => {
  const mejor = (p) => [1, 2, 3].map((n) => [p * R.NIVELES[n].gana + (1 - p) * R.NIVELES[n].pierde, n]).sort((a, b) => b[0] - a[0])[0][1];
  eq.deepEqual([0.5, 0.6, 0.75, 0.8, 0.9, 1].map(mejor), [1, 1, 2, 2, 3, 3]);
});
test("partida perfecta y desastre total", () => {
  const todo = RETOS[0].map((x) => (x[1] ? 3 : -3));
  eq.equal(R.resumir(todo, RETOS[0]).puntos, 700);
  eq.equal(R.perfil(R.resumir(todo, RETOS[0]))[0], "A prueba de fuego");
  eq.equal(R.resumir(todo.map((x) => -x), RETOS[0]).puntos, -1400);
});
test("el día cambia a medianoche local, también con cambio de horario", () => {
  eq.equal(R.numeroDeDia(new Date(2026, 11, 21, 23, 59)), 1);
  eq.equal(R.numeroDeDia(new Date(2026, 11, 22, 0, 0)), 2);
  eq.equal(R.numeroDeDia(new Date(2027, 5, 1)) - R.numeroDeDia(new Date(2027, 4, 31)), 1);
  eq.equal(R.numeroDeDia(new Date(2020, 0, 1)), 1);
});
test("el reto va y vuelve por el enlace, y lo inválido se ignora", () => {
  for (const p of [520, 0, -140]) eq.deepEqual(R.leerReto("#" + R.codificarReto(3, p)), { dia: 3, puntos: p });
  for (const h of ["", "#reto-1-9999", "#reto-1-701", "#reto-x-1", "#<b>"]) eq.equal(R.leerReto(h), null);
});
test("racha y certeza acumulada", () => {
  const res = R.resumir([-3, 3, 3, 1, 0, 2, -1], RETOS[0]);
  let h = R.sumarAlHistorial({}, 4, res);
  eq.equal(h.racha, 1);
  eq.deepEqual(h.niveles[3], [2, 3]);
  eq.equal(R.sumarAlHistorial(h, 4, res), h);
  h = R.sumarAlHistorial(h, 5, res);
  eq.equal(h.racha, 2);
  eq.equal(R.sumarAlHistorial(h, 7, res).racha, 1);
});
test("la racha se pierde si pasa un día entero sin jugar", () => {
  eq.deepEqual([5, 6, 7].map((hoy) => R.rachaViva({ ultimo: 5, racha: 4 }, hoy)), [4, 4, 0]);
  eq.equal(R.rachaViva({}, 3), 0);
});
test("el archivo no incluye hoy ni repite contenido", () => {
  eq.deepEqual(R.diasDeArchivo(1, 10), []);
  eq.deepEqual(R.diasDeArchivo(3, 10), [2, 1]);
  for (const hoy of [10, 11, 25]) {
    const d = [hoy, ...R.diasDeArchivo(hoy, 10)].map((x) => (x - 1) % 10);
    eq.equal(new Set(d).size, d.length);
  }
});
test("el mensaje invita a jugar sin revelar la respuesta", () => {
  const t = R.textoParaCompartir(2, R.resumir([1, 1, 1, 1, 1, 1, 1], RETOS[1]), "https://x/", RETOS[1][3][0], 3);
  eq.ok(t.includes("¿Verdad o mentira? «Cleopatra") && t.includes("Racha: 3 días") && t.includes("https://x/#reto-2-"));
  eq.ok(!t.includes(RETOS[1][3][2]));
});
test("la comparación espera a tener jugadores y elige tu jurada más rara", () => {
  const res = R.resumir([-3, 3, 1, 3, 0, 0, 0], RETOS[0].map((x, i) => [x[0], [false, true, true, true][i] ?? true]));
  const d = { total: 101, superados: 72, juradas: [50, 4, 0, 9, 0, 0, 0] };
  eq.deepEqual(R.comparar({ ...d, total: 3 }, res), { faltan: 7 });
  eq.deepEqual(R.comparar(d, res), { total: 101, superados: 72, rara: { i: 1, porcentaje: 4 } });
  eq.equal(R.comparar(d, R.resumir([0, 0, 0, 0, 0, 0, 0], RETOS[0])).rara, null);
});
