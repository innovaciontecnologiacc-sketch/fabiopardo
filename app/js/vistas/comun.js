// Piezas compartidas entre perfiles: Cronograma (clases, simulacros, socializaciones), Hoja de vida y Autorizaciones de valor
import { h, vaciar, avisar, confirmar, pedirTexto, fechaHora, numero } from '../ui.js';
import { tabla, rpc } from '../supa.js';

const AREA = { LC: 'Lectura Crítica', MA: 'Matemáticas', SC: 'Sociales y Ciudadanas', CN: 'Ciencias Naturales', IN: 'Inglés' };
const fechaCorta = (f) => f ? new Date(f + 'T12:00').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '';
export const pesos = (n) => '$' + Number(n || 0).toLocaleString('es-CO');

export async function selectorColegio(cont, alElegir, { todos = false } = {}) {
  const { data: cols } = await tabla('colegios').select('id, nombre, asesor_id, plan, constructor_ia, tableros_medida').order('nombre');
  if (!cols?.length) { cont.append(h('div', { clase: 'proximo' }, 'No tiene colegios asignados.')); return; }
  const sel = h('select', {}, todos ? h('option', { value: '' }, 'Todos los colegios') : null, cols.map((c) => h('option', { value: c.id }, c.nombre)));
  const zona = h('div');
  sel.addEventListener('change', () => { vaciar(zona); alElegir(zona, cols.find((c) => c.id === sel.value) || null, cols); });
  cont.append(h('div', { clase: 'filtros' }, h('div', { clase: 'campo', estilo: 'min-width:300px' }, h('label', {}, 'Colegio'), sel)), zona);
  alElegir(zona, todos ? null : cols[0], cols);
}

function pestanas(opciones, alCambiar) {
  const cont = h('div', { clase: 'pestanas', role: 'tablist', estilo: 'max-width:620px' });
  let act = opciones[0];
  const pintar = () => { vaciar(cont); opciones.forEach((o) => cont.append(h('button', { role: 'tab', 'aria-selected': String(o === act), onclick: () => { act = o; pintar(); alCambiar(o); } }, o))); };
  pintar();
  return cont;
}

