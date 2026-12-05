// Perfil del estudiante: mi isla, logros, avatar, Hangar, Plaza de juegos (dinámicas y misiones)
import { h, vaciar, avisar, confirmar, fechaHora, numero } from '../ui.js';
import { tabla, rpc, sb } from '../supa.js';
import { avatarSVG, PIELES, PELOS, ROPAS, PEINADOS } from '../avatar.js';
import { dibujarBloques } from '../bloques.js';

const AREA = { LC: 'Lectura Crítica', MA: 'Matemáticas', SC: 'Sociales', CN: 'Ciencias', IN: 'Inglés' };
const COLOR_AREA = { LC: '#5B2BA8', MA: '#1E88E5', SC: '#F4511E', CN: '#43A047', IN: '#8E24AA' };
const BIOMA = ['Tropical', 'Bosque', 'Desierto', 'Nieve', 'Volcán'];
const RAZAS = { magos: ['Magos', 'Ciencias Naturales', 'Elimina una opción'], forjadores: ['Forjadores', 'Matemáticas', 'Tiempo extra'],
  oraculos: ['Oráculos', 'Lectura Crítica', 'Ve una pista'], guardianes: ['Guardianes', 'Sociales y Ciudadanas', 'Por definir'], navegantes: ['Navegantes', 'Inglés', 'Por definir'] };
const ASIS = { presente: ['Asististe', '#2E7D32'], tarde: ['Llegaste tarde', '#B26A00'], ausente: ['Inasistencia', '#C62828'] };

async function miJuego(id) {
  const { data } = await tabla('v_mi_juego').select('*').eq('perfil_id', id).maybeSingle();
  return data || { monedas: 0, xp: 0, nivel: 1, raza: 'aprendiz', avatar: {}, xp_en_nivel: 0, xp_por_nivel: 250, insignias: 0, misiones_pendientes: 0 };
}
function cabeceraJuego(j) {
  return h('div', { clase: 'tarjeta juego-cab' }, avatarSVG(j.avatar, j.raza, 70),
    h('div', { estilo: 'flex:1' }, h('b', {}, `Nivel ${j.nivel}`), h('div', { clase: 'barra' }, h('span', { estilo: `width:${100 * j.xp_en_nivel / j.xp_por_nivel}%;background:#ABFF04` })),
      h('div', { clase: 'nota' }, `${numero(j.xp)} XP · ${RAZAS[j.raza]?.[0] || 'Aprendiz'}`)),
    h('div', { clase: 'monedas' }, '🪙 ', numero(j.monedas)));
}

