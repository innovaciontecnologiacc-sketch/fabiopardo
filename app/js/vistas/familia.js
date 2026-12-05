// Perfil de familia: inicio y calendario (resultados, asistencia y programa usan las pantallas compartidas)
import { h, vaciar, numero, fechaHora } from '../ui.js';
import { rpc } from '../supa.js';

async function hijo(cont) {
  const { data } = await rpc('mis_hijos');
  if (!data?.length) { cont.append(h('div', { clase: 'proximo' }, 'No hay estudiantes asociados a su cuenta. Comuníquese con el colegio.')); return null; }
  return data[0];
}

export async function seccionInicioFamilia(cont, sesion) {
  cont.append(h('h1', {}, `Hola, ${sesion.nombres}`));
  const e = await hijo(cont); if (!e) return;
  const [{ data: res }, { data: isla }, { data: cal }] = await Promise.all([rpc('mis_resultados', { p_estudiante: e.id }), rpc('mi_isla', { p_estudiante: e.id }), rpc('calendario_estudiante', { p_estudiante: e.id })]);
  const clases = (isla?.islas || []).flatMap((i) => i.clases).filter((c) => c.estado === 'dictada');
  const asist = clases.length ? Math.round(100 * clases.filter((c) => c.asistencia && c.asistencia !== 'ausente').length / clases.length) : null;
  const ult = (res || [])[res?.length - 1];
  const prox = (cal || []).filter((c) => c.fecha >= new Date().toISOString().slice(0, 10)).slice(0, 4);
  cont.append(h('p', { clase: 'intro' }, `${e.nombre} · ${e.colegio || ''} ${e.grupo || ''}`),
    h('div', { clase: 'rejilla' },
      h('div', { clase: 'tarjeta kpi' }, h('div', { clase: 'valor' }, ult ? numero(ult.puntaje_global) : '—'), h('div', { clase: 'etq' }, 'Último puntaje global (de 500)'), ult ? h('div', { clase: 'nota' }, ult.simulacro) : ''),
      h('div', { clase: 'tarjeta kpi' }, h('div', { clase: 'valor' }, asist != null ? asist + '%' : '—'), h('div', { clase: 'etq' }, 'Asistencia a las clases'), h('div', { clase: 'nota' }, `${clases.length} clases dictadas`)),
      h('div', { clase: 'tarjeta kpi' }, h('div', { clase: 'valor' }, numero((res || []).length)), h('div', { clase: 'etq' }, 'Simulacros con resultado'))),
    h('div', { clase: 'tarjeta', estilo: 'margin-top:14px' }, h('h3', { estilo: 'margin-top:0' }, 'Próximas actividades'),
      prox.length ? prox.map((c) => h('div', { clase: 'fila-mov' }, h('span', {}, `${c.tipo === 'simulacro' ? '📝' : '📚'} ${c.titulo}`), h('b', {}, new Date(c.fecha + 'T12:00').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' })), h('small', {}, c.detalle))) : h('p', { clase: 'nota' }, 'No hay actividades próximas.')),
    h('p', { clase: 'nota', estilo: 'margin-top:14px' }, 'Usted ve solo la información de su hijo. En los rankings los demás estudiantes aparecen con alias.'));
}

export async function seccionCalendario(cont) {
  cont.append(h('h1', {}, 'Calendario'));
  const e = await hijo(cont); if (!e) return;
  const { data } = await rpc('calendario_estudiante', { p_estudiante: e.id });
  const meses = {};
  (data || []).forEach((c) => { const m = c.fecha.slice(0, 7); (meses[m] = meses[m] || []).push(c); });
  for (const [m, lista] of Object.entries(meses)) {
    cont.append(h('h3', {}, new Date(m + '-15').toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })),
      h('div', { clase: 'clases' }, lista.map((c) => h('div', { clase: 'clase-item', estilo: `border-left-color:${c.tipo === 'simulacro' ? '#ABFF04' : '#5B2BA8'}` },
        h('div', {}, h('b', {}, c.titulo), h('div', { clase: 'nota' }, `${new Date(c.fecha + 'T12:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric' })} · ${c.hora ? c.hora.slice(0, 5) : ''} · ${c.detalle}`)),
        h('span', { clase: 'chip' }, c.tipo === 'simulacro' ? 'Simulacro' : 'Clase')))));
  }
  if (!data?.length) cont.append(h('div', { clase: 'proximo' }, 'Sin actividades.'));
}
