// Perfil del asesor comercial: panel, oportunidades, nueva propuesta, agenda, cursos y servicios
import { h, vaciar, avisar, pedirTexto, numero } from '../ui.js';
import { tabla, rpc } from '../supa.js';
import { tablaDatos } from '../tabla.js';
import { pesos } from './comun.js';

const ETAPAS = [['prospecto', 'Prospecto'], ['visita', 'Visita'], ['propuesta', 'Propuesta'], ['negociacion', 'Negociación'], ['ganada', 'Ganada'], ['perdida', 'Perdida']];
const NOMBRE_ETAPA = Object.fromEntries(ETAPAS);
const campo = (etq, el, ancho) => h('div', { clase: 'campo', estilo: ancho ? `min-width:${ancho}px` : '' }, h('label', {}, etq), el);
const kpi = (v, t, sub) => h('div', { clase: 'tarjeta kpi' }, h('div', { clase: 'valor' }, v), h('div', { clase: 'etq' }, t), sub ? h('div', { clase: 'nota' }, sub) : '');
const fecha = (f) => f ? new Date(f + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

// ---------------- Panel ----------------
export async function seccionPanelAsesor(cont, sesion) {
  cont.append(h('h1', {}, 'Panel comercial'), h('p', { clase: 'intro' }, 'Embudo de sus oportunidades, próximas acciones y visitas. Sin comisiones.'));
  let q = tabla('oportunidades').select('*').order('fecha_proxima', { nullsFirst: false });
  if (sesion.rol === 'asesor') q = q.eq('asesor_id', sesion.id);
  const [{ data: ops }, { data: ag }, { data: aut }] = await Promise.all([q, tabla('agenda_visitas').select('*, colegios(nombre), oportunidades(nombre_colegio)').eq('estado', 'programada').order('fecha').limit(8),
    tabla('autorizaciones_valor').select('estado')]);
  const activos = (ops || []).filter((o) => !['ganada', 'perdida'].includes(o.etapa));
  cont.append(h('div', { clase: 'rejilla' },
    kpi(numero(activos.length), 'Oportunidades abiertas'), kpi(pesos(activos.reduce((s, o) => s + Number(o.valor_estimado || 0), 0)), 'Valor en el embudo'),
    kpi(numero((ops || []).filter((o) => o.etapa === 'ganada').length), 'Ganadas'), kpi(numero((aut || []).filter((a) => a.estado === 'pendiente').length), 'Valores en autorización')),
  h('div', { clase: 'embudo' }, ETAPAS.map(([k, t]) => { const f = (ops || []).filter((o) => o.etapa === k); return h('div', { clase: 'etapa' }, h('b', {}, t), h('div', { clase: 'valor' }, f.length), h('small', {}, pesos(f.reduce((s, o) => s + Number(o.valor_estimado || 0), 0)))); })),
  h('div', { clase: 'dos-col' },
    h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Próximas acciones'), activos.filter((o) => o.proxima_accion).slice(0, 8).map((o) => h('div', { clase: 'fila-mov' }, h('span', {}, `${o.nombre_colegio}: ${o.proxima_accion}`), h('b', {}, fecha(o.fecha_proxima))))),
    h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Agenda de visitas'), (ag || []).length ? ag.map((v) => h('div', { clase: 'fila-mov' }, h('span', {}, `${v.colegios?.nombre || v.oportunidades?.nombre_colegio || ''} · ${v.motivo || ''}`), h('b', {}, `${fecha(v.fecha)} ${v.hora?.slice(0, 5) || ''}`))) : h('p', { clase: 'nota' }, 'Sin visitas programadas.'))));
}

// ---------------- Colegios y oportunidades ----------------
export async function seccionOportunidades(cont, sesion) {
  cont.append(h('h1', {}, 'Colegios y oportunidades'));
  let q = tabla('oportunidades').select('*').order('actualizado', { ascending: false });
  if (sesion.rol === 'asesor') q = q.eq('asesor_id', sesion.id);
  const { data } = await q;
  const nombre = h('input', {}); const contacto = h('input', {}); const cargo = h('input', {}); const tel = h('input', {}); const correo = h('input', { type: 'email' });
  const est = h('input', { type: 'number' }); const valor = h('input', { type: 'number' }); const accion = h('input', {}); const fp = h('input', { type: 'date' });
  cont.append(h('details', { clase: 'tarjeta', estilo: 'margin-bottom:14px' }, h('summary', {}, h('b', {}, '+ Nueva oportunidad')),
    h('div', { clase: 'filtros', estilo: 'margin-top:10px' }, campo('Colegio', nombre, 240), campo('Contacto', contacto), campo('Cargo', cargo), campo('Teléfono', tel), campo('Correo', correo)),
    h('div', { clase: 'filtros' }, campo('Estudiantes', est), campo('Valor estimado', valor), campo('Próxima acción', accion, 240), campo('Fecha', fp)),
    h('button', { clase: 'btn btn-primario', onclick: async () => {
      if (!nombre.value.trim()) { avisar('Escriba el nombre del colegio.', 'error'); return; }
      const { error } = await tabla('oportunidades').insert({ nombre_colegio: nombre.value.trim(), contacto: contacto.value || null, cargo_contacto: cargo.value || null, telefono: tel.value || null,
        correo: correo.value || null, estudiantes_est: Number(est.value) || null, valor_estimado: Number(valor.value) || null, proxima_accion: accion.value || null, fecha_proxima: fp.value || null });
      if (error) avisar(error.message, 'error'); else { avisar('Oportunidad creada.'); vaciar(cont); seccionOportunidades(cont, sesion); }
    } }, 'Guardar')));
  const filas = (data || []).map((o) => ({ ...o }));
  cont.append(tablaDatos([
    { t: 'Colegio', f: (o) => h('div', {}, h('b', {}, o.nombre_colegio), h('div', { clase: 'nota' }, `${o.contacto || ''}${o.cargo_contacto ? ' · ' + o.cargo_contacto : ''}${o.telefono ? ' · ' + o.telefono : ''}`)) },
    { t: 'Estudiantes', f: (o) => o.estudiantes_est ?? '—' },
    { t: 'Valor estimado', f: (o) => pesos(o.valor_estimado) },
    { t: 'Etapa', f: (o) => h('select', { onchange: async (e) => {
      const { error } = await tabla('oportunidades').update({ etapa: e.target.value, actualizado: new Date().toISOString() }).eq('id', o.id);
      avisar(error ? error.message : `Etapa: ${NOMBRE_ETAPA[e.target.value]}`, error ? 'error' : ''); } }, ETAPAS.map(([k, t]) => h('option', { value: k, selected: o.etapa === k }, t))) },
    { t: 'Próxima acción', f: (o) => h('div', {}, o.proxima_accion || '—', h('div', { clase: 'nota' }, fecha(o.fecha_proxima))) },
  ], filas, 'Aún no tiene oportunidades.'));
}

// ---------------- Nueva propuesta ----------------
export async function seccionNuevaPropuesta(cont, sesion) {
  cont.append(h('h1', {}, 'Nueva propuesta'), h('p', { clase: 'intro' }, 'Arme la propuesta con el catálogo (los valores los define administración). Si el colegio pide un valor menor al de lista, pasa a autorización del administrador o del máster.'));
  let q = tabla('oportunidades').select('id, nombre_colegio, colegio_id, etapa').not('etapa', 'in', '(ganada,perdida)').order('nombre_colegio');
  if (sesion.rol === 'asesor') q = q.eq('asesor_id', sesion.id);
  const [{ data: ops }, { data: serv }, { data: props }] = await Promise.all([q, tabla('servicios').select('*').eq('activo', true).order('tipo'),
    tabla('propuestas').select('*, oportunidades(nombre_colegio), propuesta_items(cantidad, valor_unitario, subtotal, servicios(nombre))').order('created_at', { ascending: false })]);
  if (!ops?.length) { cont.append(h('div', { clase: 'proximo' }, 'Cree primero una oportunidad abierta.')); return; }
  const op = h('select', {}, ops.map((o) => h('option', { value: o.id }, o.nombre_colegio)));
  const items = [];
  const lista = h('div'); const total = h('b', {});
  const pintar = () => {
    vaciar(lista).append(items.length ? tablaDatos([{ t: 'Servicio', f: (i) => i.s.nombre }, { t: 'Unidad', f: (i) => i.s.unidad }, { t: 'Cantidad', f: (i) => i.c },
      { t: 'Valor unitario', f: (i) => pesos(i.s.valor) }, { t: 'Subtotal', f: (i) => pesos(i.s.valor * i.c) },
      { t: '', f: (i) => h('button', { clase: 'btn btn-peligro btn-chico', onclick: () => { items.splice(items.indexOf(i), 1); pintar(); } }, 'Quitar') }], items) : h('p', { clase: 'nota' }, 'Agregue servicios.'));
    total.textContent = pesos(items.reduce((s, i) => s + i.s.valor * i.c, 0));
  };
  const sv = h('select', {}, (serv || []).map((s) => h('option', { value: s.id }, `${s.nombre} · ${pesos(s.valor)} por ${s.unidad}`)));
  const cant = h('input', { type: 'number', value: '1', min: '1' });
  const solicitado = h('input', { type: 'number', placeholder: 'Igual al de lista si se deja vacío' }); const motivo = h('input', { placeholder: 'Motivo del valor solicitado' });
  pintar();
  cont.append(h('div', { clase: 'tarjeta', estilo: 'max-width:900px' },
    h('div', { clase: 'filtros' }, campo('Oportunidad', op, 280)),
    h('div', { clase: 'filtros' }, campo('Servicio', sv, 380), campo('Cantidad', cant), h('button', { clase: 'btn btn-borde', onclick: () => { const s = serv.find((x) => x.id === sv.value); items.push({ s, c: Math.max(1, Number(cant.value) || 1) }); pintar(); } }, 'Agregar')),
    lista, h('p', {}, 'Valor de lista: ', total),
    h('div', { clase: 'filtros' }, campo('Valor que solicita el colegio', solicitado, 240), campo('Motivo', motivo, 320)),
    h('button', { clase: 'btn btn-primario', onclick: async () => {
      if (!items.length) { avisar('Agregue al menos un servicio.', 'error'); return; }
      const o = ops.find((x) => x.id === op.value);
      const { data: p, error } = await tabla('propuestas').insert({ oportunidad_id: o.id, colegio_id: o.colegio_id }).select().single();
      if (error) { avisar(error.message, 'error'); return; }
      const { error: e2 } = await tabla('propuesta_items').insert(items.map((i) => ({ propuesta_id: p.id, servicio_id: i.s.id, cantidad: i.c })));
      if (e2) { avisar(e2.message, 'error'); return; }
      const lista = items.reduce((s, i) => s + i.s.valor * i.c, 0);
      const r = await rpc('solicitar_autorizacion', { p_propuesta: p.id, p_valor: Number(solicitado.value) || lista, p_motivo: motivo.value || null });
      if (r.error) { avisar(r.error.message, 'error'); return; }
      await tabla('oportunidades').update({ etapa: 'propuesta' }).eq('id', o.id).eq('etapa', 'visita');
      avisar(r.data === 'en_autorizacion' ? 'Propuesta enviada a autorización del valor.' : 'Propuesta lista con el valor de lista.');
      vaciar(cont); seccionNuevaPropuesta(cont, sesion);
    } }, 'Crear propuesta')),
  h('h3', {}, 'Mis propuestas'),
  tablaDatos([{ t: 'Colegio', f: (p) => p.oportunidades?.nombre_colegio || '' }, { t: 'Servicios', f: (p) => (p.propuesta_items || []).map((i) => `${i.servicios?.nombre} × ${i.cantidad}`).join(' · ') },
    { t: 'Valor de lista', f: (p) => pesos(p.valor_lista) }, { t: 'Solicitado', f: (p) => p.valor_solicitado ? pesos(p.valor_solicitado) : '—' },
    { t: 'Estado', f: (p) => h('span', { clase: 'chip' + (p.estado === 'autorizada' ? ' lima' : '') }, p.estado.replace('_', ' ')) }], props || [], 'Sin propuestas.'));
}

// ---------------- Agenda de visitas ----------------
export async function seccionAgenda(cont, sesion) {
  cont.append(h('h1', {}, 'Agenda de visitas'));
  const [{ data }, { data: cols }, { data: ops }] = await Promise.all([tabla('agenda_visitas').select('*, colegios(nombre), oportunidades(nombre_colegio)').order('fecha', { ascending: false }),
    tabla('colegios').select('id, nombre').order('nombre'), tabla('oportunidades').select('id, nombre_colegio').order('nombre_colegio')]);
  const destino = h('select', {}, h('optgroup', { label: 'Colegios' }, (cols || []).map((c) => h('option', { value: 'c:' + c.id }, c.nombre))), h('optgroup', { label: 'Oportunidades' }, (ops || []).map((o) => h('option', { value: 'o:' + o.id }, o.nombre_colegio))));
  const f = h('input', { type: 'date' }); const hora = h('input', { type: 'time' }); const motivo = h('input', {});
  cont.append(h('div', { clase: 'tarjeta', estilo: 'margin-bottom:14px' }, h('div', { clase: 'filtros' }, campo('Con', destino, 260), campo('Fecha', f), campo('Hora', hora), campo('Motivo', motivo, 240),
    h('button', { clase: 'btn btn-primario', onclick: async () => {
      if (!f.value) { avisar('Escoja la fecha.', 'error'); return; }
      const [t, id] = destino.value.split(':');
      const { error } = await tabla('agenda_visitas').insert({ fecha: f.value, hora: hora.value || null, motivo: motivo.value || null, colegio_id: t === 'c' ? id : null, oportunidad_id: t === 'o' ? id : null });
      if (error) avisar(error.message, 'error'); else { avisar('Visita agendada.'); vaciar(cont); seccionAgenda(cont, sesion); }
    } }, 'Agendar'))),
  tablaDatos([{ t: 'Fecha', f: (v) => `${fecha(v.fecha)} ${v.hora?.slice(0, 5) || ''}` }, { t: 'Con', f: (v) => v.colegios?.nombre || v.oportunidades?.nombre_colegio || '' }, { t: 'Motivo', f: (v) => v.motivo || '' },
    { t: 'Estado', f: (v) => v.estado === 'programada' ? h('div', { clase: 'acciones' }, h('span', { clase: 'chip' }, 'programada'), h('button', { clase: 'btn btn-borde btn-chico', onclick: async () => {
      const res = await pedirTexto('Visita realizada', 'Resultado de la visita'); if (res === null) return;
      const { error } = await tabla('agenda_visitas').update({ estado: 'realizada', resultado: res }).eq('id', v.id); if (error) avisar(error.message, 'error'); else { vaciar(cont); seccionAgenda(cont, sesion); }
    } }, 'Realizada')) : h('div', {}, h('span', { clase: 'chip lima' }, v.estado), h('div', { clase: 'nota' }, v.resultado || '')) }], data || [], 'Sin visitas.'));
}

// ---------------- Cursos y servicios (catálogo) ----------------
export async function seccionCatalogo(cont) {
  cont.append(h('h1', {}, 'Cursos y servicios'), h('p', { clase: 'intro' }, 'Catálogo vigente. Los cursos, servicios y valores los crea administración.'));
  const { data } = await tabla('servicios').select('*').eq('activo', true).order('tipo').order('nombre');
  cont.append(tablaDatos([{ t: 'Servicio', f: (s) => h('b', {}, s.nombre) }, { t: 'Tipo', f: (s) => s.tipo }, { t: 'Unidad', f: (s) => s.unidad }, { t: 'Valor de lista', f: (s) => pesos(s.valor) }, { t: 'Descripción', f: (s) => s.descripcion || '' }], data || []));
}
