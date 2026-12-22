const test = require("node:test");
const eq = require("node:assert").strict;
const R = require("./reglas.js");
const { RETOS } = require("./retos.js");

test("cada reto tiene 7 afirmaciones completas y sin repetir", () => {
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
