// Simulacro en línea del estudiante: una pregunta por diapositiva, tiempos, dudas, control de la ventana y pausa
import { h, vaciar, avisar, confirmar, fechaHora } from '../ui.js';
import { sb, rpc } from '../supa.js';
import { dibujarBloques } from '../bloques.js';

const NOMBRE_AREA = { LC: 'Lectura Crítica', MA: 'Matemáticas', SC: 'Sociales y Ciudadanas', CN: 'Ciencias Naturales', IN: 'Inglés' };
const LETRAS = ['A', 'B', 'C', 'D', 'E'];

// Lista de simulacros en línea disponibles (sección «Simulacros en línea» del estudiante)
export async function listaSimulacros(cont, alAbrir) {
  cont.append(h('h1', {}, 'Simulacros en línea'), h('p', { clase: 'intro' }, 'Aquí aparecen los simulacros en línea asignados a tu grupo.'));
  const { data, error } = await rpc('mis_simulacros_linea');
  if (error) { cont.append(h('p', { clase: 'error' }, error.message)); return; }
  if (!data?.length) { cont.append(h('div', { clase: 'proximo' }, 'No tienes simulacros en línea abiertos en este momento.')); return; }
  cont.append(h('div', { clase: 'rejilla' }, data.map((s) => h('div', { clase: 'tarjeta' },
    h('h3', { estilo: 'margin-top:0' }, s.nombre),
    h('p', { clase: 'nota' }, s.inicio ? 'Inicio: ' + fechaHora(s.inicio) : 'Sin fecha'),
    h('p', {}, s.intento_estado === 'finalizado' ? h('span', { clase: 'chip lima' }, 'Terminado')
      : s.intento_estado ? h('span', { clase: 'chip' }, s.intento_estado === 'pausado' ? 'En pausa' : 'En curso') : h('span', { clase: 'chip' }, 'Disponible')),
    s.intento_estado !== 'finalizado'
      ? h('button', { clase: 'btn btn-primario', onclick: () => alAbrir(s.aplicacion_id) }, s.intento_estado ? 'Continuar' : 'Empezar')
      : null))));
}

// Pantalla completa del simulacro
export async function presentarSimulacro(raiz, aplicacionId, alSalir) {
  const lista = await rpc('mis_simulacros_linea');
  const info = (lista.data || []).find((x) => x.aplicacion_id === aplicacionId);
  if (!info) { vaciar(raiz).append(h('div', { clase: 'vacio' }, 'Este simulacro no está disponible.', h('p', {}, h('button', { clase: 'btn btn-borde', onclick: alSalir }, 'Volver')))); return; }
  const cfg = Object.assign({ max_salidas: 3, pantalla_completa: true, registrar_cursor: true, avisar_salidas: true, pasar_al_marcar: true }, info.config || {});
  if (info.intento_estado === 'finalizado') { fin(raiz, alSalir); return; }
  if (!info.intento_id) return instrucciones(raiz, info, cfg, aplicacionId, alSalir);
  return comenzar(raiz, info, cfg, aplicacionId, alSalir);
}

function instrucciones(raiz, info, cfg, aplicacionId, alSalir) {
  vaciar(raiz).append(h('div', { clase: 'sim-portada' }, h('div', { clase: 'tarjeta', estilo: 'max-width:640px' },
    h('img', { src: 'icons/marca.png', alt: '', width: '56' }),
    h('h1', {}, info.nombre),
    h('ul', { clase: 'sim-reglas' },
      (info.sesiones || []).map((s) => h('li', {}, `Sesión ${s.numero}: ${s.areas.map((a) => NOMBRE_AREA[a]).join(', ')} · ${Math.floor(s.minutos / 60)} h ${s.minutos % 60} min`)),
      h('li', {}, 'Verás una pregunta a la vez. Puedes volver a cualquier pregunta y cambiar tu respuesta.'),
      h('li', {}, 'Usa «Marcar para revisar» en las preguntas que quieras repasar al final.'),
      cfg.pantalla_completa ? h('li', {}, 'El simulacro se presenta en pantalla completa.') : null,
      h('li', {}, `No salgas de esta ventana: cada salida queda registrada${cfg.max_salidas ? ` y con ${cfg.max_salidas} salidas el simulacro se pausa hasta que coordinación lo reanude` : ''}.`)),
    h('div', { clase: 'acciones', estilo: 'margin-top:16px' },
      h('button', { clase: 'btn btn-borde', onclick: alSalir }, 'Volver'),
      h('button', { clase: 'btn btn-primario', onclick: () => comenzar(raiz, info, cfg, aplicacionId, alSalir) }, 'Empezar el simulacro')))));
}