// ===================== CRONOGRAMA =====================
export async function seccionCronograma(cont, sesion) {
  const editaArea = ['coord', 'programador'].includes(sesion.rol);
  const editaFecha = ['coord', 'programador', 'asesor'].includes(sesion.rol);
  const creaSocial = ['asesor', 'programador'].includes(sesion.rol);
  cont.append(h('h1', {}, 'Cronogramas'), h('p', { clase: 'intro' },
    editaArea ? 'Coordinación asigna el área, el docente y el tema de cada clase. El asesor ajusta fechas y horas.'
      : editaFecha ? 'Usted ajusta fechas, horas y lugar; el área y el docente los asigna coordinación.' : 'Consulta del cronograma de clases, simulacros y socializaciones.'));
  const { data: docentes } = editaArea ? await tabla('perfiles').select('id, nombres, apellidos, area').eq('rol', 'docente').order('nombres') : { data: [] };
  await selectorColegio(cont, async (zona, col) => {
    const area = h('div', { estilo: 'margin-top:12px' });
    zona.append(pestanas(['Clases', 'Simulacros', 'Socializaciones'], (t) => ver(t)), area);
    async function ver(t) {
      vaciar(area).append(h('p', { clase: 'nota' }, 'Cargando…'));
      if (t === 'Clases') {
        const { data: grupos } = await tabla('grupos').select('id, nombre').eq('colegio_id', col.id).order('nombre');
        const { data: clases } = await tabla('clases').select('*').eq('colegio_id', col.id).order('fecha');
        vaciar(area);
        for (const g of grupos || []) {
          const filas = (clases || []).filter((c) => c.grupo_id === g.id);
          area.append(h('h3', {}, `Grupo ${g.nombre}`), h('div', { clase: 'tabla-cont', estilo: 'margin-bottom:16px' }, h('table', {},
            h('thead', {}, h('tr', {}, ['Clase', 'Isla', 'Fecha', 'Hora', 'Área', 'Docente', 'Tema', 'Estado', ''].map((x) => h('th', {}, x)))),
            h('tbody', {}, filas.map((c) => filaClase(c))))));
        }
        if (!grupos?.length) area.append(h('div', { clase: 'proximo' }, 'Este colegio no tiene grupos.'));
      } else if (t === 'Simulacros') {
        const { data: apls } = await tabla('v_aplicaciones').select('*').ilike('colegios', `%${col.nombre}%`).order('inicio_s1');
        vaciar(area).append(h('div', { clase: 'tabla-cont' }, h('table', {}, h('thead', {}, h('tr', {}, ['Fecha', 'Simulacro', 'Grupos', 'Modalidad', 'Estado', 'Resultados'].map((x) => h('th', {}, x)))),
          h('tbody', {}, (apls || []).map((a) => h('tr', {}, h('td', {}, a.inicio_s1 ? fechaHora(a.inicio_s1) : 'Por definir'), h('td', {}, a.simulacro), h('td', {}, a.grupos || ''),
            h('td', {}, a.modalidad === 'papel' ? 'Papel' : 'En línea'), h('td', {}, h('span', { clase: 'chip' }, a.estado)), h('td', {}, numero(a.con_resultado))))))));
      } else {
        const { data: soc } = await tabla('socializaciones').select('*').eq('colegio_id', col.id).order('fecha');
        vaciar(area);
        if (creaSocial) area.append(formSocializacion(col, () => ver('Socializaciones')));
        area.append(h('div', { clase: 'tabla-cont' }, h('table', {}, h('thead', {}, h('tr', {}, ['Fecha', 'Hora', 'Áreas', 'Lugar', 'Dirigida a', 'Estado', ''].map((x) => h('th', {}, x)))),
          h('tbody', {}, (soc || []).length ? soc.map((s) => h('tr', {}, h('td', {}, fechaCorta(s.fecha)), h('td', {}, s.hora?.slice(0, 5)), h('td', {}, (s.areas || []).join(', ')),
            h('td', {}, `${s.lugar || ''} (${s.modalidad})`), h('td', {}, s.dirigida_a || ''), h('td', {}, h('span', { clase: 'chip' }, s.estado)),
            h('td', {}, creaSocial && s.estado === 'programada' ? h('button', { clase: 'btn btn-borde btn-chico', onclick: async () => {
              const { error } = await tabla('socializaciones').update({ estado: 'realizada' }).eq('id', s.id); if (error) avisar(error.message, 'error'); else ver('Socializaciones');
            } }, 'Marcar realizada') : ''))) : h('tr', {}, h('td', { colspan: '7', clase: 'vacio' }, 'Sin socializaciones programadas.'))))));
      }
    }
    function filaClase(c) {
      const tr = h('tr', {});
      const pintar = (edit) => {
        vaciar(tr);
        if (!edit) {
          tr.append(h('td', {}, c.numero), h('td', {}, c.isla), h('td', {}, fechaCorta(c.fecha)), h('td', {}, `${c.hora_inicio?.slice(0, 5) || ''}–${c.hora_fin?.slice(0, 5) || ''}`),
            h('td', {}, AREA[c.area] || h('span', { clase: 'chip demo' }, 'Sin asignar')),
            h('td', {}, (docentes || []).find((d) => d.id === c.docente_id) ? `${docentes.find((d) => d.id === c.docente_id).nombres}` : c.docente_id ? 'Asignado' : '—'),
            h('td', {}, c.tema || ''), h('td', {}, h('span', { clase: 'chip' + (c.estado === 'dictada' ? ' lima' : '') }, c.estado)),
            h('td', {}, editaFecha && c.estado !== 'dictada' ? h('button', { clase: 'btn btn-borde btn-chico', onclick: () => pintar(true) }, 'Editar') : ''));
          return;
        }
        const f = h('input', { type: 'date', value: c.fecha }); const hi = h('input', { type: 'time', value: c.hora_inicio?.slice(0, 5) || '' }); const hf = h('input', { type: 'time', value: c.hora_fin?.slice(0, 5) || '' });
        const ar = h('select', { disabled: !editaArea }, h('option', { value: '' }, '—'), Object.entries(AREA).map(([k, v]) => h('option', { value: k, selected: c.area === k }, v)));
        const doc = h('select', { disabled: !editaArea }, h('option', { value: '' }, '—'), (docentes || []).map((d) => h('option', { value: d.id, selected: c.docente_id === d.id }, `${d.nombres} ${d.apellidos} (${d.area || ''})`)));
        const tema = h('input', { value: c.tema || '', disabled: !editaArea });
        tr.append(h('td', {}, c.numero), h('td', {}, c.isla), h('td', {}, f), h('td', {}, hi, hf), h('td', {}, ar), h('td', {}, doc), h('td', {}, tema), h('td', {}, ''),
          h('td', {}, h('div', { clase: 'acciones' }, h('button', { clase: 'btn btn-primario btn-chico', onclick: async () => {
            const cambios = { fecha: f.value, hora_inicio: hi.value || null, hora_fin: hf.value || null };
            if (editaArea) Object.assign(cambios, { area: ar.value || null, docente_id: doc.value || null, tema: tema.value || null });
            const { error } = await tabla('clases').update(cambios).eq('id', c.id);
            if (error) { avisar(error.message, 'error'); return; }
            Object.assign(c, cambios); pintar(false); avisar('Clase actualizada.');
          } }, 'Guardar'), h('button', { clase: 'btn btn-borde btn-chico', onclick: () => pintar(false) }, 'Cancelar'))));
      };
      pintar(false);
      return tr;
    }
    ver('Clases');
  });
}