// ---------------- Mi isla ----------------
export async function seccionIsla(cont, sesion) {
  let est = sesion.id; let titulo = 'Mi isla';
  if (sesion.rol === 'padre') {
    const { data: hijos } = await rpc('mis_hijos');
    if (!hijos?.length) { cont.append(h('h1', {}, 'Asistencia y programa'), h('div', { clase: 'proximo' }, 'No hay estudiantes asociados a su cuenta.')); return; }
    est = hijos[0].id; titulo = `Asistencia y programa de ${hijos[0].nombre}`;
  }
  const [j, { data, error }] = await Promise.all([miJuego(est), rpc('mi_isla', { p_estudiante: est })]);
  cont.append(h('h1', {}, titulo), cabeceraJuego(j));
  if (error || !data?.grupo) { cont.append(h('div', { clase: 'proximo', estilo: 'margin-top:14px' }, 'Aún no estás inscrito en un grupo.')); return; }
  cont.append(h('p', { clase: 'intro', estilo: 'margin-top:10px' }, `${data.grupo.colegio} · Grupo ${data.grupo.nombre}`));
  const islas = data.islas;
  let actual = islas.findIndex((i) => !i.bloqueada && !i.trofeo); if (actual < 0) actual = 0;
  const detalle = h('div');
  const mapa = h('div', { clase: 'archipielago' });
  const pintar = () => {
    vaciar(mapa);
    islas.forEach((i, k) => mapa.append(h('button', { clase: `isla b${k} ${k === actual ? 'act' : ''} ${i.bloqueada ? 'bloq' : ''}`, onclick: () => { actual = k; pintar(); } },
      h('b', {}, `Isla ${i.isla}`), h('small', {}, BIOMA[k]),
      i.trofeo ? h('span', { clase: 'trofeo ' + i.trofeo }, '🏆 ' + i.trofeo) : i.bloqueada ? h('span', { clase: 'nota' }, '🔒 Bloqueada') : null)));
    const i = islas[actual];
    vaciar(detalle);
    if (i.bloqueada) { detalle.append(h('div', { clase: 'proximo' }, h('b', {}, `Isla ${i.isla} bloqueada`), h('p', {}, i.motivo || ''), i.abre_el ? h('p', {}, 'Se habilita el ' + new Date(i.abre_el + 'T12:00').toLocaleDateString('es-CO', { dateStyle: 'long' })) : null)); return; }
    detalle.append(h('div', { clase: 'clases' }, i.clases.map((c) => {
      const a = ASIS[c.asistencia];
      return h('div', { clase: 'clase-item', estilo: `border-left-color:${COLOR_AREA[c.area] || '#ccc'}` },
        h('div', {}, h('b', {}, `Clase ${c.numero} · ${AREA[c.area] || ''}`), h('div', {}, c.tema || ''),
          h('div', { clase: 'nota' }, `${new Date(c.fecha + 'T12:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })} · ${c.hora ? c.hora.slice(0, 5) : ''} · ${c.lugar || ''}${c.docente ? ' · ' + c.docente : ''}`),
          c.actividad ? h('div', { clase: 'nota' }, 'Dinámica: ' + c.actividad) : null),
        a ? h('span', { clase: 'chip', estilo: `background:${a[1]}1A;color:${a[1]}` }, a[0]) : h('span', { clase: 'chip' }, c.estado === 'dictada' ? 'Sin registro' : 'Próxima'));
    })));
  };
  pintar();
  const cod = h('input', { placeholder: 'Código del QR', maxlength: '8', estilo: 'text-transform:uppercase' });
  if (sesion.rol !== 'estudiante') { cont.append(mapa, detalle); return; }
  cont.append(mapa, detalle, h('div', { clase: 'tarjeta', estilo: 'margin-top:14px;max-width:460px' },
    h('h3', { estilo: 'margin-top:0' }, 'Registrar mi asistencia'),
    h('p', { clase: 'nota' }, 'Escanea con la cámara el QR que proyecta tu docente, o escribe el código que aparece debajo del QR.'),
    h('div', { clase: 'acciones' }, cod, h('button', { clase: 'btn btn-primario', onclick: async () => {
      const r = await rpc('asistencia_qr', { p_token: cod.value });
      avisar(r.error ? r.error.message : r.data, r.error ? 'error' : '');
    } }, 'Registrar'))));
}

// ---------------- Logros ----------------
export async function seccionLogros(cont, sesion) {
  const [j, { data: ins }, { data: mis }, { data: recs }, { data: movs }] = await Promise.all([
    miJuego(sesion.id), tabla('insignias').select('*').order('orden'), tabla('logros').select('*').eq('perfil_id', sesion.id),
    tabla('reconocimientos').select('titulo, mensaje, monedas, created_at').eq('estudiante_id', sesion.id).order('created_at', { ascending: false }).limit(20),
    tabla('movimientos_monedas').select('cantidad, fuente, detalle, created_at').eq('perfil_id', sesion.id).order('created_at', { ascending: false }).limit(15)]);
  const tengo = Object.fromEntries((mis || []).map((l) => [l.insignia_codigo, l]));
  cont.append(h('h1', {}, 'Logros'), cabeceraJuego(j),
    h('p', { clase: 'intro', estilo: 'margin-top:10px' }, `Tienes ${Object.keys(tengo).length} de ${(ins || []).length} insignias. Tus logros son privados: tú decides cuáles mostrar (siempre con tu alias).`));
  const CAT = { simulacros: 'Simulacros', asistencia: 'Asistencia', dinamicas: 'Dinámicas', mejora: 'Mejora', raza: 'Raza', equipo: 'Equipo' };
  for (const [c, n] of Object.entries(CAT)) {
    cont.append(h('h3', {}, n), h('div', { clase: 'rejilla' }, (ins || []).filter((i) => i.categoria === c).map((i) => {
      const l = tengo[i.codigo];
      return h('div', { clase: 'tarjeta insignia' + (l ? ' ganada ' + i.nivel : '') },
        h('div', { clase: 'medalla' }, l ? '🏅' : '🔒'), h('b', {}, i.nombre), h('div', { clase: 'nota' }, i.descripcion),
        l ? h('label', { clase: 'nota' }, h('input', { type: 'checkbox', checked: l.mostrar, onchange: async (e) => {
          const { error } = await tabla('logros').update({ mostrar: e.target.checked }).eq('id', l.id);
          if (error) avisar(error.message, 'error');
        } }), ' Mostrar con mi alias') : h('div', { clase: 'nota' }, `+${i.xp} XP`));
    })));
  }
  cont.append(h('div', { clase: 'dos-col' },
    h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Reconocimientos de tus docentes'),
      (recs || []).length ? recs.map((r) => h('div', { clase: 'fila-mov' }, h('span', {}, '⭐ ' + r.titulo), h('b', {}, r.monedas ? `+${r.monedas} 🪙` : ''), h('small', {}, fechaHora(r.created_at)))) : h('p', { clase: 'nota' }, 'Aún no tienes reconocimientos.')),
    h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Últimos movimientos de monedas'),
      (movs || []).map((m) => h('div', { clase: 'fila-mov' }, h('span', {}, m.detalle || m.fuente), h('b', { estilo: m.cantidad < 0 ? 'color:#C62828' : 'color:#2E7D32' }, (m.cantidad > 0 ? '+' : '') + m.cantidad), h('small', {}, fechaHora(m.created_at)))))));
}

