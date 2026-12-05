// Perfil de coordinación académica: panel, grupos, crear grupo, programación, preguntas, personal, histórico, nómina, asistencia
import { h, vaciar, avisar, confirmar, fechaHora, numero } from '../ui.js';
import { tabla, rpc, funcion } from '../supa.js';
import { pesos } from './comun.js';

const AREA = { LC: 'Lectura Crítica', MA: 'Matemáticas', SC: 'Sociales y Ciudadanas', CN: 'Ciencias Naturales', IN: 'Inglés' };
const kpi = (v, t, sub) => h('div', { clase: 'tarjeta kpi' }, h('div', { clase: 'valor' }, v), h('div', { clase: 'etq' }, t), sub ? h('div', { clase: 'nota' }, sub) : '');
const campo = (etq, el, ancho) => h('div', { clase: 'campo', estilo: ancho ? `min-width:${ancho}px` : '' }, h('label', {}, etq), el);
const hoy = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);

async function grupos() {
  const { data } = await tabla('grupos').select('id, nombre, grado, anio, salon, colegio_id, curso_id, fecha_inicio, fecha_fin, activo, colegios(nombre), cursos(nombre)').order('nombre');
  return data || [];
}
async function selectorGrupo(cont, alElegir) {
  const gs = await grupos();
  if (!gs.length) { cont.append(h('div', { clase: 'proximo' }, 'No hay grupos.')); return; }
  const sel = h('select', {}, gs.map((g) => h('option', { value: g.id }, `${g.colegios?.nombre || ''} · ${g.nombre}`)));
  const zona = h('div');
  sel.addEventListener('change', () => { vaciar(zona); alElegir(zona, gs.find((g) => g.id === sel.value)); });
  cont.append(h('div', { clase: 'filtros' }, campo('Grupo', sel, 320)), zona);
  alElegir(zona, gs[0]);
}

// ---------------- Panel ----------------
export async function seccionPanel(cont) {
  cont.append(h('h1', {}, 'Panel académico'), h('p', { clase: 'intro' }, 'Resumen de grupos, clases, asistencia y simulacros.'));
  const desde = hoy(); const hasta = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const hace30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const [gs, { count: est }, { data: prox }, { data: sinArea }, { data: asis }, { data: apls }] = await Promise.all([
    grupos(), tabla('grupo_estudiantes').select('estudiante_id', { count: 'exact', head: true }).eq('activo', true),
    tabla('clases').select('id').gte('fecha', desde).lte('fecha', hasta),
    tabla('clases').select('id, numero, fecha, grupos(nombre, colegios(nombre))').gte('fecha', desde).lte('fecha', hasta).is('area', null).order('fecha'),
    tabla('asistencia').select('estado').gte('registrado_at', hace30),
    tabla('v_aplicaciones').select('*').in('estado', ['programada', 'abierta']).order('inicio_s1')]);
  const a = asis || [];
  const pct = a.length ? Math.round(100 * a.filter((x) => x.estado !== 'ausente').length / a.length) : null;
  cont.append(h('div', { clase: 'rejilla' }, kpi(numero(gs.filter((g) => g.activo).length), 'Grupos activos'), kpi(numero(est), 'Estudiantes inscritos'),
    kpi(numero((prox || []).length), 'Clases en los próximos 14 días'), kpi(pct != null ? pct + '%' : '—', 'Asistencia (últimos 30 días)'),
    kpi(numero((sinArea || []).length), 'Clases próximas sin área', 'Asígnelas en Programación')),
    h('div', { clase: 'dos-col' },
      h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Próximos simulacros'), (apls || []).length ? apls.map((x) => h('div', { clase: 'fila-mov' },
        h('span', {}, `${x.simulacro} · ${x.colegios || ''} ${x.grupos || ''}`), h('b', {}, x.inicio_s1 ? fechaHora(x.inicio_s1) : 'Sin fecha'))) : h('p', { clase: 'nota' }, 'No hay simulacros programados.')),
      h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Clases sin área asignada'), (sinArea || []).length ? sinArea.slice(0, 10).map((c) => h('div', { clase: 'fila-mov' },
        h('span', {}, `${c.grupos?.colegios?.nombre || ''} ${c.grupos?.nombre || ''} · Clase ${c.numero}`), h('b', {}, c.fecha))) : h('p', { clase: 'nota' }, 'Todas las clases próximas tienen área.'))));
}