function formSocializacion(col, alGuardar) {
  const f = h('input', { type: 'date' }); const hora = h('input', { type: 'time', value: '09:00' }); const lugar = h('input', { placeholder: 'Lugar o enlace' });
  const modalidad = h('select', {}, h('option', { value: 'presencial' }, 'Presencial'), h('option', { value: 'virtual' }, 'Virtual'));
  const dirigida = h('input', { value: 'Directivos y docentes' });
  const areas = Object.keys(AREA).map((k) => h('label', { clase: 'chip' }, h('input', { type: 'checkbox', value: k, checked: true }), ' ', k));
  return h('details', { clase: 'tarjeta', estilo: 'margin-bottom:12px' }, h('summary', {}, h('b', {}, '+ Programar socialización')),
    h('div', { clase: 'filtros', estilo: 'margin-top:10px' }, h('div', { clase: 'campo' }, h('label', {}, 'Fecha'), f), h('div', { clase: 'campo' }, h('label', {}, 'Hora'), hora),
      h('div', { clase: 'campo' }, h('label', {}, 'Modalidad'), modalidad), h('div', { clase: 'campo' }, h('label', {}, 'Lugar'), lugar), h('div', { clase: 'campo' }, h('label', {}, 'Dirigida a'), dirigida)),
    h('div', { clase: 'acciones' }, areas),
    h('button', { clase: 'btn btn-primario', estilo: 'margin-top:10px', onclick: async () => {
      if (!f.value) { avisar('Escoja la fecha.', 'error'); return; }
      const { error } = await tabla('socializaciones').insert({ colegio_id: col.id, fecha: f.value, hora: hora.value, lugar: lugar.value, modalidad: modalidad.value, dirigida_a: dirigida.value,
        areas: areas.map((a) => a.querySelector('input')).filter((i) => i.checked).map((i) => i.value) });
      if (error) avisar(error.message, 'error'); else { avisar('Socialización programada.'); alGuardar(); }
    } }, 'Guardar'));
}

// ===================== HOJA DE VIDA DEL COLEGIO =====================
export async function seccionHojaVida(cont, sesion) {
  cont.append(h('h1', {}, 'Hojas de vida de colegios'), h('p', { clase: 'intro' }, 'Observaciones y seguimientos de cada colegio. Solo escribe el asesor del colegio; administración, coordinación y máster consultan.'));
  await selectorColegio(cont, (zona, col) => pintarHV(zona, col, sesion));
}