// ---------------- Mi avatar (y raza) ----------------
export async function seccionAvatar(cont, sesion) {
  const [j, { data: inv }, { data: items }] = await Promise.all([miJuego(sesion.id), tabla('inventario').select('item_codigo').eq('perfil_id', sesion.id), tabla('items').select('*').order('orden')]);
  cont.append(h('h1', {}, 'Mi avatar'));
  if (sesion.rol === 'estudiante' && j.raza === 'aprendiz') {
    const { data: s0 } = await rpc('raza_sugerida');
    const sug = typeof s0 === 'string' && RAZAS[s0] ? s0 : null;
    cont.append(h('div', { clase: 'tarjeta', estilo: 'margin-bottom:14px' }, h('h3', { estilo: 'margin-top:0' }, 'Elige tu raza'),
      h('p', { clase: 'nota' }, sug ? `Te sugerimos ${RAZAS[sug][0]}, por tu mejor prueba (${RAZAS[sug][1]}). Puedes elegir cualquiera; la raza es fija y evoluciona.` : 'Podrás elegir tu raza cuando tengas el resultado de tu primer simulacro.'),
      sug ? h('div', { clase: 'rejilla' }, Object.entries(RAZAS).map(([k, [n, a, p]]) => h('button', { clase: 'tarjeta', estilo: k === sug ? 'border:2px solid #3C1675;cursor:pointer' : 'cursor:pointer', onclick: async () => {
        if (!await confirmar('Elegir raza', `¿Elegir ${n}? No se puede cambiar después.`, 'Elegir')) return;
        const r = await rpc('elegir_raza', { p_raza: k }); if (r.error) avisar(r.error.message, 'error'); else { avisar(`¡Ahora eres de los ${n}!`); vaciar(cont); seccionAvatar(cont, sesion); }
      } }, avatarSVG(j.avatar, k, 60), h('b', {}, n), h('div', { clase: 'nota' }, `${a} · Poder: ${p}`)))) : null));
  }
  const cfg = { piel: 0, pelo: 0, ropa: 0, peinado: 0, acc: [], prem: [], ...(j.avatar || {}) };
  const propios = new Set((inv || []).map((x) => x.item_codigo));
  const vista = h('div', { clase: 'avatar-vista' });
  const repintar = () => vaciar(vista).append(avatarSVG(cfg, j.raza, 200));
  const selector = (titulo, lista, campo, dibujo) => h('div', { clase: 'campo' }, h('label', {}, titulo), h('div', { clase: 'acciones' },
    lista.map((v, i) => h('button', { clase: 'muestra', estilo: dibujo ? `background:${v}` : '', 'aria-label': `${titulo} ${i + 1}`, onclick: () => { cfg[campo] = i; delete cfg.preset; repintar(); } }, dibujo ? '' : v))));
  const libres = ['gorra', 'audifonos'];
  const disponibles = (items || []).filter((i) => ['premium', 'accesorio'].includes(i.categoria) && (propios.has(i.codigo) || (i.obtencion === 'docente' && sesion.rol === 'docente')));
  const toggle = (cod, lista) => h('label', { clase: 'chip', estilo: 'cursor:pointer' }, h('input', { type: 'checkbox', checked: cfg[lista].includes(cod), onchange: (e) => {
    cfg[lista] = e.target.checked ? [...cfg[lista], cod] : cfg[lista].filter((x) => x !== cod); repintar(); } }), ' ', cod);
  repintar();
  cont.append(h('div', { clase: 'dos-col' }, h('div', { clase: 'tarjeta', estilo: 'display:grid;place-items:center' }, vista),
    h('div', { clase: 'tarjeta' },
      selector('Piel', PIELES, 'piel', true), selector('Cabello', PELOS, 'pelo', true), selector('Ropa', ROPAS, 'ropa', true), selector('Peinado', PEINADOS, 'peinado', false),
      h('div', { clase: 'campo' }, h('label', {}, 'Accesorios'), h('div', { clase: 'acciones' }, libres.map((c) => toggle(c, 'acc')),
        disponibles.map((i) => toggle(i.codigo, i.categoria === 'premium' ? 'prem' : 'acc')))),
      h('p', { clase: 'nota' }, 'Los objetos premium se consiguen en el Hangar o con logros.'),
      h('button', { clase: 'btn btn-primario', onclick: async () => {
        const r = await rpc('guardar_avatar', { p_avatar: cfg, p_vehiculo: null, p_diseno: null });
        avisar(r.error ? r.error.message : 'Avatar guardado.', r.error ? 'error' : '');
      } }, 'Guardar avatar'))));
}