async function comenzar(raiz, info, cfg, aplicacionId, alSalir) {
  if (cfg.pantalla_completa && document.documentElement.requestFullscreen && !document.fullscreenElement) {
    try { await document.documentElement.requestFullscreen(); } catch { /* el navegador puede negarlo */ }
  }
  const disp = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'celular' : /iPad|Tablet/i.test(navigator.userAgent) ? 'tableta' : 'computador';
  const ini = await rpc('iniciar_intento', { p_aplicacion: aplicacionId, p_dispositivo: disp });
  if (ini.error) { avisar(ini.error.message, 'error'); return; }
  const intento = ini.data;
  if (intento.estado === 'finalizado') { fin(raiz, alSalir); return; }
  await sesion(raiz, intento, info, cfg, alSalir);
}

async function sesion(raiz, intento, info, cfg, alSalir) {
  const r = await rpc('preguntas_intento', { p_intento: intento.id });
  if (r.error) { avisar(r.error.message, 'error'); return; }
  const datos = r.data;
  const preguntas = datos.preguntas;
  const ses = (info.sesiones || []).find((s) => s.numero === datos.sesion) || { minutos: 270 };

  // Imágenes: enlaces firmados de la carpeta del simulacro
  const urls = {};
  const rutas = new Set();
  const buscar = (bl) => (bl || []).forEach((b) => { if (b[0] === 'img') rutas.add(b[1]); });
  preguntas.forEach((p) => { buscar(p.enunciado); (p.opciones || []).forEach(buscar); });
  Object.values(datos.contextos || {}).forEach(buscar);
  if (rutas.size) {
    const { data: firmadas } = await sb.storage.from('simulacros').createSignedUrls([...rutas], 6 * 3600);
    (firmadas || []).forEach((f) => { if (f.signedUrl) urls[f.path] = f.signedUrl; });
  }
  const imagen = (ruta) => urls[ruta] || null;

  // Estado local de cada pregunta
  const est = {};
  for (const p of preguntas) {
    const prev = datos.respuestas?.[p.id];
    est[p.id] = { opcion: prev?.opcion ?? null, historial: prev?.historial || [], tiempo: prev?.tiempo || 0, duda: !!prev?.duda,
      visitas: 0, cursor: [0, 0, 0, 0], recorrido: [], sucio: false };
  }
  const clave = `fp_ses_${intento.id}_${datos.sesion}`;
  const inicioSesion = Number(localStorage.getItem(clave)) || Date.now();
  localStorage.setItem(clave, String(inicioSesion));
  const limite = inicioSesion + ses.minutos * 60000;
  let idx = Math.max(0, preguntas.findIndex((p) => est[p.id].opcion === null));
  if (idx < 0) idx = 0;
  let entrada = Date.now();
  let hover = null;
  let pausado = intento.estado === 'pausado';
  let salidaInicio = null;
  let salidas = intento.salidas - (intento.salidas_base || 0);
  let terminado = false;

  const reloj = h('span', { clase: 'sim-reloj' });
  const relojP = h('span', { clase: 'sim-relojp' });
  const zona = h('div', { clase: 'sim-zona' });
  const navArea = h('div', { clase: 'sim-areas' });
  const navNum = h('div', { clase: 'sim-nums' });
  const capa = h('div', { clase: 'sim-capa', hidden: true });
  const segundos = () => Math.round((Date.now() - inicioSesion) / 1000);

  async function guardar(p) {
    const e = est[p.id];
    const { error } = await rpc('guardar_respuesta', {
      p_intento: intento.id, p_pregunta: p.id, p_opcion: e.opcion, p_historial: e.historial, p_tiempo: Math.round(e.tiempo),
      p_visitas: e.visitas, p_duda: e.duda, p_cursor: cfg.registrar_cursor ? e.cursor.map(Math.round) : [], p_recorrido: e.recorrido,
    });
    if (error) { if (/pausa/.test(error.message)) mostrarPausa(); else avisar('No se guardó: ' + error.message + '. Se reintentará.', 'error'); }
    else e.sucio = false;
  }

  function salirDePregunta() {
    const p = preguntas[idx];
    if (!p) return;
    const e = est[p.id];
    e.tiempo += (Date.now() - entrada) / 1000;
    if (hover) { e.cursor[hover.k] += Date.now() - hover.t; hover = null; }
    guardar(p);
  }

  function ir(n) {
    if (n < 0 || n >= preguntas.length || pausado) return;
    salirDePregunta();
    idx = n;
    pintar();
  }

  function pintar() {
    const p = preguntas[idx];
    const e = est[p.id];
    e.visitas += 1;
    entrada = Date.now();
    vaciar(zona);
    const ctx = p.contexto ? datos.contextos[p.contexto] : null;
    zona.append(
      h('div', { clase: 'sim-cab' }, h('span', { clase: 'chip' }, NOMBRE_AREA[p.area]), h('b', {}, `Pregunta ${p.numero}`), relojP,
        h('button', { clase: 'btn btn-chico ' + (e.duda ? 'btn-lima' : 'btn-borde'), onclick: () => { e.duda = !e.duda; guardar(p); pintar(); } },
          e.duda ? '✓ Marcada para revisar' : 'Marcar para revisar')),
      ctx ? h('div', { clase: 'sim-ctx' }, dibujarBloques(ctx, imagen)) : '',
      h('div', { clase: 'sim-enun' }, dibujarBloques(p.enunciado, imagen)),
      h('div', { clase: 'sim-ops', role: 'radiogroup' }, (p.opciones || []).map((op, k) => h('button', {
        clase: 'sim-op' + (e.opcion === k ? ' sel' : ''), role: 'radio', 'aria-checked': String(e.opcion === k),
        onmouseenter: () => { hover = { k, t: Date.now() }; if (e.recorrido[e.recorrido.length - 1] !== k) e.recorrido.push(k); },
        onmouseleave: () => { if (hover && hover.k === k) { e.cursor[k] += Date.now() - hover.t; hover = null; } },
        ontouchstart: () => { if (e.recorrido[e.recorrido.length - 1] !== k) e.recorrido.push(k); },
        onclick: () => marcar(p, k),
      }, h('span', { clase: 'sim-letra' }, LETRAS[k]), h('div', { clase: 'sim-optx' }, dibujarBloques(op, imagen))))),
      h('div', { clase: 'sim-pie' },
        h('button', { clase: 'btn btn-borde', disabled: idx === 0, onclick: () => ir(idx - 1) }, '← Anterior'),
        h('span', { clase: 'nota' }, `${idx + 1} de ${preguntas.length}`),
        idx === preguntas.length - 1
          ? h('button', { clase: 'btn btn-primario', onclick: revisar }, 'Revisar y terminar')
          : h('button', { clase: 'btn btn-primario', onclick: () => ir(idx + 1) }, 'Siguiente →')));
    pintarNav();
    zona.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function marcar(p, k) {
    if (pausado) return;
    const e = est[p.id];
    if (e.opcion === k) return;
    e.opcion = k;
    e.historial.push([segundos(), k]);
    e.tiempo += (Date.now() - entrada) / 1000; entrada = Date.now();
    guardar(p);
    if (cfg.pasar_al_marcar && idx < preguntas.length - 1) setTimeout(() => ir(idx + 1), 350);
    else pintar();
  }

  function pintarNav() {
    const p = preguntas[idx];
    vaciar(navArea);
    for (const a of datos.areas) {
      const n = preguntas.filter((q) => q.area === a);
      const resp = n.filter((q) => est[q.id].opcion !== null).length;
      navArea.append(h('button', { clase: 'sim-areab' + (a === p.area ? ' act' : ''), onclick: () => ir(preguntas.indexOf(n[0])) },
        NOMBRE_AREA[a], h('small', {}, `${resp}/${n.length}`)));
    }
    vaciar(navNum);
    preguntas.forEach((q, i) => {
      if (q.area !== p.area) return;
      const e = est[q.id];
      navNum.append(h('button', { clase: 'sim-num' + (i === idx ? ' act' : '') + (e.opcion !== null ? ' resp' : '') + (e.duda ? ' duda' : ''),
        onclick: () => ir(i), 'aria-label': `Pregunta ${q.numero}` }, q.numero));
    });
  }

  function revisar() {
    salirDePregunta();
    const sin = preguntas.filter((q) => est[q.id].opcion === null);
    const dudas = preguntas.filter((q) => est[q.id].duda);
    const ver = (arr, t) => h('div', { clase: 'tarjeta', estilo: 'margin-bottom:12px' }, h('h3', { estilo: 'margin-top:0' }, `${t} (${arr.length})`),
      arr.length ? h('div', { clase: 'sim-nums' }, arr.map((q) => h('button', { clase: 'sim-num', onclick: () => { idx = preguntas.indexOf(q); pintar(); } },
        `${q.area} ${q.numero}`))) : h('p', { clase: 'nota' }, 'Ninguna.'));
    vaciar(zona).append(h('h2', {}, 'Revisión final de la sesión ' + datos.sesion), ver(sin, 'Sin responder'), ver(dudas, 'Marcadas para revisar'),
      h('div', { clase: 'acciones' },
        h('button', { clase: 'btn btn-borde', onclick: () => pintar() }, 'Volver a las preguntas'),
        h('button', { clase: 'btn btn-primario', onclick: terminar }, 'Terminar la sesión ' + datos.sesion)));
  }

  async function terminar() {
    const sin = preguntas.filter((q) => est[q.id].opcion === null).length;
    if (!await confirmar('Terminar la sesión', sin ? `Tienes ${sin} preguntas sin responder. Al terminar no podrás volver a esta sesión.` : 'Al terminar no podrás volver a esta sesión.', 'Terminar')) return;
    await Promise.all(preguntas.filter((q) => est[q.id].sucio).map(guardar));
    const t = await rpc('terminar_sesion', { p_intento: intento.id, p_segundos: segundos() });
    if (t.error) { avisar(t.error.message, 'error'); return; }
    terminado = true; limpiar();
    localStorage.removeItem(clave);
    if (t.data.estado === 'finalizado') { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); fin(raiz, alSalir); return; }
    vaciar(raiz).append(h('div', { clase: 'sim-portada' }, h('div', { clase: 'tarjeta', estilo: 'max-width:560px' },
      h('h1', {}, `Terminaste la sesión ${datos.sesion}`),
      h('p', {}, 'Cuando el examinador lo indique, continúa con la siguiente sesión.'),
      h('button', { clase: 'btn btn-primario', onclick: () => sesion(raiz, t.data, info, cfg, alSalir) }, `Empezar la sesión ${t.data.sesion_actual}`))));
  }

  // ---------- Control de la ventana ----------
  async function salio(tipo) {
    if (terminado || pausado || salidaInicio) return;
    salidaInicio = Date.now();
    const p = preguntas[idx];
    const r2 = await rpc('registrar_salida', { p_intento: intento.id, p_tipo: tipo, p_segundo: segundos(), p_duracion: 0, p_pregunta: p?.id || null });
    salidas += 1;
    if (r2.data === 'pausado') pausado = true;
  }
  async function volvio() {
    if (!salidaInicio) return;
    const dur = Math.max(1, Math.round((Date.now() - salidaInicio) / 1000));
    salidaInicio = null;
    const r3 = await rpc('cerrar_salida', { p_intento: intento.id, p_duracion: dur });
    if (r3.data === 'pausado' || pausado) { mostrarPausa(); return; }
    if (cfg.avisar_salidas) {
      mostrarCapa('Saliste de la ventana del simulacro',
        `La salida quedó registrada (${dur} s fuera). Llevas ${salidas} de ${cfg.max_salidas}. ${cfg.max_salidas - salidas <= 1 ? 'Con la próxima salida el simulacro se pausará.' : ''}`,
        h('button', { clase: 'btn btn-primario', onclick: () => { capa.hidden = true; } }, 'Continuar'));
    }
  }
  let blurT;
  const alVisibilidad = () => { if (document.hidden) salio('pestana'); else volvio(); };
  const alBlur = () => { blurT = setTimeout(() => { if (!document.hidden) salio('aplicacion'); }, 1500); };
  const alFocus = () => { clearTimeout(blurT); volvio(); };
  const alPantalla = () => { if (cfg.pantalla_completa && !document.fullscreenElement && !terminado) { salio('pantalla_completa'); setTimeout(volvio, 50); } };
  document.addEventListener('visibilitychange', alVisibilidad);
  window.addEventListener('blur', alBlur);
  window.addEventListener('focus', alFocus);
  document.addEventListener('fullscreenchange', alPantalla);

  function mostrarCapa(titulo, texto, ...botones) {
    vaciar(capa).append(h('div', { clase: 'dialogo' }, h('h2', {}, titulo), h('p', {}, texto), h('div', { clase: 'botones' }, botones)));
    capa.hidden = false;
  }
  function mostrarPausa() {
    pausado = true;
    mostrarCapa('Simulacro en pausa', `Saliste de la ventana ${salidas} veces. Avisa al examinador: la coordinación o el asesor deben reanudarlo. Esta pantalla se actualizará sola.`);
  }

  // Latido cada 15 s (y cada 5 s en pausa) para el monitoreo y para saber si ya fue reanudado
  let latT;
  async function latido() {
    if (terminado) return;
    const p = preguntas[idx];
    const l = await rpc('latido', { p_intento: intento.id, p_area: p.area, p_pregunta: p.numero, p_tiempo_total: segundos() });
    if (l.data === 'pausado' && !pausado) mostrarPausa();
    if (l.data === 'en_curso' && pausado) { pausado = false; salidas = 0; capa.hidden = true; avisar('La coordinación reanudó tu simulacro.'); entrada = Date.now(); }
    if (l.data === 'finalizado') { terminado = true; limpiar(); fin(raiz, alSalir); return; }
    latT = setTimeout(latido, pausado ? 5000 : 15000);
  }
  const relojT = setInterval(() => {
    const resta = Math.max(0, limite - Date.now());
    const hh = Math.floor(resta / 3600000), mm = Math.floor(resta / 60000) % 60, ss = Math.floor(resta / 1000) % 60;
    reloj.textContent = `⏱ ${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    reloj.classList.toggle('alerta', resta < 10 * 60000);
    const p = preguntas[idx];
    if (p) relojP.textContent = `Esta pregunta: ${Math.round(est[p.id].tiempo + (Date.now() - entrada) / 1000)} s`;
    if (resta === 0 && !terminado) { terminado = true; avisar('Se acabó el tiempo de la sesión.'); terminarPorTiempo(); }
  }, 1000);
  async function terminarPorTiempo() {
    salirDePregunta();
    const t = await rpc('terminar_sesion', { p_intento: intento.id, p_segundos: segundos() });
    limpiar();
    if (t.data?.estado === 'finalizado') fin(raiz, alSalir); else if (t.data) sesion(raiz, t.data, info, cfg, alSalir);
  }
  const alSalirPagina = () => { if (!terminado) salirDePregunta(); };
  window.addEventListener('pagehide', alSalirPagina);

  function limpiar() {
    clearInterval(relojT); clearTimeout(latT);
    document.removeEventListener('visibilitychange', alVisibilidad);
    window.removeEventListener('blur', alBlur);
    window.removeEventListener('focus', alFocus);
    document.removeEventListener('fullscreenchange', alPantalla);
    window.removeEventListener('pagehide', alSalirPagina);
  }

  vaciar(raiz).append(h('div', { clase: 'sim' },
    h('header', { clase: 'sim-top' }, h('img', { src: 'icons/marca.png', alt: '', width: '34' }),
      h('b', {}, info.nombre), h('span', { clase: 'nota' }, `Sesión ${datos.sesion}`), reloj),
    h('aside', { clase: 'sim-nav' }, navArea,
      h('button', { clase: 'btn btn-borde btn-chico sim-vernums', onclick: (ev) => ev.target.closest('.sim-nav').classList.toggle('abierta') }, 'Ver todas las preguntas'),
      navNum,
      h('p', { clase: 'nota' }, h('span', { clase: 'sim-num resp' }, ' '), ' respondida  ', h('span', { clase: 'sim-num duda' }, ' '), ' por revisar'),
      h('button', { clase: 'btn btn-borde btn-bloque', onclick: revisar }, 'Revisar y terminar')),
    zona, capa));
  pintar();
  latido();
  if (pausado) mostrarPausa();
}

function fin(raiz, alSalir) {
  vaciar(raiz).append(h('div', { clase: 'sim-portada' }, h('div', { clase: 'tarjeta', estilo: 'max-width:560px;text-align:center' },
    h('img', { src: 'icons/marca.png', alt: '', width: '64' }),
    h('h1', {}, '¡Terminaste el simulacro!'),
    h('p', {}, 'Tus respuestas quedaron guardadas. Verás tus resultados cuando la coordinación los publique.'),
    h('button', { clase: 'btn btn-primario', onclick: alSalir }, 'Salir'))));
}