async function pintarHV(zona, col, sesion) {
  const escribe = (sesion.rol === 'asesor' && col.asesor_id === sesion.id) || sesion.rol === 'programador';
  const [{ data: obs }, { data: seg }] = await Promise.all([
    tabla('hv_observaciones').select('*').eq('colegio_id', col.id).order('fecha', { ascending: false }),
    tabla('hv_seguimientos').select('*').eq('colegio_id', col.id).order('fecha_limite')]);
  const recargar = () => { vaciar(zona); pintarHV(zona, col, sesion); };
  zona.append(h('div', { clase: 'dos-col' },
    h('div', {}, h('h3', {}, 'Observaciones'),
      escribe ? formObs(col, recargar) : '',
      (obs || []).length ? obs.map((o) => h('div', { clase: 'tarjeta', estilo: 'margin-bottom:8px' }, h('span', { clase: 'chip' }, o.tipo), ' ', h('small', { clase: 'nota' }, fechaCorta(o.fecha)), h('p', { estilo: 'margin:6px 0 0' }, o.texto)))
        : h('p', { clase: 'nota' }, 'Sin observaciones.')),
    h('div', {}, h('h3', {}, 'Seguimientos'),
      escribe ? formSeg(col, recargar) : '',
      (seg || []).length ? seg.map((s) => h('div', { clase: 'tarjeta', estilo: 'margin-bottom:8px' },
        h('b', {}, s.tarea), h('div', { clase: 'nota' }, `${s.responsable || ''} · límite ${fechaCorta(s.fecha_limite)}`),
        h('div', { clase: 'barra' }, h('span', { estilo: `width:${s.avance}%;background:#ABFF04` })),
        h('div', { clase: 'acciones', estilo: 'margin-top:6px' }, h('span', { clase: 'chip' }, `${s.estado} · ${s.avance}%`),
          escribe && s.estado !== 'hecho' ? [25, 50, 75, 100].map((v) => h('button', { clase: 'btn btn-borde btn-chico', onclick: async () => {
            const { error } = await tabla('hv_seguimientos').update({ avance: v, estado: v === 100 ? 'hecho' : 'en_curso' }).eq('id', s.id);
            if (error) avisar(error.message, 'error'); else recargar();
          } }, `${v}%`)) : ''))) : h('p', { clase: 'nota' }, 'Sin seguimientos.'))));
}
function formObs(col, alGuardar) {
  const tipo = h('select', {}, ['visita', 'llamada', 'acuerdo', 'alerta', 'nota'].map((t) => h('option', {}, t)));
  const texto = h('textarea', { rows: '3', estilo: 'width:100%', placeholder: 'Observación' });
  return h('div', { clase: 'tarjeta', estilo: 'margin-bottom:10px' }, h('div', { clase: 'acciones' }, tipo), texto,
    h('button', { clase: 'btn btn-primario btn-chico', onclick: async () => {
      if (!texto.value.trim()) return;
      const { error } = await tabla('hv_observaciones').insert({ colegio_id: col.id, tipo: tipo.value, texto: texto.value.trim() });
      if (error) avisar(error.message, 'error'); else { avisar('Observación guardada.'); alGuardar(); }
    } }, 'Agregar observación'));
}
function formSeg(col, alGuardar) {
  const tarea = h('input', { placeholder: 'Tarea', estilo: 'width:100%' }); const resp = h('input', { placeholder: 'Responsable' }); const lim = h('input', { type: 'date' });
  return h('div', { clase: 'tarjeta', estilo: 'margin-bottom:10px' }, tarea, h('div', { clase: 'acciones', estilo: 'margin-top:6px' }, resp, lim,
    h('button', { clase: 'btn btn-primario btn-chico', onclick: async () => {
      if (!tarea.value.trim()) return;
      const { error } = await tabla('hv_seguimientos').insert({ colegio_id: col.id, tarea: tarea.value.trim(), responsable: resp.value || null, fecha_limite: lim.value || null });
      if (error) avisar(error.message, 'error'); else { avisar('Seguimiento creado.'); alGuardar(); }
    } }, 'Agregar seguimiento')));
}

