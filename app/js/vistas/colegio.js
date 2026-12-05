// Portal del colegio (rector o coordinador): Inicio, Mi plan y Premium · Tableros a la medida
import { h, vaciar, avisar, pedirTexto, numero, fechaHora } from '../ui.js';
import { tabla, rpc } from '../supa.js';
import { tablaDatos, botonCSV } from '../tabla.js';
import { grafica, COLORES } from '../graficas.js';
import { selectorColegio } from './comun.js';

const AREA = { LC: 'Lectura Crítica', MA: 'Matemáticas', SC: 'Sociales y Ciudadanas', CN: 'Ciencias Naturales', IN: 'Inglés' };
const PLAN = { basico: 'Básico', estandar: 'Estándar', premium: 'Premium' };
const campo = (etq, el, ancho) => h('div', { clase: 'campo', estilo: ancho ? `min-width:${ancho}px` : '' }, h('label', {}, etq), el);
const kpi = (valor, etq) => h('div', { clase: 'tarjeta kpi' }, h('div', { clase: 'valor' }, valor ?? '—'), h('div', { clase: 'etq' }, etq));

function pestanas(opciones, alCambiar) {
  const cont = h('div', { clase: 'pestanas', role: 'tablist', estilo: 'max-width:760px' });
  let act = opciones[0];
  const pintar = () => { vaciar(cont); opciones.forEach((o) => cont.append(h('button', { role: 'tab', 'aria-selected': String(o === act), onclick: () => { act = o; pintar(); alCambiar(o); } }, o))); };
  pintar();
  return cont;
}

// ===================== INICIO =====================
export async function seccionInicioColegio(cont) {
  cont.append(h('h1', {}, 'Inicio'));
  await selectorColegio(cont, async (zona, col) => {
    if (!col) return;
    const { data: r, error } = await rpc('resumen_colegio', { p_colegio: col.id });
    if (error || !r) { zona.append(h('div', { clase: 'proximo' }, 'No fue posible cargar el resumen del colegio.')); return; }
    const u = r.ultimo;
    zona.append(h('div', { clase: 'rejilla', estilo: 'margin-top:12px' },
      kpi(numero(r.estudiantes), 'Estudiantes en preparación'), kpi(numero(r.grupos), 'Grupos activos'),
      kpi(r.asistencia != null ? `${r.asistencia} %` : '—', 'Asistencia a clases'),
      kpi(u ? numero(u.promedio) : '—', u ? `Promedio global · ${u.simulacro}` : 'Aún sin simulacros calificados')),
      u ? h('p', { clase: 'nota' }, `Último simulacro: ${u.simulacro} · ${u.fecha ? fechaHora(u.fecha) : ''} · ${numero(u.estudiantes)} estudiantes con resultado. Puntaje global de 0 a 500.`) : '',
      h('h3', {}, 'Próximas fechas'),
      (r.proximas || []).length ? h('ul', { clase: 'lista-limpia' }, r.proximas.map((p) => h('li', {}, h('b', {}, fechaHora(p.fecha)), ` · ${p.titulo}`)))
        : h('p', { clase: 'nota' }, 'No hay simulacros ni socializaciones programados.'),
      h('div', { clase: 'acciones', estilo: 'margin-top:12px' },
        col.constructor_ia ? h('span', { clase: 'chip lima' }, 'Constructor IA activo') : '',
        col.tableros_medida ? h('span', { clase: 'chip lima' }, 'Tableros a la medida activos') : ''));
  });
}