// ---------------- Grupos ----------------
export async function seccionGrupos(cont, sesion) {
  cont.append(h('h1', {}, 'Grupos'));
  const gs = await grupos();
  const { data: ge } = await tabla('grupo_estudiantes').select('grupo_id').eq('activo', true);
  const n = {}; (ge || []).forEach((x) => { n[x.grupo_id] = (n[x.grupo_id] || 0) + 1; });
  const detalle = h('div');
  cont.append(h('div', { clase: 'rejilla' }, gs.map((g) => h('button', { clase: 'tarjeta', estilo: 'text-align:left;cursor:pointer', onclick: () => verGrupo(detalle, g, sesion) },
    h('div', { clase: 'nota' }, g.colegios?.nombre || ''), h('h3', { estilo: 'margin:4px 0' }, `Grupo ${g.nombre}`),
    h('div', {}, g.cursos?.nombre || ''), h('div', { clase: 'nota' }, `${n[g.id] || 0} estudiantes · ${g.salon || ''}`)))), detalle);
}
async function verGrupo(zona, g, sesion) {
  vaciar(zona);
  const { data } = await tabla('grupo_estudiantes').select('estudiante_id, fecha_ingreso, perfiles(nombres, apellidos, documento, tipo_documento, alias, correo)').eq('grupo_id', g.id).eq('activo', true);
  const filas = (data || []).sort((a, b) => (a.perfiles?.apellidos || '').localeCompare(b.perfiles?.apellidos || ''));
  zona.append(h('h2', {}, `${g.colegios?.nombre || ''} · Grupo ${g.nombre}`),
    formUsuario('estudiante', { colegio_id: g.colegio_id, grupo_id: g.id }, () => verGrupo(zona, g, sesion)),
    h('div', { clase: 'tabla-cont' }, h('table', {}, h('thead', {}, h('tr', {}, ['Estudiante', 'Documento', 'Alias', 'Ingreso', 'Acudiente'].map((x) => h('th', {}, x)))),
      h('tbody', {}, filas.map((f) => h('tr', {}, h('td', {}, h('b', {}, `${f.perfiles?.nombres || ''} ${f.perfiles?.apellidos || ''}`)),
        h('td', {}, `${f.perfiles?.tipo_documento || ''} ${f.perfiles?.documento || ''}`), h('td', {}, f.perfiles?.alias || '—'), h('td', {}, f.fecha_ingreso || ''),
        h('td', {}, h('button', { clase: 'btn btn-borde btn-chico', onclick: (e) => {
          const fila = e.target.closest('tr'); const extra = h('tr', {}, h('td', { colspan: '5' }, formUsuario('padre', { colegio_id: g.colegio_id, estudiante_id: f.estudiante_id }, () => extra.remove(), true)));
          fila.after(extra);
        } }, '+ Acudiente'))))))));
}

export function formUsuario(rol, extra, alCrear, abierto = false) {
  const nombres = h('input', {}); const apellidos = h('input', {}); const doc = h('input', { inputmode: 'numeric' }); const correo = h('input', { type: 'email' });
  const area = h('select', {}, h('option', { value: '' }, '—'), Object.entries(AREA).map(([k, v]) => h('option', { value: v }, v)));
  const t = { estudiante: 'Agregar estudiante', padre: 'Agregar acudiente', docente: 'Crear docente', examinador: 'Crear examinador', colegio: 'Crear usuario del colegio (rector o coordinador)' }[rol] || 'Crear usuario';
  const res = h('div', { clase: 'nota' });
  return h('details', { clase: 'tarjeta', estilo: 'margin:10px 0', open: abierto }, h('summary', {}, h('b', {}, '+ ' + t)),
    h('div', { clase: 'filtros', estilo: 'margin-top:10px' }, campo('Nombres', nombres), campo('Apellidos', apellidos), campo('Documento', doc),
      campo(rol === 'estudiante' ? 'Correo (opcional)' : 'Correo', correo, 220), rol === 'docente' ? campo('Área', area) : ''),
    h('button', { clase: 'btn btn-primario btn-chico', onclick: async () => {
      const r = await funcion('crear-usuario', { rol, nombres: nombres.value, apellidos: apellidos.value, documento: doc.value, correo: correo.value, area: area.value || null,
        redirect: location.origin + location.pathname, ...extra });
      if (r.error) { avisar(r.error.message, 'error'); return; }
      vaciar(res).append(h('span', {}, 'Usuario creado.', r.data.enlace ? [' Envíele este enlace para que cree su contraseña: ', h('input', { value: r.data.enlace, readonly: true, estilo: 'width:100%' })] : ' Entra al simulacro con su documento y el código.'));
      avisar('Usuario creado.'); if (!r.data.enlace) setTimeout(alCrear, 800);
    } }, 'Crear'), res,
    h('p', { clase: 'nota' }, 'Los datos de menores se tratan con la autorización de la familia (Ley 1581).'));
}

