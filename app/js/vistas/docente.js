// Perfil del docente: hoy, programación, asistencia (lista y QR), dinámicas con vista para el televisor,
// presentar preguntas, monedas y reconocimientos
import { h, vaciar, avisar, confirmar, numero } from '../ui.js';
import { tabla, rpc } from '../supa.js';

const AREA = { LC: 'Lectura Crítica', MA: 'Matemáticas', SC: 'Sociales y Ciudadanas', CN: 'Ciencias Naturales', IN: 'Inglés' };
const hoyISO = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
const fechaCorta = (f) => new Date(f + 'T12:00').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });

async function misClases(sesion, opciones = {}) {
  let q = tabla('clases').select('id, numero, isla, area, tema, actividad, fecha, hora_inicio, hora_fin, estado, lugar, grupo_id, grupos(nombre, colegios(nombre))')
    .order('fecha', { ascending: opciones.asc !== false });
  if (sesion.rol === 'docente') q = q.eq('docente_id', sesion.id);
  if (opciones.desde) q = q.gte('fecha', opciones.desde);
  if (opciones.hasta) q = q.lte('fecha', opciones.hasta);
  if (opciones.limite) q = q.limit(opciones.limite);
  const { data } = await q;
  return data || [];
}
const nombreClase = (c) => `${fechaCorta(c.fecha)} · ${c.grupos?.colegios?.nombre || ''} ${c.grupos?.nombre || ''} · ${AREA[c.area] || 'Sin área'} · Clase ${c.numero}`;

async function selectorClase(cont, sesion, alElegir, etiqueta = 'Clase') {
  const hace = new Date(Date.now() - 21 * 86400000).toISOString().slice(0, 10);
  const clases = await misClases(sesion, { desde: hace, limite: 40 });
  if (!clases.length) { cont.append(h('div', { clase: 'proximo' }, 'No tiene clases asignadas en estas fechas.')); return null; }
  const hoy = hoyISO();
  const inicial = clases.find((c) => c.fecha >= hoy) || clases[clases.length - 1];
  const sel = h('select', {}, clases.map((c) => h('option', { value: c.id, selected: c === inicial }, nombreClase(c))));
  const zona = h('div');
  sel.addEventListener('change', () => { vaciar(zona); alElegir(zona, clases.find((c) => c.id === sel.value)); });
  cont.append(h('div', { clase: 'filtros' }, h('div', { clase: 'campo', estilo: 'flex:1;min-width:300px' }, h('label', {}, etiqueta), sel)), zona);
  alElegir(zona, inicial);
  return sel;
}