// ===================== MI PLAN =====================
export async function seccionMiPlan(cont) {
  cont.append(h('h1', {}, 'Mi plan'));
  await selectorColegio(cont, async (zona, col) => {
    if (!col) return;
    const { data: cupo } = await rpc('mis_colegios_constructor');
    const c = (cupo || []).find((x) => x.id === col.id);
    const servicio = (nombre, activo, detalle) => h('div', { clase: 'tarjeta', estilo: 'margin-bottom:10px' },
      h('div', { clase: 'acciones' }, h('b', {}, nombre), h('span', { clase: 'chip' + (activo ? ' lima' : '') }, activo ? 'Contratado' : 'No contratado')), h('p', { clase: 'nota' }, detalle));
    zona.append(h('div', { clase: 'rejilla', estilo: 'margin:12px 0' }, kpi(PLAN[col.plan] || col.plan, 'Plan del colegio')),
      servicio('Simulacros y portal de resultados', true, 'Resultados por prueba, competencia y estudiante; monitoreo de simulacros en línea; cronograma.'),
      servicio('Premium · Constructor de preguntas con IA', col.constructor_ia, c ? `Cupo mensual: ${numero(c.cuota)} preguntas · usadas: ${numero(c.usadas)} · disponibles: ${numero(c.disponibles)}.` : 'Preguntas tipo Saber con diagramación y matriz MCE, exportables a Word y Excel.'),
      servicio('Premium · Tableros a la medida', col.tableros_medida, 'Carga de notas y pruebas propias, indicadores con metas, alertas tempranas y comparación con los simulacros por niveles.'),
      h('p', { clase: 'nota' }, 'Para cambiar de plan o contratar un servicio, comuníquese con su asesor comercial de Fabio Pardo.'));
  });
}

// ===================== TABLEROS A LA MEDIDA =====================
export async function seccionTableros(cont, sesion) {
  cont.append(h('h1', {}, 'Tableros a la medida'), h('span', { clase: 'chip lima' }, 'Premium'));
  await selectorColegio(cont, async (zona, col) => {
    if (!col) return;
    const interno = ['programador', 'coord', 'admin', 'master', 'asesor'].includes(sesion.rol);
    if (!col.tableros_medida && !interno) {
      zona.append(h('div', { clase: 'proximo', estilo: 'margin-top:12px' }, h('b', {}, 'Servicio Premium'),
        h('p', {}, 'Cargue sus notas y pruebas propias, defina indicadores con metas, reciba alertas tempranas y compare el desempeño de sus estudiantes con los simulacros por niveles.'),
        h('p', {}, 'Para activarlo, comuníquese con su asesor comercial de Fabio Pardo.')));
      return;
    }
    const area = h('div', { estilo: 'margin-top:12px' });
    zona.append(pestanas(['Indicadores', 'Cargar datos', 'Evaluaciones', 'Notas y simulacros', 'Alertas'], (t) => ver(t)), area);
    function ver(t) {
      vaciar(area);
      ({ Indicadores: indicadores, 'Cargar datos': cargar, Evaluaciones: evaluaciones, 'Notas y simulacros': niveles, Alertas: alertas })[t](area, col, () => ver(t));
    }
    ver('Indicadores');
  });
}

const TIPOS_IND = { promedio: 'Promedio de notas', pct_aprobacion: '% de aprobación', pct_superior: '% en desempeño superior', pct_bajo: '% en desempeño bajo',
  brecha_cursos: 'Brecha entre cursos (puntos)', global_simulacro: 'Promedio global del último simulacro', pct_nivel_3_4_simulacro: '% en niveles 3 y 4 (simulacros)', asistencia: '% de asistencia' };