// ---------------- Crear grupo ----------------
export async function seccionCrearGrupo(cont) {
  cont.append(h('h1', {}, 'Crear grupo'), h('p', { clase: 'intro' }, 'Cree el grupo y genere sus clases. El área de cada clase se asigna después en Programación.'));
  const [{ data: cols }, { data: cursos }] = await Promise.all([tabla('colegios').select('id, nombre').order('nombre'), tabla('cursos').select('id, nombre, numero_clases').eq('activo', true)]);
  const col = h('select', {}, (cols || []).map((c) => h('option', { value: c.id }, c.nombre)));
  const curso = h('select', {}, (cursos || []).map((c) => h('option', { value: c.id }, c.nombre)));
  const nombre = h('input', { placeholder: '11A' }); const grado = h('input', { type: 'number', value: '11', min: '1', max: '11' });
  const salon = h('input', {}); const ini = h('input', { type: 'date' }); const fin = h('input', { type: 'date' });
  const hi = h('input', { type: 'time', value: '08:00' }); const hf = h('input', { type: 'time', value: '10:00' }); const nclases = h('input', { type: 'number', value: '25' });
  cont.append(h('div', { clase: 'tarjeta', estilo: 'max-width:820px' },
    h('div', { clase: 'filtros' }, campo('Colegio', col, 240), campo('Curso', curso, 240), campo('Nombre del grupo', nombre), campo('Grado', grado)),
    h('div', { clase: 'filtros' }, campo('Salón', salon), campo('Primera clase', ini), campo('Fin', fin)),
    h('div', { clase: 'filtros' }, campo('Hora inicio', hi), campo('Hora fin', hf), campo('Número de clases (semanales)', nclases)),
    h('button', { clase: 'btn btn-primario', onclick: async () => {
      if (!nombre.value || !ini.value) { avisar('Escriba el nombre y la fecha de la primera clase.', 'error'); return; }
      const { data: g, error } = await tabla('grupos').insert({ colegio_id: col.value, curso_id: curso.value || null, nombre: nombre.value, grado: Number(grado.value),
        salon: salon.value || null, fecha_inicio: ini.value, fecha_fin: fin.value || null }).select().single();
      if (error) { avisar(error.message, 'error'); return; }
      const r = await rpc('generar_clases', { p_grupo: g.id, p_primera: ini.value, p_hora_inicio: hi.value, p_hora_fin: hf.value, p_numero: Number(nclases.value) || 25, p_por_isla: 5, p_cada_dias: 7 });
      avisar(r.error ? 'Grupo creado, pero no se generaron las clases: ' + r.error.message : `Grupo ${g.nombre} creado con ${r.data} clases.`, r.error ? 'error' : '');
    } }, 'Crear grupo y generar clases')));
}

