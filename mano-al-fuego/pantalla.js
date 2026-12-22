{
  const $ = (id) => document.getElementById(id);
  const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const signo = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
  const LADOS = [[1, "Verdad"], [-1, "Mentira"]];
  const vistas = ["inicio", "opciones", "revela", "final"];

  // partida = { dia, respuestas: [], limite } — se guarda en cada paso, así que recargar no regala tiempo.
  // Con archivo: true es un día pasado; no se guarda a medias ni toca la racha.
  let hoy, partida, reto, ocupado = false, final = false;

  function mostrar(v) {
    for (const x of vistas) $(x).hidden = x !== v;
    $("reloj").hidden = v !== "opciones";
    $("barra").hidden = v === "inicio" || v === "final";
    $("app").classList.toggle("en-final", v === "final");
    final = v === "final";
  }
  function escena(calor, quemada = false) {
    $("escena").style.setProperty("--calor", calor);
    $("escena").classList.toggle("quemada", quemada);
  }
  function frase(texto, etiqueta = "h2") {
    const e = document.createElement(etiqueta);
    e.textContent = texto;
    $("frase").replaceChildren(e);
  }
  function barra() {
    const { jugadas, puntos } = resumir(partida.respuestas, reto);
    $("escena").style.setProperty("--fuerza", Math.max(0, puntos) / 700);
    $("total").textContent = signo(puntos);
    $("puntos-dia").setAttribute("aria-label", `${jugadas.length} de 7 respondidas`);
    $("puntos-dia").innerHTML = reto.map((_, i) => `<i class="${jugadas[i]?.estado || (i === jugadas.length ? "ahora" : "")}"></i>`).join("");
  }

  const guardarPartida = () => partida.archivo || guardar("maf-partida", partida);
  const retoDe = (dia) => RETOS[(dia - 1) % RETOS.length];
  function rival() {
    const r = leerReto(location.hash);
    return r && r.dia === partida.dia && !partida.archivo ? r : null;
  }

  function inicio() {
    const r = leerReto(location.hash);
    const h = leer("maf-historial");
    const racha = rachaViva(h, hoy);
    $("saludo").hidden = h.mejor === undefined;
    $("saludo").textContent = (racha ? `Llevas ${racha} ${racha === 1 ? "día" : "días"} de racha. Juega hoy o la pierdes.` : "Tu racha se apagó. Hoy puedes encender otra.") + ` Tu récord: ${signo(h.mejor)}.`;
    $("reto").hidden = !r;
    if (r) $("reto").textContent = r.dia === partida.dia ? `Te retaron: ${signo(r.puntos)} puntos. ¿Los superas?` : "Ese reto era de otro día. Hoy hay siete afirmaciones nuevas.";
    frase("Mano al fuego", "h1");
    escena(1);
    mostrar("inicio");
  }
  function preguntar() {
    ocupado = false;
    if (!partida.limite) partida.limite = Date.now() + SEGUNDOS * 1000;
    guardarPartida();
    frase(reto[partida.respuestas.length][0]);
    for (const b of $("opciones").querySelectorAll("button")) { b.disabled = false; b.classList.remove("elegida"); }
    escena(0);
    barra();
    mostrar("opciones");
    tic();
  }
  function responder(r) {
    if (ocupado) return;
    ocupado = true;
    partida.respuestas.push(r);
    delete partida.limite;
    guardarPartida();
    for (const b of $("opciones").querySelectorAll("button")) { b.disabled = true; b.classList.toggle("elegida", +b.value === r); }
    escena(Math.abs(r));
    setTimeout(revelar, r ? 500 + Math.abs(r) * 350 : 0);
  }
  function revelar() {
    const i = partida.respuestas.length - 1;
    const [, verdad, porque] = reto[i];
    const j = calificar(partida.respuestas[i], verdad);
    escena(j.estado === "bien" ? 0 : j.nivel, j.estado === "mal" && j.nivel > 1);
    const [a, b] = $("veredicto").children;
    a.textContent = (j.estado === "tiempo" ? "Se acabó el tiempo. Era " : "Es ") + (verdad ? "verdad" : "mentira");
    b.textContent = signo(j.puntos);
    $("porque").textContent = porque;
    $("siguiente").textContent = i === 6 ? "Ver mi resultado" : "Siguiente";
    barra();
    mostrar("revela");
    $("siguiente").focus({ preventScroll: true });
  }

  // Guarda la partida con un identificador al azar, sin datos personales. Si no hay servidor, no se muestra nada.
  async function registrar(p, res, mensaje) {
    let { id } = leer("maf-jugador");
    if (!id) guardar("maf-jugador", { id: (id = crypto.randomUUID()) });
    let c;
    try {
      const r = await fetch("/api/partida", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dia: p.dia, jugador: id, respuestas: p.respuestas }),
      });
      if (!r.ok) return;
      c = comparar(await r.json(), res);
    } catch { return; }
    if (p !== partida || !final) return;
    $("mundo").hidden = false;
    if (c.faltan) {
      $("mundo-n").textContent = "Eres de los primeros de hoy";
      $("mundo-t").textContent = `Podrás compararte cuando jueguen ${c.faltan} más. Vuelve luego o reta a alguien.`;
      return;
    }
    $("mundo-n").textContent = `Superaste al ${c.superados} % de ${c.total} jugadores`;
    $("mundo-t").textContent = c.rara ? `Solo el ${c.rara.porcentaje} % juró esta y acertó: «${reto[c.rara.i][0]}»` : "Hoy no acertaste ninguna jurada. Ahí está la gloria.";
    $("copia").value = mensaje(c.superados);
  }

  function terminar() {
    const res = resumir(partida.respuestas, reto);
    const pasadas = leer("maf-archivo");
    let h = leer("maf-historial");
    if (partida.archivo) {
      pasadas[partida.dia] = Math.max(pasadas[partida.dia] ?? -1400, res.puntos);
      guardar("maf-archivo", pasadas);
    } else {
      h = sumarAlHistorial(h, partida.dia, res);
      guardar("maf-historial", h);
      pasadas[partida.dia] ??= res.puntos;
      guardar("maf-archivo", pasadas);
    }
    barra();
    const [nombre, texto] = perfil(res);
    $("frase").innerHTML = `<div id="cifra"><span class="num">${signo(res.puntos)}</span><h2>${nombre}</h2><p>${texto}</p></div>`;
    escena(res.quemadas ? 3 : 0, res.quemadas > 0);

    const r = rival();
    $("duelo").hidden = !r;
    if (r) {
      const d = res.puntos - r.puntos;
      $("duelo").textContent = d > 0 ? `Le ganaste a quien te retó por ${d} puntos.` : d < 0 ? `Quien te retó te gana por ${-d} puntos.` : "Empate exacto con quien te retó.";
    }
    $("meta").querySelector("i").style.width = `${Math.max(0, res.puntos) / 7}%`;
    $("meta-t").textContent = partida.archivo ? `Día ${partida.dia}, del archivo. No cambia tu racha ni tu récord.`
      : res.puntos === 700 ? "700 de 700. No hay nada más arriba."
      : res.puntos < h.mejor ? `Te faltaron ${h.mejor - res.puntos} para tu récord de ${signo(h.mejor)}. El máximo es 700.`
      : `Es tu mejor marca. Te faltaron ${700 - res.puntos} para el máximo de 700.`;
    $("volver").hidden = !partida.archivo;
    $("compartir").hidden = !!partida.archivo;
    $("copia").hidden = true;
    $("compartir").textContent = "Copiar resultado y retar";
    $("avance").textContent = `Mañana: ${AVANCES[hoy % AVANCES.length]}.`;
    const dias = diasDeArchivo(hoy, RETOS.length);
    $("archivo").hidden = !dias.length;
    $("archivo").lastElementChild.innerHTML = dias.map((d) => `<button value="${d}">Día ${d}<small>${Number.isFinite(pasadas[d]) ? signo(pasadas[d]) : "Sin jugar"}</small></button>`).join("");
    $("racha").textContent = h.racha;
    $("racha-t").textContent = h.racha === 1 ? "día de racha" : "días de racha";
    $("medidores").innerHTML = [1, 2, 3].map((n) => {
      const [bien, de] = h.niveles[n];
      return `<div class="medidor"><b>${NIVELES[n].nombre}</b><div><i style="width:${de ? (100 * bien) / de : 0}%"></i></div><span>${de ? `${bien} de ${de} bien` : "Sin usar"}</span></div>`;
    }).join("");
    $("repaso").innerHTML = res.jugadas.map((j, i) =>
      `<li><div class="linea"><span>${reto[i][0]}</span><span class="num">${signo(j.puntos)}</span></div><p>${reto[i][1] ? "Verdad" : "Mentira"}. ${reto[i][2]}</p></li>`).join("");
    const mensaje = (superados) => textoParaCompartir(partida.dia, res, document.querySelector("[name=enlace-juego]").content || location.href.split("#")[0], reto[3][0], h.racha, superados);
    $("copia").value = mensaje(null);
    $("mundo").hidden = true;
    if (!partida.archivo) registrar(partida, res, mensaje);
    mostrar("final");
    scrollTo(0, 0);
    tic();
  }

  // Un solo reloj: cuenta la pregunta en curso o lo que falta para medianoche.
  function tic() {
    if (!$("opciones").hidden && !ocupado) {
      const resta = partida.limite - Date.now();
      $("reloj").firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, resta / (SEGUNDOS * 1000)))})`;
      $("reloj").classList.toggle("poco", resta < 5000);
      if (resta <= 0) responder(0);
    } else if (final) {
      if (numeroDeDia() !== hoy) return arrancar();
      const a = new Date();
      const s = Math.max(0, Math.floor((new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1) - a) / 1000));
      $("cuenta").textContent = [s / 3600, (s / 60) % 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, "0")).join(":");
    }
  }

  function arrancar() {
    const dia = (hoy = numeroDeDia());
    const g = leer("maf-partida");
    partida = g.dia === dia && Array.isArray(g.respuestas) ? g : { dia, respuestas: [] };
    reto = retoDe(dia);
    if (partida.respuestas.length >= 7) terminar();
    else if (partida.limite || partida.respuestas.length) preguntar();
    else inicio();
  }

  $("tabla").innerHTML = [1, 2, 3].map((n) => `<li class="n${n}"><span>${NIVELES[n].nombre}</span><span class="num">${signo(NIVELES[n].gana)}</span><span>${NIVELES[n].pierde ? `o ${signo(NIVELES[n].pierde)}` : "sin riesgo"}</span></li>`).join("");
  $("opciones").innerHTML = LADOS.map(([, t]) => `<b>${t}</b>`).join("") + [1, 2, 3].map((n) => LADOS.map(([s, t]) =>
    `<button class="n${n}" value="${s * n}" aria-label="${t}, ${NIVELES[n].nombre}: ganas ${NIVELES[n].gana} o pierdes ${-NIVELES[n].pierde}">${NIVELES[n].nombre}<small>${signo(NIVELES[n].gana)} / ${signo(NIVELES[n].pierde)}</small></button>`).join("")).join("");
  $("opciones").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) responder(+b.value); });
  for (const [ev, on] of [["pointerover", 1], ["focusin", 1], ["pointerout", 0]])
    $("opciones").addEventListener(ev, (e) => { const b = e.target.closest("button"); if (b && !ocupado) escena(on ? Math.abs(b.value) * 0.6 : 0); });
  $("jugar").onclick = () => { if (numeroDeDia() !== hoy) arrancar(); preguntar(); };
  $("siguiente").onclick = () => (partida.respuestas.length >= 7 ? terminar() : preguntar());
  $("volver").onclick = arrancar;
  $("archivo").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    partida = { dia: +b.value, respuestas: [], archivo: true };
    reto = retoDe(partida.dia);
    scrollTo(0, 0);
    preguntar();
  });
  $("compartir").onclick = async () => {
    try { await navigator.clipboard.writeText($("copia").value); $("compartir").textContent = "Copiado. Pégalo en tu chat"; }
    catch { $("copia").hidden = false; $("copia").select(); $("compartir").textContent = "Copia el texto de abajo"; }
  };
  addEventListener("hashchange", () => { if (!$("inicio").hidden) inicio(); });
  setInterval(tic, 100);
  arrancar();
}