// ===================== AUTORIZACIONES DE VALOR =====================
export async function seccionAutorizaciones(cont, sesion) {
  const decide = ['admin', 'master', 'programador'].includes(sesion.rol);
  cont.append(h('h1', {}, 'Autorizaciones de valor'), h('p', { clase: 'intro' }, 'Cuando el valor que solicita el colegio es menor al de lista, la propuesta espera la decisión del administrador o del máster.'));
  const { data } = await tabla('autorizaciones_valor').select('*, propuestas(id, oportunidades(nombre_colegio), perfiles(nombres, apellidos))').order('created_at', { ascending: false });
  const filas = (data || []).map((a) => h('tr', {},
    h('td', {}, h('b', {}, a.propuestas?.oportunidades?.nombre_colegio || 'Propuesta'), h('div', { clase: 'nota' }, `Asesor: ${a.propuestas?.perfiles?.nombres || ''} ${a.propuestas?.perfiles?.apellidos || ''}`)),
    h('td', {}, pesos(a.valor_lista)), h('td', {}, h('b', {}, pesos(a.valor_solicitado)), h('div', { clase: 'nota' }, `−${Math.round(100 * (1 - a.valor_solicitado / a.valor_lista))}%`)),
    h('td', { clase: 'nota' }, a.motivo || ''), h('td', {}, a.vence ? fechaCorta(a.vence) : ''),
    h('td', {}, h('span', { clase: 'chip' + (a.estado === 'autorizada' ? ' lima' : '') }, a.estado), a.comentario ? h('div', { clase: 'nota' }, a.comentario) : ''),
    h('td', {}, decide && a.estado === 'pendiente' ? h('div', { clase: 'acciones' },
      h('button', { clase: 'btn btn-primario btn-chico', onclick: () => decidir(a, true) }, 'Autorizar'),
      h('button', { clase: 'btn btn-peligro btn-chico', onclick: () => decidir(a, false) }, 'Rechazar')) : '')));
  async function decidir(a, si) {
    const comentario = await pedirTexto(si ? 'Autorizar valor' : 'Rechazar solicitud', si ? 'Comentario (opcional)' : 'Motivo del rechazo');
    if (comentario === null) return;
    const r = await rpc('decidir_autorizacion', { p_autorizacion: a.id, p_autoriza: si, p_comentario: comentario || null });
    if (r.error) avisar(r.error.message, 'error'); else { avisar(si ? 'Valor autorizado.' : 'Solicitud rechazada.'); vaciar(cont); seccionAutorizaciones(cont, sesion); }
  }
  cont.append(h('div', { clase: 'tabla-cont' }, h('table', {}, h('thead', {}, h('tr', {}, ['Colegio', 'Valor de lista', 'Solicitado', 'Motivo', 'Vence', 'Estado', ''].map((x) => h('th', {}, x)))),
    h('tbody', {}, filas.length ? filas : h('tr', {}, h('td', { colspan: '7', clase: 'vacio' }, 'No hay solicitudes.'))))));
}

// ===================== SOLICITUDES DE LA PÁGINA WEB =====================
export async function seccionContactosWeb(cont) {
  cont.append(h('h1', {}, 'Solicitudes de la página web'), h('p', { clase: 'intro' }, 'Mensajes del formulario de contacto, enviados con la autorización de tratamiento de datos (Ley 1581).'));
  const fEst = h('select', {}, [['nuevo', 'Nuevas'], ['en_gestion', 'En gestión'], ['cerrado', 'Cerradas'], ['', 'Todas']].map(([k, t]) => h('option', { value: k }, t)));
  const zona = h('div');
  cont.append(h('div', { clase: 'filtros' }, h('div', { clase: 'campo' }, h('label', {}, 'Estado'), fEst)), zona);
  async function pintar() {
    vaciar(zona);
    let q = tabla('contactos_web').select('*').order('created_at', { ascending: false }).limit(300);
    if (fEst.value) q = q.eq('estado', fEst.value);
    const { data, error } = await q;
    if (error) { zona.append(h('div', { clase: 'proximo' }, 'No fue posible cargar las solicitudes.')); return; }
    const cambiar = async (c, estado) => {
      const { error: e } = await tabla('contactos_web').update({ estado }).eq('id', c.id);
      if (e) avisar(e.message, 'error'); else pintar();
    };
    zona.append(data.length ? data.map((c) => h('div', { clase: 'tarjeta', estilo: 'margin-bottom:10px' },
      h('div', { clase: 'acciones' }, h('b', {}, c.nombre), h('span', { clase: 'chip' }, c.perfil), c.institucion ? h('span', { clase: 'nota' }, c.institucion) : '',
        h('span', { clase: 'nota' }, new Date(c.created_at).toLocaleString('es-CO'))),
      h('p', {}, c.mensaje), h('p', { clase: 'nota' }, `${c.correo}${c.telefono ? ' · ' + c.telefono : ''}`),
      h('div', { clase: 'acciones' }, c.estado !== 'en_gestion' ? h('button', { clase: 'btn btn-borde btn-chico', onclick: () => cambiar(c, 'en_gestion') }, 'En gestión') : '',
        c.estado !== 'cerrado' ? h('button', { clase: 'btn btn-borde btn-chico', onclick: () => cambiar(c, 'cerrado') }, 'Cerrar') : '')))
      : h('div', { clase: 'proximo' }, 'No hay solicitudes con este filtro.'));
  }
  fEst.addEventListener('change', pintar); pintar();
}