// ---------------- Preguntas de clase ----------------
export async function seccionPreguntas(cont) {
  cont.append(h('h1', {}, 'Preguntas de clase'), h('p', { clase: 'intro' }, 'Asigne preguntas a cada clase: el docente las usa en las dinámicas y en «Presentar preguntas». La carga desde PowerPoint, Word o PDF se habilita con el procesador de archivos.'));
  await selectorGrupo(cont, async (zona, g) => {
    const { data: clases } = await tabla('clases').select('id, numero, fecha, area, tema').eq('grupo_id', g.id).order('numero');
    const sel = h('select', {}, (clases || []).map((c) => h('option', { value: c.id }, `Clase ${c.numero} · ${c.fecha} · ${AREA[c.area] || 'Sin área'} · ${c.tema || ''}`)));
    const lista = h('div');
    const cargar = async () => {
      const c = (clases || []).find((x) => x.id === sel.value);
      const { data: qs } = await tabla('preguntas_clase').select('*').eq('clase_id', sel.value).order('orden');
      vaciar(lista).append(
        (qs || []).map((q, i) => h('div', { clase: 'tarjeta', estilo: 'margin-bottom:8px' }, h('b', {}, `${i + 1}. `), q.enunciado,
          h('ol', { type: 'A' }, (q.opciones || []).map((o, k) => h('li', { estilo: k === q.clave ? 'font-weight:800;color:#2E7D32' : '' }, o))),
          h('button', { clase: 'btn btn-peligro btn-chico', onclick: async () => { if (!await confirmar('Quitar pregunta', '¿Quitar esta pregunta de la clase?', 'Quitar')) return; await tabla('preguntas_clase').delete().eq('id', q.id); cargar(); } }, 'Quitar'))),
        formPregunta(c, (qs || []).length + 1, cargar));
    };
    sel.addEventListener('change', cargar);
    zona.append(h('div', { clase: 'filtros' }, campo('Clase', sel, 420)), lista);
    if (clases?.length) cargar();
  });
}
function formPregunta(c, orden, alGuardar) {
  const enun = h('textarea', { rows: '3', estilo: 'width:100%', placeholder: 'Enunciado (incluya el contexto si es corto)' });
  const ops = [0, 1, 2, 3].map((k) => h('input', { placeholder: `Opción ${'ABCD'[k]}`, estilo: 'width:100%' }));
  const clave = h('select', {}, [0, 1, 2, 3].map((k) => h('option', { value: k }, 'ABCD'[k])));
  const comp = h('input', { placeholder: 'Competencia' }); const expl = h('input', { placeholder: 'Explicación corta (opcional)', estilo: 'width:100%' });
  return h('details', { clase: 'tarjeta' }, h('summary', {}, h('b', {}, '+ Agregar pregunta')), enun, ops,
    h('div', { clase: 'filtros', estilo: 'margin-top:8px' }, campo('Respuesta correcta', clave), campo('Competencia', comp, 240)), expl,
    h('button', { clase: 'btn btn-primario btn-chico', estilo: 'margin-top:8px', onclick: async () => {
      if (!enun.value.trim() || ops.some((o) => !o.value.trim())) { avisar('Complete el enunciado y las cuatro opciones.', 'error'); return; }
      const { error } = await tabla('preguntas_clase').insert({ clase_id: c.id, orden, area: c.area, competencia: comp.value || null, enunciado: enun.value.trim(),
        opciones: ops.map((o) => o.value.trim()), clave: Number(clave.value), explicacion: expl.value || null });
      if (error) avisar(error.message, 'error'); else { avisar('Pregunta agregada.'); alGuardar(); }
    } }, 'Guardar pregunta'));
}

// ---------------- Docentes y examinadores ----------------
export async function seccionPersonal(cont) {
  cont.append(h('h1', {}, 'Docentes y examinadores'), h('p', { clase: 'intro' }, 'Valor hora aprobado por el máster y horas causadas (clases dictadas y simulacros cerrados).'));
  const { data } = await tabla('v_personal').select('*').order('rol').order('nombre');
  cont.append(h('div', { clase: 'dos-col' }, formUsuario('docente', {}, () => { vaciar(cont); seccionPersonal(cont); }), formUsuario('examinador', {}, () => { vaciar(cont); seccionPersonal(cont); })),
    h('div', { clase: 'tabla-cont' }, h('table', {}, h('thead', {}, h('tr', {}, ['Nombre', 'Perfil', 'Área', 'Colegios', 'Valor hora', 'Horas', 'Sin liquidar'].map((x) => h('th', {}, x)))),
      h('tbody', {}, (data || []).map((p) => h('tr', {}, h('td', {}, h('b', {}, p.nombre), h('div', { clase: 'nota' }, p.correo || '')), h('td', {}, p.rol), h('td', {}, p.area || '—'),
        h('td', { clase: 'nota' }, p.colegios || ''), h('td', {}, p.valor_hora ? pesos(p.valor_hora) : h('span', { clase: 'chip demo' }, 'Sin aprobar'), p.valor_propuesto ? h('div', { clase: 'nota' }, `Propuesto: ${pesos(p.valor_propuesto)}`) : ''),
        h('td', {}, numero(p.horas)), h('td', {}, numero(p.horas_sin_liquidar))))))));
}