async function indicadores(cont, col, recargar) {
  const anio = new Date().getFullYear();
  const [{ data: inds }, { data: evs }, { data: res }, { data: niv }] = await Promise.all([
    tabla('tablero_indicadores').select('*').eq('colegio_id', col.id).eq('activo', true).order('orden'),
    tabla('v_tablero_evaluaciones').select('*').eq('colegio_id', col.id).eq('anio', anio),
    rpc('resumen_colegio', { p_colegio: col.id }),
    tabla('v_notas_vs_simulacro').select('*').eq('colegio_id', col.id).eq('anio', anio).eq('fuente', 'Simulacros Fabio Pardo')]);
  const filtra = (f) => (evs || []).filter((e) => (!f.area || e.area === f.area) && (!f.grado || e.grado === Number(f.grado)) && (!f.asignatura || e.asignatura === f.asignatura));
  const pond = (lista, campoV) => { const n = lista.reduce((s, e) => s + Number(e.estudiantes || 0), 0); return n ? lista.reduce((s, e) => s + Number(e[campoV] || 0) * e.estudiantes, 0) / n : null; };
  const pctNivel = (lista, k) => { const n = lista.reduce((s, e) => s + Number(e.estudiantes || 0), 0); return n ? 100 * lista.reduce((s, e) => s + Number(e[k] || 0), 0) / n : null; };
  function valor(i) {
    const f = i.filtro || {}; const l = filtra(f);
    switch (i.tipo) {
      case 'promedio': return pond(l, 'promedio');
      case 'pct_aprobacion': return pond(l, 'pct_aprobacion');
      case 'pct_superior': return pctNivel(l, 'superior');
      case 'pct_bajo': return pctNivel(l, 'bajo');
      case 'brecha_cursos': { const p = l.map((e) => Number(e.promedio)).filter((x) => !Number.isNaN(x)); return p.length > 1 ? Math.max(...p) - Math.min(...p) : null; }
      case 'global_simulacro': return res?.ultimo?.promedio ?? null;
      case 'pct_nivel_3_4_simulacro': { const s = (niv || []).filter((x) => !f.area || x.area === f.area); const t = s.reduce((a, x) => a + Number(x.estudiantes), 0);
        return t ? 100 * s.filter((x) => x.nivel >= 3).reduce((a, x) => a + Number(x.estudiantes), 0) / t : null; }
      case 'asistencia': return res?.asistencia ?? null;
      default: return null;
    }
  }
  const tarjetas = (inds || []).map((i) => {
    const v = valor(i); const cumple = v == null || i.meta == null ? null : (i.sentido === 'subir' ? v >= i.meta : v <= i.meta);
    return h('div', { clase: 'tarjeta kpi', estilo: cumple === false ? 'border-left:5px solid #C62828' : cumple ? 'border-left:5px solid #2E7D32' : '' },
      h('div', { clase: 'valor' }, v == null ? 'Sin datos' : (Math.round(v * 10) / 10).toLocaleString('es-CO')),
      h('div', { clase: 'etq' }, i.nombre), h('div', { clase: 'nota' }, i.meta != null ? `Meta: ${i.meta} · ${cumple == null ? 'sin datos' : cumple ? 'cumple' : 'por debajo de la meta'}` : 'Sin meta definida'));
  });
  const tipo = h('select', {}, Object.entries(TIPOS_IND).map(([k, v]) => h('option', { value: k }, v)));
  const nombre = h('input', { placeholder: 'Ej.: Aprobación en Matemáticas grado 11' });
  const fArea = h('select', {}, h('option', { value: '' }, 'Todas'), Object.entries(AREA).map(([k, v]) => h('option', { value: k }, v)));
  const fGrado = h('input', { type: 'number', placeholder: 'Todos', estilo: 'width:90px' });
  const meta = h('input', { type: 'number', step: '0.1', estilo: 'width:100px' });
  const sentido = h('select', {}, h('option', { value: 'subir' }, 'Mayor es mejor'), h('option', { value: 'bajar' }, 'Menor es mejor'));
  const crear = h('button', { clase: 'btn btn-primario', onclick: async () => {
    if (!nombre.value.trim()) { avisar('Escriba el nombre del indicador.', 'error'); return; }
    const filtro = {}; if (fArea.value) filtro.area = fArea.value; if (fGrado.value) filtro.grado = Number(fGrado.value);
    const { error } = await tabla('tablero_indicadores').insert({ colegio_id: col.id, nombre: nombre.value.trim(), tipo: tipo.value, filtro,
      meta: meta.value === '' ? null : Number(meta.value), sentido: sentido.value, orden: (inds || []).length });
    if (error) avisar(error.message, 'error'); else { avisar('Indicador creado.'); recargar(); }
  } }, 'Agregar indicador');
  cont.append(h('p', { clase: 'intro' }, `Indicadores de ${anio} calculados con los datos cargados. Verde: cumple la meta; rojo: por debajo.`),
    tarjetas.length ? h('div', { clase: 'rejilla' }, tarjetas) : h('div', { clase: 'proximo' }, 'Aún no hay indicadores. Agregue el primero abajo.'),
    h('details', { estilo: 'margin-top:16px' }, h('summary', {}, 'Agregar un indicador'),
      h('div', { clase: 'tarjeta', estilo: 'margin-top:8px' }, h('div', { clase: 'filtros' }, campo('Nombre', nombre, 280), campo('Tipo', tipo, 240)),
        h('div', { clase: 'filtros' }, campo('Área', fArea), campo('Grado', fGrado), campo('Meta', meta), campo('Sentido', sentido)), crear)));
}