// ---------------- Hangar ----------------
export async function seccionHangar(cont, sesion) {
  const [j, { data: items }, { data: inv }] = await Promise.all([miJuego(sesion.id), tabla('items').select('*').eq('activo', true).order('orden'), tabla('inventario').select('item_codigo').eq('perfil_id', sesion.id)]);
  const propios = new Set((inv || []).map((x) => x.item_codigo));
  cont.append(h('h1', {}, 'Hangar y tienda'), cabeceraJuego(j), h('p', { clase: 'intro', estilo: 'margin-top:10px' }, 'Las monedas solo se ganan (asistencia, simulacros, dinámicas, misiones) y nunca dan ventaja en un simulacro. Precios provisionales.'));
  const GRUPOS = [['vehiculo', 'Vehículos'], ['diseno_vehiculo', 'Diseños del vehículo'], ['estela', 'Estelas'], ['premium', 'Premium del avatar']];
  for (const [c, n] of GRUPOS) {
    cont.append(h('h3', {}, n), h('div', { clase: 'rejilla' }, (items || []).filter((i) => i.categoria === c).map((i) => h('div', { clase: 'tarjeta' },
      h('b', {}, i.nombre), h('div', { clase: 'nota' }, i.obtencion === 'compra' ? `${i.precio} monedas` : i.obtencion === 'gratis' ? 'Inicial' : i.requisito || 'Por logro'),
      propios.has(i.codigo) || i.obtencion === 'gratis' ? h('span', { clase: 'chip lima' }, 'Lo tienes')
        : i.obtencion === 'compra' ? h('button', { clase: 'btn btn-primario btn-chico', disabled: j.monedas < i.precio, onclick: async () => {
          if (!await confirmar('Comprar', `¿Comprar ${i.nombre} por ${i.precio} monedas?`, 'Comprar')) return;
          const r = await rpc('comprar_item', { p_codigo: i.codigo });
          if (r.error) avisar(r.error.message, 'error'); else { avisar(`¡Compraste ${i.nombre}! Te quedan ${r.data} monedas.`); vaciar(cont); seccionHangar(cont, sesion); }
        } }, j.monedas < i.precio ? 'Faltan monedas' : 'Comprar') : h('span', { clase: 'chip' }, '🔒 ' + (i.requisito || 'Logro'))))));
  }
}