// ---------------- Histórico (y carga de puntajes en papel) ----------------
export async function seccionHistorico(cont) {
  cont.append(h('h1', {}, 'Histórico de simulacros'), h('p', { clase: 'intro' }, 'Todas las aplicaciones. Para las de papel puede pegar los puntajes desde Excel (documento y las cinco pruebas).'));
  const { data } = await tabla('v_aplicaciones').select('*').order('inicio_s1', { ascending: false });
  const sel = h('select', {}, (data || []).filter((a) => a.modalidad === 'papel').map((a) => h('option', { value: a.id }, `${a.nombre} · ${a.estado} · ${a.con_resultado} con resultado`)));
  const texto = h('textarea', { rows: '6', estilo: 'width:100%;font-family:monospace', placeholder: 'documento\tLC\tMA\tSC\tCN\tIN\n1000000001\t61\t55\t48\t52\t60' });
  const res = h('div');
  cont.append(h('details', { clase: 'tarjeta', estilo: 'margin-bottom:14px' }, h('summary', {}, h('b', {}, 'Cargar puntajes en papel')),
    h('div', { clase: 'filtros', estilo: 'margin-top:10px' }, campo('Simulacro', sel, 420)),
    h('p', { clase: 'nota' }, 'Copie desde Excel las columnas en este orden: documento, Lectura Crítica, Matemáticas, Sociales, Ciencias, Inglés (puntajes de 0 a 100). La primera fila puede ser de títulos.'),
    texto, h('button', { clase: 'btn btn-primario', estilo: 'margin-top:8px', onclick: async () => {
      const filas = texto.value.split(/\r?\n/).map((l) => l.split(/[\t;,]/).map((x) => x.trim())).filter((c) => /^\d{5,}$/.test(c[0]))
        .map((c) => ({ documento: c[0], LC: c[1], MA: c[2], SC: c[3], CN: c[4], IN: c[5] }));
      if (!filas.length) { avisar('No encontré filas con documento.', 'error'); return; }
      if (!await confirmar('Cargar puntajes', `Se cargarán ${filas.length} estudiantes y se recalcularán global, niveles y posiciones.`, 'Cargar')) return;
      const r = await rpc('cargar_puntajes_papel', { p_aplicacion: sel.value, p_filas: filas });
      if (r.error) { avisar(r.error.message, 'error'); return; }
      vaciar(res).append(h('p', {}, `Cargados: ${r.data.cargados}.`), (r.data.errores || []).map((e) => h('div', { clase: 'error' }, `${e.documento}: ${e.error}`)));
    } }, 'Cargar'), res),
    h('div', { clase: 'tabla-cont' }, h('table', {}, h('thead', {}, h('tr', {}, ['Fecha', 'Simulacro', 'Colegios y grupos', 'Modalidad', 'Estado', 'Resultados', 'Publicados'].map((x) => h('th', {}, x)))),
      h('tbody', {}, (data || []).map((a) => h('tr', {}, h('td', {}, a.inicio_s1 ? fechaHora(a.inicio_s1) : '—'), h('td', {}, h('b', {}, a.simulacro)), h('td', { clase: 'nota' }, `${a.colegios || ''} · ${a.grupos || ''}`),
        h('td', {}, a.modalidad === 'papel' ? 'Papel' : 'En línea'), h('td', {}, h('span', { clase: 'chip' }, a.estado)), h('td', {}, numero(a.con_resultado)), h('td', {}, a.resultados_publicados ? 'Sí' : 'No')))))));
}