async function cargar(cont, col, recargar) {
  const tipo = h('select', {}, [['periodo', 'Notas de periodo'], ['prueba_propia', 'Prueba propia del colegio'], ['final', 'Nota final'], ['otro', 'Otro']].map(([k, v]) => h('option', { value: k }, v)));
  const nombre = h('input', { placeholder: 'Ej.: Periodo 2 · Química' }); const periodo = h('input', { placeholder: 'Ej.: P2', estilo: 'width:90px' });
  const asignatura = h('input', { placeholder: 'Ej.: Química' });
  const area = h('select', {}, h('option', { value: '' }, 'Ninguna'), Object.entries(AREA).map(([k, v]) => h('option', { value: k }, v)));
  const grado = h('input', { type: 'number', value: '11', estilo: 'width:80px' });
  const emin = h('input', { type: 'number', step: '0.1', value: '1', estilo: 'width:80px' }); const emax = h('input', { type: 'number', step: '0.1', value: '5', estilo: 'width:80px' });
  const datos = h('textarea', { rows: '10', estilo: 'width:100%;font-family:monospace', placeholder: 'Pegue desde Excel tres columnas: documento, curso, nota\n1012345678\t11A\t3,8\n1012345679\t11A\t4,5' });
  const boton = h('button', { clase: 'btn btn-lima' }, 'Cargar');
  const estado = h('p', { clase: 'nota' });
  boton.addEventListener('click', async () => {
    if (!nombre.value.trim()) { avisar('Escriba el nombre de la evaluación.', 'error'); return; }
    const errores = []; const filas = []; const vistos = new Set();
    datos.value.split(/\r?\n/).forEach((l, i) => {
      if (!l.trim()) return;
      const [doc, curso, nota] = l.split(/\t|;/).map((x) => (x ?? '').trim());
      const n = Number(String(nota).replace(',', '.'));
      if (!/^\d{5,15}$/.test(doc || '') || Number.isNaN(n)) { if (i > 0 || /^\d/.test(doc || '')) errores.push(`Línea ${i + 1}: «${l.slice(0, 40)}»`); return; }
      if (n < Number(emin.value) || n > Number(emax.value)) { errores.push(`Línea ${i + 1}: nota ${n} fuera de la escala`); return; }
      if (vistos.has(doc)) { errores.push(`Línea ${i + 1}: documento repetido ${doc}`); return; }
      vistos.add(doc); filas.push({ documento: doc, curso: curso || null, nota: n });
    });
    if (!filas.length) { avisar('No se encontraron filas válidas (documento, curso, nota).', 'error'); return; }
    boton.disabled = true; estado.textContent = `Cargando ${filas.length} notas…`;
    const { data: k, error: e1 } = await tabla('tablero_cargas').insert({ colegio_id: col.id, tipo: tipo.value === 'prueba_propia' ? 'prueba_propia' : 'notas',
      periodo: periodo.value || null, descripcion: nombre.value.trim(), errores }).select().single();
    if (e1) { avisar(e1.message, 'error'); boton.disabled = false; return; }
    const { data: ev, error: e2 } = await tabla('tablero_evaluaciones').insert({ colegio_id: col.id, carga_id: k.id, nombre: nombre.value.trim(), tipo: tipo.value,
      periodo: periodo.value || null, grado: grado.value ? Number(grado.value) : null, asignatura: asignatura.value || null, area: area.value || null,
      escala_min: Number(emin.value), escala_max: Number(emax.value) }).select().single();
    if (e2) { avisar(e2.message, 'error'); boton.disabled = false; return; }
    for (let i = 0; i < filas.length; i += 500) {
      const { error } = await tabla('tablero_notas').insert(filas.slice(i, i + 500).map((f) => ({ ...f, evaluacion_id: ev.id, colegio_id: col.id })));
      if (error) { avisar(error.message, 'error'); boton.disabled = false; return; }
    }
    const { data: c } = await rpc('cerrar_carga_tablero', { p_carga: k.id });
    boton.disabled = false; estado.textContent = '';
    avisar(`Carga lista: ${filas.length} notas${c?.vinculadas != null ? `, ${c.vinculadas} vinculadas a estudiantes de la plataforma` : ''}.${errores.length ? ` ${errores.length} líneas omitidas.` : ''}`);
    if (errores.length) cont.append(h('div', { clase: 'tarjeta' }, h('b', {}, 'Líneas omitidas'), h('ul', {}, errores.slice(0, 30).map((x) => h('li', {}, x)))));
    datos.value = '';
  });
  cont.append(h('p', { clase: 'intro' }, 'Solo se piden el documento, el curso y la nota (Ley 1581: datos mínimos). Los estudiantes se vinculan por documento con los de la plataforma.'),
    h('div', { clase: 'tarjeta', estilo: 'max-width:900px' },
      h('div', { clase: 'filtros' }, campo('Tipo', tipo), campo('Nombre de la evaluación', nombre, 260), campo('Periodo', periodo), campo('Asignatura', asignatura)),
      h('div', { clase: 'filtros' }, campo('Área Saber asociada', area), campo('Grado', grado), campo('Escala mín.', emin), campo('Escala máx.', emax)),
      datos, h('div', { clase: 'acciones', estilo: 'margin-top:10px' }, boton), estado));
  const { data: hist } = await tabla('tablero_cargas').select('*').eq('colegio_id', col.id).order('created_at', { ascending: false }).limit(20);
  cont.append(h('h3', {}, 'Cargas recientes'), tablaDatos([{ t: 'Fecha', f: (x) => fechaHora(x.created_at) }, { t: 'Descripción', f: (x) => x.descripcion || '' },
    { t: 'Filas', f: (x) => x.filas }, { t: 'Vinculadas', f: (x) => x.filas_vinculadas }, { t: 'Estado', f: (x) => x.estado }], hist || [], 'Aún no hay cargas.'));
}

