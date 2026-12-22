// Reglas del juego, sin nada de pantalla. Las prueba reglas.test.js.
const SEGUNDOS = 15;
// Con estos valores conviene «Me late» hasta 67 % de certeza, «Seguro» hasta 82 %
// y «Mano al fuego» a partir de ahí.
const NIVELES = {
  1: { nombre: "Me late", gana: 40, pierde: 0 },
  2: { nombre: "Seguro", gana: 70, pierde: -60 },
  3: { nombre: "Mano al fuego", gana: 100, pierde: -200 },
};

// El día 1 es el 21 de diciembre de 2026, según la fecha local de quien juega.
function numeroDeDia(f = new Date()) {
  const dias = (Date.UTC(f.getFullYear(), f.getMonth(), f.getDate()) - Date.UTC(2026, 11, 21)) / 864e5;
  return Math.max(1, dias + 1);
}

// Una respuesta es un entero: el signo es verdad (+) o mentira (−), el tamaño es el nivel.
// 0 es tiempo agotado.
function calificar(respuesta, esVerdad) {
  if (!respuesta) return { estado: "tiempo", nivel: 0, puntos: 0 };
  const nivel = Math.abs(respuesta);
  const bien = respuesta > 0 === esVerdad;
  return { estado: bien ? "bien" : "mal", nivel, puntos: bien ? NIVELES[nivel].gana : NIVELES[nivel].pierde };
}

function resumir(respuestas, reto) {
  const jugadas = respuestas.map((r, i) => calificar(r, reto[i][1]));
  const cuenta = (f) => jugadas.filter(f).length;
  return {
    jugadas,
    puntos: jugadas.reduce((s, j) => s + j.puntos, 0),
    aciertos: cuenta((j) => j.estado === "bien"),
    quemadas: cuenta((j) => j.estado === "mal" && j.nivel === 3),
    fuegos: cuenta((j) => j.nivel === 3),
  };
}

function perfil({ puntos, aciertos, quemadas, fuegos }) {
  if (puntos === 700) return ["A prueba de fuego", "Siete manos al fuego y ni una ampolla."];
  if (quemadas >= 3) return ["Carbón", "Hablas con una seguridad que los hechos no comparten."];
  if (quemadas === 2) return ["Boca grande", "Te quemaste dos veces. La primera no te enseñó nada."];
  if (aciertos >= 5 && fuegos === 0) return ["Sabe y no presume", "Acertaste casi todo y no te atreviste a jurarlo."];
  if (quemadas === 1) return ["Dedos chamuscados", "Una certeza te salió cara."];
  if (aciertos >= 6) return ["Pulso de cirujano", "Sabes mucho y sabes cuándo lo sabes."];
  if (fuegos === 0) return ["Pies de plomo", "Miraste el fuego desde lejos."];
  return ["Sangre fría", "Te arriesgaste solo cuando tocaba."];
}

// Incluye una afirmación sin responder: quien recibe el mensaje ya está jugando antes de entrar.
function textoParaCompartir(dia, res, enlace, afirmacion, racha = 1, superados = null) {
  const icono = (j) =>
    j.estado === "tiempo" ? "⏱️" : j.nivel === 3 ? (j.estado === "bien" ? "🔥" : "💀") : j.estado === "bien" ? "✅" : "❌";
  return `Mano al fuego, día ${dia}\n${res.jugadas.map(icono).join("")}\n${res.puntos} puntos: ${perfil(res)[0]}${superados === null ? "" : `\nSuperé al ${superados} % de los jugadores`}${racha > 1 ? `\nRacha: ${racha} días` : ""}\n\n¿Verdad o mentira? «${afirmacion.replace(/\.$/, "")}»\n¿Pondrías la mano en el fuego? ${enlace}#${codificarReto(dia, res.puntos)}`;
}

// «reto-3-520» o «reto-3-m140» si los puntos son negativos.
const codificarReto = (dia, puntos) => `reto-${dia}-${puntos < 0 ? "m" : ""}${Math.abs(puntos)}`;
function leerReto(hash) {
  const m = /^#reto-(\d{1,5})-(m?)(\d{1,4})$/.exec(hash);
  if (!m) return null;
  const puntos = m[2] ? -m[3] : +m[3];
  return puntos > 700 || puntos < -1400 ? null : { dia: +m[1], puntos };
}

// Convierte la respuesta del servidor en porcentajes. Con pocos jugadores no dirían nada.
const MINIMO = 10;
function comparar({ total, superados, juradas }, res) {
  if (total < MINIMO) return { faltan: MINIMO - total };
  const mias = res.jugadas.map((j, i) => (j.estado === "bien" && j.nivel === 3 ? i : -1)).filter((i) => i >= 0);
  const rara = mias.sort((a, b) => juradas[a] - juradas[b])[0];
  return {
    total,
    superados: Math.round((100 * superados) / (total - 1)),
    rara: rara === undefined ? null : { i: rara, porcentaje: Math.max(1, Math.round((100 * juradas[rara]) / total)) },
  };
}

// La racha sigue viva si jugaste hoy o ayer.
const rachaViva = (h, hoy) => (h.ultimo >= hoy - 1 ? h.racha || 0 : 0);

// Días pasados que se pueden jugar, del más reciente al más antiguo y sin repetir contenido.
// Se deja fuera el de hoy y, cuando el contenido da la vuelta, los que aún están por venir.
function diasDeArchivo(hoy, total) {
  const n = Math.min(hoy - 1, total - 1);
  return Array.from({ length: n }, (_, i) => hoy - 1 - i);
}

function sumarAlHistorial(h, dia, res) {
  if (h.ultimo === dia) return h;
  const niveles = structuredClone(h.niveles || { 1: [0, 0], 2: [0, 0], 3: [0, 0] });
  for (const j of res.jugadas) if (j.nivel) { niveles[j.nivel][1]++; if (j.estado === "bien") niveles[j.nivel][0]++; }
  return { ultimo: dia, racha: h.ultimo === dia - 1 ? (h.racha || 0) + 1 : 1, mejor: Math.max(h.mejor ?? -1400, res.puntos), niveles };
}

if (typeof module !== "undefined")
  module.exports = { NIVELES, numeroDeDia, calificar, resumir, perfil, textoParaCompartir, codificarReto, leerReto, sumarAlHistorial, rachaViva, diasDeArchivo, comparar };