// ---------------- Nómina (consulta de desprendibles) ----------------
export async function seccionNomina(cont) {
  cont.append(h('h1', {}, 'Nómina'), h('p', { clase: 'intro' }, 'Liquidaciones por periodo (las liquida y paga administración). Formato del desprendible provisional hasta recibir el modelo de Fabio Pardo.'));
  const { data } = await tabla('v_desprendibles').select('*').order('inicio', { ascending: false }).order('persona');
  const periodos = [...new Set((data || []).map((d) => d.periodo))];
  for (const p of periodos) {
    const filas = data.filter((d) => d.periodo === p);
    cont.append(h('h3', {}, p), h('div', { clase: 'tabla-cont', estilo: 'margin-bottom:14px' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Persona', 'Perfil', 'Horas', 'Bruto', 'Retención', 'Neto', 'Estado', ''].map((x) => h('th', {}, x)))),
      h('tbody', {}, filas.map((d) => h('tr', {}, h('td', {}, h('b', {}, d.persona)), h('td', {}, d.rol), h('td', {}, numero(d.horas)), h('td', {}, pesos(d.bruto)), h('td', {}, pesos(d.retencion)),
        h('td', {}, h('b', {}, pesos(d.neto))), h('td', {}, h('span', { clase: 'chip' + (d.estado === 'pagado' ? ' lima' : '') }, d.estado)),
        h('td', {}, h('button', { clase: 'btn btn-borde btn-chico', onclick: () => desprendible(d) }, 'Desprendible'))))))));
  }
  if (!periodos.length) cont.append(h('div', { clase: 'proximo' }, 'Aún no hay liquidaciones.'));
}
export function desprendible(d) {
  const velo = h('div', { clase: 'velo', onclick: (e) => { if (e.target === velo) velo.remove(); } }, h('div', { clase: 'dialogo', estilo: 'width:min(640px,100%);max-height:90vh;overflow:auto' },
    h('div', { clase: 'juego-cab' }, h('img', { src: 'icons/marca.png', alt: '', width: '40' }), h('div', {}, h('b', {}, 'Fabio Pardo Centro Educativo'), h('div', { clase: 'nota' }, 'Desprendible de pago · formato provisional'))),
    h('dl', { clase: 'dato-sesion', estilo: 'margin:14px 0' }, h('dt', {}, 'Nombre'), h('dd', {}, d.persona), h('dt', {}, 'Documento'), h('dd', {}, `${d.tipo_documento || ''} ${d.documento || ''}`),
      h('dt', {}, 'Periodo'), h('dd', {}, `${d.periodo} (${d.inicio} a ${d.fin})`), h('dt', {}, 'Perfil'), h('dd', {}, d.rol)),
    h('table', {}, h('thead', {}, h('tr', {}, ['Fecha', 'Concepto', 'Horas', 'Valor hora', 'Valor'].map((x) => h('th', {}, x)))),
      h('tbody', {}, (d.detalle || []).map((x) => h('tr', {}, h('td', {}, x.fecha), h('td', {}, x.descripcion || ''), h('td', {}, x.horas), h('td', {}, pesos(x.valor_hora)), h('td', {}, pesos(x.valor)))))),
    h('dl', { clase: 'dato-sesion', estilo: 'margin-top:14px' }, h('dt', {}, 'Total bruto'), h('dd', {}, pesos(d.bruto)), h('dt', {}, `Retención (${d.retencion_pct}%)`), h('dd', {}, pesos(d.retencion)),
      h('dt', {}, 'Otras deducciones'), h('dd', {}, pesos(d.otras_deducciones)), h('dt', {}, 'Neto a pagar'), h('dd', {}, pesos(d.neto)),
      h('dt', {}, 'Estado'), h('dd', {}, d.estado === 'pagado' ? `Pagado el ${d.fecha_pago} · ${d.medio_pago || ''}` : 'Pendiente')),
    h('div', { clase: 'botones' }, h('button', { clase: 'btn btn-borde', onclick: () => window.print() }, 'Imprimir'), h('button', { clase: 'btn btn-primario', onclick: () => velo.remove() }, 'Cerrar'))));
  document.body.append(velo);
}

// ---------------- Asistencia por grupo ----------------
export async function seccionAsistenciaGrupo(cont) {
  cont.append(h('h1', {}, 'Asistencia'), h('p', { clase: 'intro' }, 'Asistencia de cada estudiante en las clases dictadas.'));
  await selectorGrupo(cont, async (zona, g) => {
    const { data } = await rpc('asistencia_grupo', { p_grupo: g.id });
    const clases = [...new Map((data || []).map((x) => [x.clase_id, x])).values()].sort((a, b) => a.numero - b.numero);
    const est = [...new Map((data || []).map((x) => [x.estudiante_id, x.estudiante])).entries()];
    const S = { presente: ['✓', '#2E7D32'], tarde: ['T', '#B26A00'], ausente: ['✗', '#C62828'] };
    zona.append(h('div', { clase: 'tabla-cont' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Estudiante'), clases.map((c) => h('th', { title: c.fecha }, c.numero)), h('th', {}, '%'))),
      h('tbody', {}, est.map(([id, nombre]) => {
        const fil = (data || []).filter((x) => x.estudiante_id === id);
        const pct = fil.length ? Math.round(100 * fil.filter((x) => x.estado && x.estado !== 'ausente').length / fil.length) : 0;
        return h('tr', {}, h('td', {}, h('b', {}, nombre)), clases.map((c) => { const e = fil.find((x) => x.clase_id === c.clase_id)?.estado; return h('td', { estilo: `color:${S[e]?.[1] || '#999'};font-weight:800;text-align:center` }, S[e]?.[0] || '·'); }),
          h('td', { estilo: pct < 80 ? 'color:#C62828;font-weight:800' : '' }, pct + '%'));
      })))), h('p', { clase: 'nota' }, '✓ presente · T tarde · ✗ ausente · · sin registro'));
  });
}

// ---------------- Programación (por grupo) ----------------
export async function seccionProgramacionCoord(cont, sesion) {
  const m = await import('./comun.js');
  return m.seccionCronograma(cont, sesion);
}