async function evaluaciones(cont, col) {
  const { data } = await tabla('v_tablero_evaluaciones').select('*').eq('colegio_id', col.id).order('anio', { ascending: false }).order('periodo');
  const cols = [{ t: 'Año', f: (e) => e.anio }, { t: 'Evaluación', f: (e) => e.nombre }, { t: 'Periodo', f: (e) => e.periodo || '' }, { t: 'Grado', f: (e) => e.grado ?? '' },
    { t: 'Área', f: (e) => AREA[e.area] || '' }, { t: 'Estudiantes', f: (e) => e.estudiantes }, { t: 'Promedio', f: (e) => e.promedio ?? '' }, { t: '% aprobación', f: (e) => e.pct_aprobacion ?? '' },
    { t: 'Bajo', f: (e) => e.bajo }, { t: 'Básico', f: (e) => e.basico }, { t: 'Alto', f: (e) => e.alto }, { t: 'Superior', f: (e) => e.superior }];
  cont.append(h('div', { clase: 'acciones' }, botonCSV('evaluaciones_colegio', cols, data || [])), tablaDatos(cols, data || [], 'Aún no hay evaluaciones cargadas.'));
  const ult = (data || []).filter((e) => e.estudiantes).slice(0, 10);
  if (ult.length) cont.append(await grafica({ tipo: 'bar', apilado: true, horizontal: true, titulo: 'Distribución de desempeños por evaluación', etiquetas: ult.map((e) => e.nombre),
    series: [['Bajo', 'bajo', '#C62828'], ['Básico', 'basico', COLORES.gris], ['Alto', 'alto', COLORES.morado2], ['Superior', 'superior', COLORES.limaOsc]]
      .map(([l, k, c]) => ({ label: l, data: ult.map((e) => e[k]), backgroundColor: c })) }, 60 + ult.length * 34));
}

