// Perfil del examinador: asignaciones, llamado a lista y novedades (con foto)
import { h, vaciar, avisar, fechaHora, numero } from '../ui.js';
import { tabla, rpc, sb } from '../supa.js';

async function selector(cont, alElegir) {
  const { data } = await rpc('mis_asignaciones');
  if (!data?.length) { cont.append(h('div', { clase: 'proximo' }, 'No tiene simulacros asignados.')); return []; }
  const sel = h('select', {}, data.map((a) => h('option', { value: a.id }, `${a.nombre} · ${a.inicio ? fechaHora(a.inicio) : 'sin fecha'}`)));
  const zona = h('div');
  sel.addEventListener('change', () => { vaciar(zona); alElegir(zona, data.find((a) => a.id === sel.value)); });
  cont.append(h('div', { clase: 'filtros' }, h('div', { clase: 'campo', estilo: 'min-width:320px;flex:1' }, h('label', {}, 'Simulacro'), sel)), zona);
  alElegir(zona, data[0]);
  return data;
}

export async function seccionAsignaciones(cont) {
  cont.append(h('h1', {}, 'Mis asignaciones'), h('p', { clase: 'intro' }, 'Simulacros que le asignó coordinación: lugar, horario y grupos.'));
  const { data } = await rpc('mis_asignaciones');
  cont.append(h('div', { clase: 'rejilla' }, (data || []).map((a) => h('div', { clase: 'tarjeta' },
    h('div', { clase: 'nota' }, a.inicio ? fechaHora(a.inicio) : 'Sin fecha'), h('h3', { estilo: 'margin:4px 0' }, a.nombre),
    h('div', {}, `${a.colegios || ''} · ${a.grupos || ''}`), h('div', { clase: 'nota' }, `${a.lugar || ''} · ${numero(a.estudiantes)} estudiantes`),
    a.codigo ? h('div', { estilo: 'margin-top:6px' }, 'Código en línea: ', h('b', {}, a.codigo)) : '',
    h('span', { clase: 'chip' }, a.estado)))));
  if (!data?.length) cont.append(h('div', { clase: 'proximo' }, 'No tiene asignaciones.'));
}

export async function seccionLista(cont) {
  cont.append(h('h1', {}, 'Llamar a lista'));
  await selector(cont, async (zona, a) => {
    let sesion = 1;
    const tabs = h('div', { clase: 'pestanas', estilo: 'max-width:300px' });
    const cuerpo = h('div');
    const pintarTabs = () => { vaciar(tabs); [1, 2].forEach((s) => tabs.append(h('button', { 'aria-selected': String(s === sesion), onclick: () => { sesion = s; pintarTabs(); cargar(); } }, `Sesión ${s}`))); };
    async function cargar() {
      const { data } = await rpc('lista_aplicacion', { p_aplicacion: a.id, p_sesion: sesion });
      const resumen = h('p', { clase: 'nota' });
      const est = {}; (data || []).forEach((x) => { est[x.estudiante_id] = x.estado; });
      const pintarResumen = () => { const v = Object.values(est); resumen.textContent = `Presentes ${v.filter((x) => x === 'presente').length} · Tarde ${v.filter((x) => x === 'tarde').length} · Ausentes ${v.filter((x) => x === 'ausente').length} · Sin llamar ${v.filter((x) => !x).length}`; };
      pintarResumen();
      vaciar(cuerpo).append(resumen, h('div', { clase: 'tabla-cont' }, h('table', {}, h('thead', {}, h('tr', {}, ['Estudiante', 'Documento', 'Grupo', 'Asistencia'].map((x) => h('th', {}, x)))),
        h('tbody', {}, (data || []).map((x) => {
          const celda = h('td', {});
          const pintar = () => vaciar(celda).append(h('div', { clase: 'acciones' }, [['presente', 'Presente'], ['tarde', 'Tarde'], ['ausente', 'Ausente']].map(([k, t]) =>
            h('button', { clase: 'btn btn-chico ' + (est[x.estudiante_id] === k ? 'btn-primario' : 'btn-borde'), onclick: async () => {
              const { error } = await tabla('asistencia_aplicacion').upsert({ aplicacion_id: a.id, estudiante_id: x.estudiante_id, sesion, estado: k }, { onConflict: 'aplicacion_id,estudiante_id,sesion' });
              if (error) { avisar(error.message, 'error'); return; }
              est[x.estudiante_id] = k; pintar(); pintarResumen();
            } }, t))));
          pintar();
          return h('tr', {}, h('td', {}, h('b', {}, x.estudiante)), h('td', {}, x.documento || ''), h('td', {}, x.grupo), celda);
        })))));
    }
    pintarTabs();
    zona.append(tabs, cuerpo);
    cargar();
  });
}

export async function seccionNovedades(cont, sesion) {
  cont.append(h('h1', {}, 'Novedades'), h('p', { clase: 'intro' }, 'Registre lo que pase durante el simulacro. Puede adjuntar una foto (no fotografíe a los estudiantes).'));
  await selector(cont, async (zona, a) => {
    const { data } = await tabla('novedades_aplicacion').select('*').eq('aplicacion_id', a.id).order('created_at', { ascending: false });
    const tipo = h('select', {}, [['general', 'General'], ['material', 'Material'], ['estudiante', 'Estudiante'], ['instalaciones', 'Instalaciones'], ['tiempo', 'Tiempo']].map(([k, t]) => h('option', { value: k }, t)));
    const texto = h('textarea', { rows: '3', estilo: 'width:100%' });
    const foto = h('input', { type: 'file', accept: 'image/*', capture: 'environment' });
    zona.append(h('div', { clase: 'tarjeta', estilo: 'max-width:620px;margin-bottom:14px' }, h('div', { clase: 'filtros' }, h('div', { clase: 'campo' }, h('label', {}, 'Tipo'), tipo)), texto, foto,
      h('button', { clase: 'btn btn-primario', estilo: 'margin-top:8px', onclick: async () => {
        if (!texto.value.trim()) { avisar('Escriba la novedad.', 'error'); return; }
        let ruta = null;
        if (foto.files[0]) {
          ruta = `novedades/${a.id}/${Date.now()}.${(foto.files[0].name.split('.').pop() || 'jpg').toLowerCase()}`;
          const { error: e1 } = await sb.storage.from('simulacros').upload(ruta, foto.files[0]);
          if (e1) { avisar('No se pudo subir la foto: ' + e1.message, 'error'); ruta = null; }
        }
        const { error } = await tabla('novedades_aplicacion').insert({ aplicacion_id: a.id, tipo: tipo.value, texto: texto.value.trim(), foto: ruta });
        if (error) avisar(error.message, 'error'); else { avisar('Novedad registrada.'); vaciar(zona); seccionNovedadesLista(zona, a); }
      } }, 'Registrar novedad')));
    seccionNovedadesLista(zona, a, data);
  });
}
async function seccionNovedadesLista(zona, a, datos) {
  const data = datos || (await tabla('novedades_aplicacion').select('*').eq('aplicacion_id', a.id).order('created_at', { ascending: false })).data;
  zona.append(h('div', {}, (data || []).length ? data.map((n) => h('div', { clase: 'tarjeta', estilo: 'margin-bottom:8px' }, h('span', { clase: 'chip' }, n.tipo), ' ', h('small', { clase: 'nota' }, fechaHora(n.created_at)),
    h('p', { estilo: 'margin:6px 0 0' }, n.texto), n.foto ? h('p', { clase: 'nota' }, '📷 Foto adjunta') : '')) : h('p', { clase: 'nota' }, 'Sin novedades registradas.')));
}