// ---------------- Plaza de juegos: dinámicas en vivo y misiones ----------------
export async function seccionPlaza(cont, sesion) {
  cont.append(h('h1', {}, 'Plaza de juegos'));
  const [{ data: abiertas }, { data: mis }] = await Promise.all([rpc('mis_dinamicas_abiertas'), tabla('misiones').select('*').eq('estudiante_id', sesion.id).order('created_at', { ascending: false })]);
  const cod = h('input', { placeholder: 'Código de la dinámica', maxlength: '6', estilo: 'text-transform:uppercase;letter-spacing:.15em;font-weight:800' });
  const unirse = async (codigo) => {
    const r = await rpc('unirse_dinamica', { p_codigo: codigo, p_equipo: null });
    if (r.error) { avisar(r.error.message, 'error'); return; }
    jugar(cont, sesion, r.data);
  };
  cont.append(h('div', { clase: 'tarjeta', estilo: 'max-width:520px' }, h('h3', { estilo: 'margin-top:0' }, 'Unirme a una dinámica'),
    (abiertas || []).length ? abiertas.map((d) => h('div', { clase: 'fila-mov' }, h('span', {}, `${d.juego === 'arena' ? 'Arena del Saber' : d.juego === 'jefe' ? 'Jefe de la Isla' : d.juego} · ${d.docente}`),
      h('button', { clase: 'btn btn-lima btn-chico', onclick: () => unirse(d.codigo) }, 'Unirme'))) : h('p', { clase: 'nota' }, 'No hay dinámicas abiertas en tu grupo ahora.'),
    h('div', { clase: 'acciones', estilo: 'margin-top:10px' }, cod, h('button', { clase: 'btn btn-primario', onclick: () => unirse(cod.value) }, 'Entrar con código'))));
  const pend = (mis || []).filter((m) => m.estado === 'pendiente');
  cont.append(h('h3', {}, `Misiones de refuerzo (${pend.length} pendientes)`),
    h('p', { clase: 'nota' }, 'Salen de las preguntas que fallaste en simulacros y dinámicas. Al completarlas ganas monedas y XP.'),
    h('div', { clase: 'rejilla' }, (mis || []).slice(0, 12).map((m) => h('div', { clase: 'tarjeta' },
      h('b', {}, m.origen === 'simulacro' ? `Simulacro · ${AREA[m.area] || ''}` : 'Dinámica de clase'),
      h('div', { clase: 'nota' }, `${(m.preguntas_simulacro?.length || 0) + (m.preguntas_clase?.length || 0)} preguntas · ${fechaHora(m.created_at)}`),
      m.estado === 'completada' ? h('span', { clase: 'chip lima' }, `Completada ${m.aciertos}/${m.total}`)
        : h('button', { clase: 'btn btn-primario btn-chico', onclick: () => mision(cont, sesion, m) }, 'Practicar')))));
}

async function mision(cont, sesion, m) {
  const { data, error } = await rpc('preguntas_mision', { p_mision: m.id });
  if (error) { avisar(error.message, 'error'); return; }
  const resp = {};
  vaciar(cont).append(h('h1', {}, 'Misión de refuerzo'), h('p', { clase: 'intro' }, 'Responde y envía. Verás cuáles acertaste.'));
  const lista = h('div');
  data.forEach((q, i) => lista.append(h('div', { clase: 'tarjeta', estilo: 'margin-bottom:12px' },
    h('b', {}, `Pregunta ${i + 1} · ${AREA[q.area] || ''}`),
    q.contexto ? h('div', { clase: 'sim-ctx' }, dibujarBloques(q.contexto)) : null,
    q.tipo === 'clase' ? h('p', {}, q.enunciado) : h('div', {}, dibujarBloques(q.bloques)),
    h('div', { clase: 'sim-ops' }, (q.tipo === 'clase' ? q.opciones : q.opciones_bloques).map((o, k) => h('button', { clase: 'sim-op', 'data-q': q.id, onclick: (e) => {
      resp[q.id] = k; lista.querySelectorAll(`[data-q="${q.id}"]`).forEach((b) => b.classList.remove('sel')); e.currentTarget.classList.add('sel');
    } }, h('span', { clase: 'sim-letra' }, 'ABCD'[k]), h('div', { clase: 'sim-optx' }, q.tipo === 'clase' ? o : dibujarBloques(o))))))));
  cont.append(lista, h('div', { clase: 'acciones' }, h('button', { clase: 'btn btn-borde', onclick: () => { vaciar(cont); seccionPlaza(cont, sesion); } }, 'Volver'),
    h('button', { clase: 'btn btn-primario', onclick: async () => {
      if (Object.keys(resp).length < data.length && !await confirmar('Enviar', 'Hay preguntas sin responder. ¿Enviar de todas formas?', 'Enviar')) return;
      const r = await rpc('responder_mision', { p_mision: m.id, p_respuestas: resp });
      if (r.error) { avisar(r.error.message, 'error'); return; }
      for (const d of r.data.detalle) lista.querySelectorAll(`[data-q="${d.id}"]`).forEach((b, k) => { if (k === d.clave) b.style.borderColor = '#2E7D32'; });
      avisar(`Acertaste ${r.data.aciertos} de ${r.data.total}. +${r.data.monedas} monedas.`);
    } }, 'Enviar respuestas')));
}