async function niveles(cont, col) {
  const anio = h('select', {}, [0, 1, 2].map((d) => { const a = new Date().getFullYear() - d; return h('option', { value: a }, a); }));
  const zona = h('div');
  cont.append(h('p', { clase: 'intro' }, 'Las notas del colegio (escala 1–5) y los simulacros (0–100) no se comparan punto a punto: solo se comparan las distribuciones por nivel de desempeño (Bajo/1, Básico/2, Alto/3, Superior/4).'),
    h('div', { clase: 'filtros' }, campo('Año', anio)), zona);
  async function pintar() {
    vaciar(zona);
    const { data } = await tabla('v_notas_vs_simulacro').select('*').eq('colegio_id', col.id).eq('anio', Number(anio.value));
    const areas = [...new Set((data || []).map((d) => d.area))].filter((a) => (data || []).some((d) => d.area === a && d.fuente === 'Notas del colegio'));
    if (!areas.length) { zona.append(h('div', { clase: 'proximo' }, 'Para comparar, cargue evaluaciones con un área Saber asociada en «Cargar datos».')); return; }
    for (const a of areas) {
      const pct = (f, n) => Number((data.find((d) => d.area === a && d.fuente === f && d.nivel === n) || {}).pct || 0);
      zona.append(h('div', { clase: 'tarjeta', estilo: 'margin-bottom:12px' }, await grafica({ tipo: 'bar', apilado: true, horizontal: true, max: 100, titulo: `${AREA[a]} · % de estudiantes por nivel`,
        etiquetas: ['Notas del colegio', 'Simulacros Fabio Pardo'],
        series: [1, 2, 3, 4].map((n, i) => ({ label: `Nivel ${n}`, data: [pct('Notas del colegio', n), pct('Simulacros Fabio Pardo', n)], backgroundColor: ['#C62828', COLORES.gris, COLORES.morado2, COLORES.limaOsc][i] })) }, 170)));
    }
  }
  anio.addEventListener('change', pintar); pintar();
}

async function alertas(cont, col, recargar) {
  const fEst = h('select', {}, [['abierta', 'Abiertas'], ['en_seguimiento', 'En seguimiento'], ['cerrada', 'Cerradas'], ['', 'Todas']].map(([k, v]) => h('option', { value: k }, v)));
  const zona = h('div');
  const generar = h('button', { clase: 'btn btn-lima', onclick: async () => {
    const { data, error } = await rpc('generar_alertas', { p_colegio: col.id });
    if (error) avisar(error.message, 'error'); else { avisar(`${data} alertas nuevas.`); pintar(); }
  } }, 'Revisar y generar alertas');
  cont.append(h('p', { clase: 'intro' }, 'Reglas iniciales: dos o más desempeños bajos en un periodo, nivel 1 en dos o más pruebas del último simulacro, y tres o más inasistencias en el año.'),
    h('div', { clase: 'filtros' }, campo('Estado', fEst), h('div', { clase: 'campo' }, h('label', {}, ' '), generar)), zona);
  async function pintar() {
    vaciar(zona);
    let q = tabla('tablero_alertas').select('*, perfiles:estudiante_id(nombres, apellidos)').eq('colegio_id', col.id).order('created_at', { ascending: false }).limit(300);
    if (fEst.value) q = q.eq('estado', fEst.value);
    const { data } = await q;
    const cambiar = async (a, estado) => {
      const seg = estado === 'abierta' ? a.seguimiento : await pedirTexto('Seguimiento', 'Acción tomada o responsable', a.seguimiento || '');
      if (seg === null) return;
      const { error } = await tabla('tablero_alertas').update({ estado, seguimiento: seg }).eq('id', a.id);
      if (error) avisar(error.message, 'error'); else pintar();
    };
    zona.append(tablaDatos([{ t: 'Fecha', f: (a) => fechaHora(a.created_at) }, { t: 'Estudiante', f: (a) => h('b', {}, (a.perfiles ? `${a.perfiles.nombres} ${a.perfiles.apellidos}` : a.documento) || '—') },
      { t: 'Tipo', f: (a) => a.tipo.replace('_', ' ') }, { t: 'Detalle', f: (a) => a.detalle }, { t: 'Prioridad', f: (a) => h('span', { clase: 'chip' + (a.prioridad === 'alta' ? ' demo' : '') }, a.prioridad) },
      { t: 'Seguimiento', f: (a) => a.seguimiento || '' },
      { t: '', f: (a) => h('div', { clase: 'acciones' }, a.estado !== 'en_seguimiento' ? h('button', { clase: 'btn btn-borde btn-chico', onclick: () => cambiar(a, 'en_seguimiento') }, 'Seguimiento') : '',
        a.estado !== 'cerrada' ? h('button', { clase: 'btn btn-borde btn-chico', onclick: () => cambiar(a, 'cerrada') }, 'Cerrar') : '') }], data || [], 'No hay alertas con este filtro.'));
  }
  fEst.addEventListener('change', pintar); pintar();
  void recargar;
}
