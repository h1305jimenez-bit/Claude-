{
  const $ = (id) => document.getElementById(id);
  const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const signo = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
  const LADOS = [[1, "Verdad"], [-1, "Mentira"]];
  const vistas = ["inicio", "opciones", "revela", "final"];

  // partida = { dia, respuestas: [], limite } — se guarda en cada paso, así que recargar no regala tiempo.
  let partida, reto, ocupado = false, final = false;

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
    $("total").textContent = signo(puntos);
    $("puntos-dia").setAttribute("aria-label", `${jugadas.length} de 7 respondidas`);
    $("puntos-dia").innerHTML = reto.map((_, i) => `<i class="${jugadas[i]?.estado || (i === jugadas.length ? "ahora" : "")}"></i>`).join("");
  }

  function inicio() {
    const r = leerReto(location.hash);
    $("reto").hidden = !r;
    if (r) $("reto").textContent = r.dia === partida.dia ? `Te retaron: ${signo(r.puntos)} puntos. ¿Los superas?` : "Ese reto era de otro día. Hoy hay siete afirmaciones nuevas.";
    frase("Mano al fuego", "h1");
    escena(1);
    mostrar("inicio");
  }
  function preguntar() {
    ocupado = false;
    if (!partida.limite) partida.limite = Date.now() + SEGUNDOS * 1000;
    guardar("maf-partida", partida);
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
    guardar("maf-partida", partida);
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

  function terminar() {
    const res = resumir(partida.respuestas, reto);
    const h = sumarAlHistorial(leer("maf-historial"), partida.dia, res);
    guardar("maf-historial", h);
    const [nombre, texto] = perfil(res);
    $("frase").innerHTML = `<div id="cifra"><span class="num">${signo(res.puntos)}</span><h2>${nombre}</h2><p>${texto}</p></div>`;
    escena(res.quemadas ? 3 : 0, res.quemadas > 0);

    const r = leerReto(location.hash);
    $("duelo").hidden = !(r && r.dia === partida.dia);
    if (r) {
      const d = res.puntos - r.puntos;
      $("duelo").textContent = d > 0 ? `Le ganaste a quien te retó por ${d} puntos.` : d < 0 ? `Quien te retó te gana por ${-d} puntos.` : "Empate exacto con quien te retó.";
    }
    $("racha").textContent = h.racha;
    $("racha-t").textContent = h.racha === 1 ? "día de racha" : "días de racha";
    $("medidores").innerHTML = [1, 2, 3].map((n) => {
      const [bien, de] = h.niveles[n];
      return `<div class="medidor"><b>${NIVELES[n].nombre}</b><div><i style="width:${de ? (100 * bien) / de : 0}%"></i></div><span>${de ? `${bien} de ${de} bien` : "Sin usar"}</span></div>`;
    }).join("");
    $("repaso").innerHTML = res.jugadas.map((j, i) =>
      `<li><div class="linea"><span>${reto[i][0]}</span><span class="num">${signo(j.puntos)}</span></div><p>${reto[i][1] ? "Verdad" : "Mentira"}. ${reto[i][2]}</p></li>`).join("");
    $("copia").value = textoParaCompartir(partida.dia, res, document.querySelector("[name=enlace-juego]").content || location.href.split("#")[0]);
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
      if (numeroDeDia() !== partida.dia) return arrancar();
      const a = new Date();
      const s = Math.max(0, Math.floor((new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1) - a) / 1000));
      $("cuenta").textContent = [s / 3600, (s / 60) % 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, "0")).join(":");
    }
  }

  function arrancar() {
    const dia = numeroDeDia();
    const g = leer("maf-partida");
    partida = g.dia === dia && Array.isArray(g.respuestas) ? g : { dia, respuestas: [] };
    reto = RETOS[(dia - 1) % RETOS.length];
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
  $("jugar").onclick = () => { if (numeroDeDia() !== partida.dia) arrancar(); preguntar(); };
  $("siguiente").onclick = () => (partida.respuestas.length >= 7 ? terminar() : preguntar());
  $("compartir").onclick = async () => {
    try { await navigator.clipboard.writeText($("copia").value); $("compartir").textContent = "Copiado. Pégalo en tu chat"; }
    catch { $("copia").hidden = false; $("copia").select(); $("compartir").textContent = "Copia el texto de abajo"; }
  };
  addEventListener("hashchange", () => { if (!$("inicio").hidden) inicio(); });
  setInterval(tic, 100);
  arrancar();
}