// Pantalla del estudiante durante una dinámica en vivo
async function jugar(cont, sesion, dinamicaId) {
  let ultimaClave = '';
  const zona = h('div', { clase: 'juego-zona' });
  vaciar(cont).append(h('h1', {}, 'Dinámica en vivo'), zona);
  let t;
  async function ciclo() {
    if (!document.body.contains(zona)) return;
    const [{ data: yo }, { data: q }] = await Promise.all([rpc('mi_dinamica', { p_dinamica: dinamicaId }), rpc('pregunta_dinamica', { p_dinamica: dinamicaId })]);
    if (!yo) { vaciar(zona).append(h('p', {}, 'La dinámica terminó.')); return; }
    const clave = `${yo.fase}|${yo.idx}|${yo.respondi}|${yo.estado}`;
    if (clave !== ultimaClave) { ultimaClave = clave; pintar(yo, q); }
    t = setTimeout(ciclo, 1500);
  }
  function pintar(yo, q) {
    vaciar(zona).append(h('div', { clase: 'tarjeta juego-cab' }, h('b', {}, yo.alias), h('span', { clase: 'chip' }, `${numero(yo.puntaje)} puntos`), yo.puesto ? h('span', { clase: 'chip lima' }, `Puesto ${yo.puesto}`) : null));
    if (yo.estado === 'terminada' || yo.fase === 'final') { zona.append(h('div', { clase: 'proximo' }, h('b', {}, '¡Terminó la dinámica!'), h('p', {}, yo.puesto ? `Quedaste en el puesto ${yo.puesto}.` : 'Gracias por participar.'), h('p', {}, 'Tus monedas y XP ya están en tus logros.'))); clearTimeout(t); return; }
    if (yo.fase === 'sala') { zona.append(h('div', { clase: 'proximo' }, 'Estás dentro. Espera a que el docente comience.')); return; }
    if (yo.fase === 'pregunta' && q?.opciones) {
      if (yo.respondi) { zona.append(h('div', { clase: 'proximo' }, 'Respuesta enviada. Mira el televisor.')); return; }
      zona.append(h('p', { clase: 'nota' }, `Pregunta ${q.idx + 1} de ${q.total}`), h('p', { clase: 'juego-enun' }, q.enunciado),
        h('div', { clase: 'juego-ops' }, q.opciones.map((o, k) => h('button', { clase: `juego-op c${k}`, onclick: async () => {
          const r = await rpc('responder_dinamica', { p_dinamica: dinamicaId, p_opcion: k, p_texto: null, p_poder: null });
          if (r.error) avisar(r.error.message, 'error'); ultimaClave = ''; } }, h('b', {}, 'ABCD'[k]), ' ', o))),
        yo.raza === 'forjadores' && !yo.poder_usado && yo.juego === 'arena' ? h('p', { clase: 'nota' }, 'Poder de Forjador: tiempo extra (+10 s) al responder.') : '');
      return;
    }
    if (yo.ultima) zona.append(h('div', { clase: 'proximo', estilo: `border-color:${yo.ultima.correcta ? '#2E7D32' : '#C62828'}` }, h('b', {}, yo.ultima.correcta ? `¡Correcto! +${yo.ultima.puntos}` : 'Esta vez no'),
      q?.clave != null ? h('p', {}, `Respuesta: ${'ABCD'[q.clave]}. ${q.opciones[q.clave]}`) : null, q?.explicacion ? h('p', { clase: 'nota' }, q.explicacion) : null));
    else zona.append(h('div', { clase: 'proximo' }, 'Mira el televisor.'));
  }
  ciclo();
  const canal = sb.channel('din-' + dinamicaId).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'dinamicas', filter: `id=eq.${dinamicaId}` }, () => { ultimaClave = ''; clearTimeout(t); ciclo(); }).subscribe();
  const obs = setInterval(() => { if (!document.body.contains(zona)) { sb.removeChannel(canal); clearInterval(obs); clearTimeout(t); } }, 3000);
}