async function estudiantesDe(grupoId) {
  const { data } = await tabla('grupo_estudiantes').select('estudiante_id, perfiles(nombres, apellidos, alias)').eq('grupo_id', grupoId).eq('activo', true);
  return (data || []).map((x) => ({ id: x.estudiante_id, nombre: `${x.perfiles?.nombres || ''} ${x.perfiles?.apellidos || ''}`.trim(), alias: x.perfiles?.alias }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

// ---------------- Hoy ----------------
export async function seccionHoy(cont, sesion, nav) {
  cont.append(h('h1', {}, 'Hoy'), h('p', { clase: 'intro' }, 'Sus próximas clases. La coordinación asigna el área, el tema y las preguntas de cada clase.'));
  const clases = await misClases(sesion, { desde: hoyISO(), limite: 6 });
  if (!clases.length) { cont.append(h('div', { clase: 'proximo' }, 'No tiene clases próximas.')); return; }
  const ids = clases.map((c) => c.id);
  const { data: preg } = await tabla('preguntas_clase').select('clase_id').in('clase_id', ids);
  const cuenta = {}; (preg || []).forEach((p) => { cuenta[p.clase_id] = (cuenta[p.clase_id] || 0) + 1; });
  cont.append(h('div', { clase: 'rejilla' }, clases.map((c) => h('div', { clase: 'tarjeta' + (c.fecha === hoyISO() ? ' hoy' : '') },
    h('div', { clase: 'nota' }, `${fechaCorta(c.fecha)} · ${c.hora_inicio?.slice(0, 5) || ''}–${c.hora_fin?.slice(0, 5) || ''}`),
    h('h3', { estilo: 'margin:4px 0' }, `${AREA[c.area] || 'Área por asignar'} · Clase ${c.numero}`),
    h('div', {}, c.tema || ''), h('div', { clase: 'nota' }, `${c.grupos?.colegios?.nombre || ''} · ${c.grupos?.nombre || ''} · ${c.lugar || ''}`),
    h('div', { clase: 'nota' }, `${cuenta[c.id] || 0} preguntas asignadas · Dinámica sugerida: ${c.actividad || '—'}`),
    h('div', { clase: 'acciones', estilo: 'margin-top:10px' },
      h('button', { clase: 'btn btn-primario btn-chico', onclick: () => nav.ir('Asistencia') }, 'Asistencia'),
      h('button', { clase: 'btn btn-lima btn-chico', onclick: () => nav.ir('Dinámicas') }, 'Dinámica'),
      h('button', { clase: 'btn btn-borde btn-chico', onclick: () => nav.ir('Presentar preguntas') }, 'Presentar'),
      c.estado !== 'dictada' ? h('button', { clase: 'btn btn-borde btn-chico', onclick: async () => {
        if (!await confirmar('Finalizar clase', 'La clase quedará como dictada y contará para su nómina.', 'Finalizar')) return;
        const r = await rpc('finalizar_clase', { p_clase: c.id }); avisar(r.error ? r.error.message : 'Clase finalizada.', r.error ? 'error' : '');
      } }, 'Finalizar clase') : h('span', { clase: 'chip lima' }, 'Dictada'))))));
}

// ---------------- Programación ----------------
export async function seccionProgramacion(cont, sesion) {
  cont.append(h('h1', {}, 'Programación'), h('p', { clase: 'intro' }, 'Todas sus clases del curso.'));
  const clases = await misClases(sesion, {});
  cont.append(h('div', { clase: 'tabla-cont' }, h('table', {}, h('thead', {}, h('tr', {}, ['Fecha', 'Hora', 'Colegio y grupo', 'Isla', 'Clase', 'Área', 'Tema', 'Estado'].map((t) => h('th', {}, t)))),
    h('tbody', {}, clases.map((c) => h('tr', {}, h('td', {}, fechaCorta(c.fecha)), h('td', {}, c.hora_inicio?.slice(0, 5) || ''), h('td', {}, `${c.grupos?.colegios?.nombre || ''} ${c.grupos?.nombre || ''}`),
      h('td', {}, c.isla), h('td', {}, c.numero), h('td', {}, AREA[c.area] || '—'), h('td', {}, c.tema || ''), h('td', {}, h('span', { clase: 'chip' + (c.estado === 'dictada' ? ' lima' : '') }, c.estado))))))));
}

// ---------------- Asistencia ----------------
export async function seccionAsistencia(cont, sesion) {
  cont.append(h('h1', {}, 'Asistencia'), h('p', { clase: 'intro' }, 'Llame a lista o proyecte el QR: cambia cada 20 segundos y solo sirve durante la clase.'));
  let qrT;
  await selectorClase(cont, sesion, async (zona, c) => {
    clearInterval(qrT);
    const [est, { data: asis }] = await Promise.all([estudiantesDe(c.grupo_id), tabla('asistencia').select('estudiante_id, estado, metodo').eq('clase_id', c.id)]);
    const estado = Object.fromEntries((asis || []).map((a) => [a.estudiante_id, a]));
    const lienzo = h('canvas', { width: '220', height: '220', 'aria-label': 'Código QR de asistencia' });
    const token = h('div', { clase: 'qr-token' });
    const resumen = h('p', { clase: 'nota' });
    const pintarResumen = () => {
      const v = Object.values(estado);
      resumen.textContent = `Presentes ${v.filter((x) => x.estado === 'presente').length} · Tarde ${v.filter((x) => x.estado === 'tarde').length} · Ausentes ${v.filter((x) => x.estado === 'ausente').length} · Sin registro ${est.length - v.length}`;
    };
    async function refrescarQR() {
      const r = await rpc('qr_clase', { p_clase: c.id });
      if (r.error) { token.textContent = r.error.message; return; }
      token.textContent = r.data.token;
      const { default: QR } = await import('https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm');
      QR.toCanvas(lienzo, `${location.origin}${location.pathname}?qr=${r.data.token}`, { width: 220, margin: 1, color: { dark: '#3C1675' } });
    }
    const filas = est.map((e) => {
      const fila = h('tr', {});
      const pintar = () => {
        vaciar(fila).append(h('td', {}, h('b', {}, e.nombre)), h('td', {}, estado[e.id]?.metodo === 'qr' ? h('span', { clase: 'chip' }, 'QR') : ''),
          h('td', {}, h('div', { clase: 'acciones' }, [['presente', 'Presente'], ['tarde', 'Tarde'], ['ausente', 'Ausente']].map(([k, t]) => h('button', {
            clase: 'btn btn-chico ' + (estado[e.id]?.estado === k ? 'btn-primario' : 'btn-borde'), onclick: async () => {
              const { error } = await tabla('asistencia').upsert({ clase_id: c.id, estudiante_id: e.id, estado: k, metodo: 'lista' }, { onConflict: 'clase_id,estudiante_id' });
              if (error) { avisar(error.message, 'error'); return; }
              estado[e.id] = { estado: k, metodo: 'lista' }; pintar(); pintarResumen();
            } }, t)))));
      };
      pintar();
      return fila;
    });
    pintarResumen();
    zona.append(h('div', { clase: 'dos-col', estilo: 'grid-template-columns:2fr 1fr' },
      h('div', {}, resumen, h('div', { clase: 'tabla-cont' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Estudiante'), h('th', {}, ''), h('th', {}, 'Asistencia'))), h('tbody', {}, filas)))),
      h('div', { clase: 'tarjeta', estilo: 'text-align:center' }, h('h3', { estilo: 'margin-top:0' }, 'QR de la clase'), lienzo, token,
        h('p', { clase: 'nota' }, 'Los estudiantes lo escanean con la cámara o escriben el código en «Mi isla».'),
        h('button', { clase: 'btn btn-borde btn-chico', onclick: () => lienzo.requestFullscreen?.() }, 'Pantalla completa'))));
    refrescarQR();
    qrT = setInterval(() => { if (!document.body.contains(lienzo)) { clearInterval(qrT); return; } refrescarQR(); }, 20000);
  });
}

// ---------------- Presentar preguntas ----------------
export async function seccionPresentar(cont, sesion) {
  cont.append(h('h1', {}, 'Presentar preguntas'), h('p', { clase: 'intro' }, 'Diapositivas con cronómetro. «Mostrar respuesta» resalta la correcta, sin justificación.'));
  await selectorClase(cont, sesion, async (zona, c) => {
    const { data: qs } = await tabla('preguntas_clase').select('*').eq('clase_id', c.id).order('orden');
    if (!qs?.length) { zona.append(h('div', { clase: 'proximo' }, 'La coordinación aún no asigna preguntas a esta clase.')); return; }
    let i = 0; let ver = false; let t0 = Date.now();
    const caja = h('div', { clase: 'diapo' });
    const reloj = h('span', { clase: 'chip' });
    const tic = setInterval(() => { if (!document.body.contains(caja)) { clearInterval(tic); return; } reloj.textContent = `⏱ ${Math.floor((Date.now() - t0) / 1000)} s`; }, 1000);
    const pintar = () => {
      const q = qs[i];
      vaciar(caja).append(h('div', { clase: 'sim-cab' }, h('span', { clase: 'chip' }, AREA[q.area] || ''), h('b', {}, `${i + 1} de ${qs.length}`), reloj),
        q.contexto ? h('div', { clase: 'sim-ctx' }, q.contexto) : '', h('p', { clase: 'diapo-enun' }, q.enunciado),
        h('div', { clase: 'juego-ops' }, (q.opciones || []).map((o, k) => h('div', { clase: `juego-op c${k}` + (ver && k === q.clave ? ' correcta' : ver ? ' apagada' : '') }, h('b', {}, 'ABCD'[k]), ' ', o))),
        h('div', { clase: 'sim-pie' },
          h('button', { clase: 'btn btn-borde', disabled: i === 0, onclick: () => { i--; ver = false; t0 = Date.now(); pintar(); } }, '← Anterior'),
          h('button', { clase: 'btn btn-lima', onclick: () => { ver = !ver; pintar(); } }, ver ? 'Ocultar respuesta' : 'Mostrar respuesta'),
          h('button', { clase: 'btn btn-primario', disabled: i === qs.length - 1, onclick: () => { i++; ver = false; t0 = Date.now(); pintar(); } }, 'Siguiente →')));
    };
    pintar();
    zona.append(h('button', { clase: 'btn btn-borde btn-chico', estilo: 'margin-bottom:10px', onclick: () => caja.requestFullscreen?.() }, 'Proyectar en pantalla completa'), caja);
  });
}

// ---------------- Monedas y reconocimientos ----------------
export async function seccionReconocimientos(cont, sesion) {
  cont.append(h('h1', {}, 'Monedas y reconocimientos'), h('p', { clase: 'intro' }, 'Las monedas solo suman. Tope: 30 monedas por estudiante en cada clase. Quedan registradas con su nombre y llegan a los Logros del estudiante.'));
  await selectorClase(cont, sesion, async (zona, c) => {
    const [est, { data: dados }] = await Promise.all([estudiantesDe(c.grupo_id), tabla('reconocimientos').select('estudiante_id, monedas, titulo').eq('clase_id', c.id)]);
    const suma = {}; (dados || []).forEach((d) => { suma[d.estudiante_id] = (suma[d.estudiante_id] || 0) + d.monedas; });
    const titulo = h('select', {}, ['Buena actitud', 'Participación destacada', 'Trabajo en equipo', 'Mejor pregunta de la clase', 'Puntualidad', 'Ayudó a un compañero'].map((t) => h('option', {}, t)));
    const fila = (e) => {
      const celda = h('td', {}, `${suma[e.id] || 0} / 30`);
      const botones = [0, 5, 10, 20].map((m) => h('button', {
        clase: 'btn btn-chico ' + (m ? 'btn-lima' : 'btn-borde'),
        disabled: (suma[e.id] || 0) + m > 30,
        onclick: async () => {
          const r = await rpc('reconocer', { p_estudiante: e.id, p_clase: c.id, p_titulo: titulo.value, p_monedas: m, p_mensaje: null });
          if (r.error) { avisar(r.error.message, 'error'); return; }
          suma[e.id] = (suma[e.id] || 0) + m;
          celda.textContent = `${suma[e.id]} / 30`;
          avisar(`${titulo.value}${m ? ` · +${m} monedas` : ''} para ${e.nombre}`);
        },
      }, m ? `+${m}` : 'Solo reconocer'));
      return h('tr', {}, h('td', {}, h('b', {}, e.nombre)), celda, h('td', {}, h('div', { clase: 'acciones' }, botones)));
    };
    zona.append(
      h('div', { clase: 'filtros' }, h('div', { clase: 'campo' }, h('label', {}, 'Reconocimiento'), titulo)),
      h('div', { clase: 'tabla-cont' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Estudiante', 'Monedas en esta clase', 'Dar'].map((t) => h('th', {}, t)))),
        h('tbody', {}, est.map(fila)))));
  });
}

// ---------------- Dinámicas (control del docente y vista para el televisor) ----------------
export async function seccionDinamicas(cont, sesion) {
  cont.append(h('h1', {}, 'Dinámicas'), h('p', { clase: 'intro' }, 'Elija la clase y el juego. Los estudiantes entran desde «Plaza de juegos» con el código. Proyecte esta pantalla en el televisor.'));
  await selectorClase(cont, sesion, async (zona, c) => {
    const { count } = await tabla('preguntas_clase').select('id', { count: 'exact', head: true }).eq('clase_id', c.id);
    if (!count) { zona.append(h('div', { clase: 'proximo' }, 'La coordinación aún no asigna preguntas a esta clase.')); return; }
    const juego = h('select', {}, h('option', { value: 'arena' }, 'Arena del Saber (individual)'), h('option', { value: 'jefe' }, 'Jefe de la Isla (cooperativo)'));
    const tiempo = h('select', {}, [20, 30, 40, 60, 90].map((s) => h('option', { value: s, selected: s === 30 }, `${s} segundos`)));
    zona.append(h('div', { clase: 'tarjeta', estilo: 'max-width:560px' }, h('p', {}, `${count} preguntas asignadas a esta clase.`),
      h('div', { clase: 'filtros' }, h('div', { clase: 'campo' }, h('label', {}, 'Juego'), juego), h('div', { clase: 'campo' }, h('label', {}, 'Tiempo por pregunta'), tiempo)),
      h('p', { clase: 'nota' }, 'Parqués, Tribunal, Rosco y Expedición se habilitan en una próxima entrega.'),
      h('button', { clase: 'btn btn-lima', onclick: async () => {
        const r = await rpc('crear_dinamica', { p_clase: c.id, p_juego: juego.value, p_modo: 'individual', p_config: { tiempo_s: Number(tiempo.value) } });
        if (r.error) { avisar(r.error.message, 'error'); return; }
        tv(cont, r.data);
      } }, 'Abrir la sala')));
  }, 'Clase');
}

async function tv(cont, d) {
  const caja = h('div', { clase: 'tv' });
  vaciar(cont).append(h('div', { clase: 'acciones', estilo: 'margin-bottom:8px' }, h('button', { clase: 'btn btn-borde btn-chico', onclick: () => caja.requestFullscreen?.() }, 'Pantalla completa del televisor')), caja);
  let fase = 'sala'; let idx = 0; let timer;
  const total = d.preguntas.length;
  const aciertos = [];
  async function pintar() {
    clearTimeout(timer);
    if (!document.body.contains(caja)) return;
    vaciar(caja);
    const titulo = d.juego === 'arena' ? 'Arena del Saber' : 'Jefe de la Isla';
    if (fase === 'sala') {
      const { data: ps } = await tabla('dinamica_participantes').select('alias').eq('dinamica_id', d.id);
      caja.append(h('div', { clase: 'tv-cab' }, h('h2', {}, titulo), h('div', { clase: 'tv-codigo' }, 'Código: ', h('b', {}, d.codigo))),
        h('p', {}, 'Entren a la app › Plaza de juegos y escriban el código.'),
        h('div', { clase: 'tv-alias' }, (ps || []).map((p) => h('span', { clase: 'chip lima' }, p.alias))),
        h('p', { clase: 'nota' }, `${(ps || []).length} conectados`),
        h('button', { clase: 'btn btn-lima', disabled: !(ps || []).length, onclick: async () => { await rpc('avanzar_dinamica', { p_dinamica: d.id, p_fase: 'pregunta', p_idx: 0 }); fase = 'pregunta'; idx = 0; pintar(); } }, 'Comenzar'));
      timer = setTimeout(pintar, 2500);
      return;
    }
    const { data: q } = await rpc('pregunta_dinamica', { p_dinamica: d.id });
    caja.append(h('div', { clase: 'tv-cab' }, h('h2', {}, titulo), h('span', { clase: 'chip' }, `Pregunta ${idx + 1} de ${total}`)));
    caja.append(h('p', { clase: 'tv-enun' }, q?.enunciado || ''));
    if (fase === 'pregunta') {
      const resta = Math.max(0, Math.round(((new Date(q.inicio)).getTime() + q.tiempo_s * 1000 - Date.now()) / 1000));
      const { count } = await tabla('dinamica_respuestas').select('estudiante_id', { count: 'exact', head: true }).eq('dinamica_id', d.id).eq('pregunta_idx', idx);
      caja.append(h('div', { clase: 'juego-ops' }, (q.opciones || []).map((o, k) => h('div', { clase: `juego-op c${k}` }, h('b', {}, 'ABCD'[k]), ' ', o))),
        h('div', { clase: 'tv-pie' }, h('span', { clase: 'tv-reloj' }, `${resta} s`), h('span', {}, `${count || 0} respuestas`),
          h('button', { clase: 'btn btn-lima', onclick: async () => { await rpc('avanzar_dinamica', { p_dinamica: d.id, p_fase: 'distribucion', p_idx: null }); fase = 'distribucion'; pintar(); } }, 'Ver distribución')));
      if (resta > 0) timer = setTimeout(pintar, 1000);
      return;
    }
    const { data: dist } = await rpc('distribucion_dinamica', { p_dinamica: d.id });
    const tot = (dist || []).reduce((s, x) => s + Number(x.respuestas), 0) || 1;
    caja.append(h('div', { clase: 'juego-ops' }, (q.opciones || []).map((o, k) => {
      const n = Number((dist || []).find((x) => x.opcion === k)?.respuestas || 0);
      return h('div', { clase: `juego-op c${k}` + (fase !== 'distribucion' && k === q.clave ? ' correcta' : fase !== 'distribucion' ? ' apagada' : '') },
        h('b', {}, 'ABCD'[k]), ' ', o, h('div', { clase: 'barra' }, h('span', { estilo: `width:${100 * n / tot}%;background:#fff` })), h('small', {}, `${n} (${Math.round(100 * n / tot)}%)`));
    })));
    if (fase === 'distribucion') {
      caja.append(h('div', { clase: 'tv-pie' }, h('button', { clase: 'btn btn-lima', onclick: async () => { await rpc('avanzar_dinamica', { p_dinamica: d.id, p_fase: 'revelada', p_idx: null }); fase = 'revelada'; pintar(); } }, 'Revelar la respuesta')));
      return;
    }
    if (q.clave != null) aciertos[idx] = Number((dist || []).find((x) => x.opcion === q.clave)?.respuestas || 0) / tot;
    if (q.explicacion) caja.append(h('p', { clase: 'nota', estilo: 'color:#eee' }, q.explicacion));
    if (fase === 'posiciones') {
      const { data: pos } = await rpc('posiciones_dinamica', { p_dinamica: d.id, p_top: 5 });
      vaciar(caja).append(h('h2', {}, d.juego === 'jefe' ? 'Aporte del grupo' : 'Tabla de posiciones'),
        d.juego === 'jefe' ? h('p', {}, `Acierto del grupo en esta pregunta: ${Math.round(100 * (aciertos[idx] || 0))}%`)
          : h('ol', { clase: 'tv-pos' }, (pos || []).map((p) => h('li', {}, h('b', {}, p.alias), ` · ${numero(p.puntaje)}`))));
    }
    const ultima = idx >= total - 1;
    caja.append(h('div', { clase: 'tv-pie' },
      fase === 'revelada' ? h('button', { clase: 'btn btn-borde', onclick: async () => { await rpc('avanzar_dinamica', { p_dinamica: d.id, p_fase: 'posiciones', p_idx: null }); fase = 'posiciones'; pintar(); } }, d.juego === 'jefe' ? 'Ver aporte' : 'Posiciones') : '',
      ultima ? h('button', { clase: 'btn btn-lima', onclick: terminar }, 'Terminar la dinámica')
        : h('button', { clase: 'btn btn-lima', onclick: async () => { idx++; await rpc('avanzar_dinamica', { p_dinamica: d.id, p_fase: 'pregunta', p_idx: idx }); fase = 'pregunta'; pintar(); } }, 'Siguiente pregunta')));
  }
  async function terminar() {
    const prom = aciertos.filter((x) => x != null);
    const gano = d.juego === 'jefe' ? (prom.length ? prom.reduce((s, x) => s + x, 0) / prom.length >= 0.6 : false) : null;
    const r = await rpc('terminar_dinamica', { p_dinamica: d.id, p_gano: gano });
    if (r.error) { avisar(r.error.message, 'error'); return; }
    const [{ data: pos }, { data: inf }] = await Promise.all([rpc('posiciones_dinamica', { p_dinamica: d.id, p_top: 3 }), tabla('v_informe_dinamica').select('*').eq('dinamica_id', d.id).order('pregunta_idx')]);
    vaciar(caja).append(h('h2', {}, d.juego === 'jefe' ? (gano ? '¡El grupo derrotó al guardián!' : 'El guardián resistió esta vez') : 'Podio'),
      d.juego === 'arena' ? h('div', { clase: 'tv-podio' }, (pos || []).map((p, k) => h('div', { clase: 'escalon e' + k }, h('b', {}, p.alias), h('div', {}, numero(p.puntaje))))) : '',
      h('p', {}, 'Monedas y XP entregados. Las preguntas falladas quedaron como misiones de refuerzo.'));
    cont.append(h('h3', {}, 'Informe para el docente'), h('div', { clase: 'tabla-cont' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Pregunta', 'Área', 'Competencia', 'Respondieron', 'Acierto'].map((t) => h('th', {}, t)))),
      h('tbody', {}, (inf || []).map((x) => h('tr', {}, h('td', {}, `${x.pregunta_idx + 1}. ${x.enunciado}`), h('td', {}, AREA[x.area] || ''), h('td', {}, x.competencia || ''),
        h('td', {}, `${x.respondieron}/${x.participantes}`), h('td', {}, `${x.pct_acierto ?? 0}%`)))))));
  }
  pintar();
}
