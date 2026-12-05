// Resultados: vista personal (estudiante y familia: solo lo propio) e institucional (colegio, equipo interno, asesor, docente)
import { h, vaciar, numero, fechaHora } from '../ui.js';
import { tabla, rpc } from '../supa.js';
import { grafica, COLORES } from '../graficas.js';

const AREAS = [['lc', 'LC', 'Lectura Crítica'], ['ma', 'MA', 'Matemáticas'], ['sc', 'SC', 'Sociales y Ciudadanas'], ['cn', 'CN', 'Ciencias Naturales'], ['ing', 'IN', 'Inglés']];
const NOMBRE = Object.fromEntries(AREAS.map(([, c, n]) => [c, n]));

function pestanas(opciones, alCambiar) {
  const cont = h('div', { clase: 'pestanas', role: 'tablist', estilo: 'max-width:760px' });
  let act = opciones[0];
  const pintar = () => { vaciar(cont); opciones.forEach((o) => cont.append(h('button', { role: 'tab', 'aria-selected': String(o === act), onclick: () => { act = o; pintar(); alCambiar(o); } }, o))); };
  pintar();
  return cont;
}
const kpi = (v, t, sub) => h('div', { clase: 'tarjeta kpi' }, h('div', { clase: 'valor' }, v), h('div', { clase: 'etq' }, t), sub ? h('div', { clase: 'nota' }, sub) : null);
const barra = (pct, color = COLORES.morado2) => h('div', { clase: 'barra' }, h('span', { estilo: `width:${Math.max(0, Math.min(100, pct || 0))}%;background:${color}` }));

// =================== PERSONAL ===================
export async function seccionResultadosPersonal(cont, sesion) {
  cont.append(h('h1', {}, sesion.rol === 'padre' ? 'Resultados de su hijo' : 'Mis resultados'),
    h('p', { clase: 'intro' }, 'Puntajes por prueba (0–100), puntaje global (0–500) y niveles de desempeño con la referencia del ICFES.'));
  let estudiante = null;
  if (sesion.rol === 'padre') {
    const { data: hijos } = await rpc('mis_hijos');
    if (!hijos?.length) { cont.append(h('div', { clase: 'proximo' }, 'No hay estudiantes asociados a su cuenta.')); return; }
    estudiante = hijos[0].id;
    if (hijos.length > 1) {
      const s = h('select', { onchange: (e) => { estudiante = e.target.value; cargar(); } }, hijos.map((x) => h('option', { value: x.id }, x.nombre)));
      cont.append(h('div', { clase: 'filtros' }, h('div', { clase: 'campo' }, h('label', {}, 'Estudiante'), s)));
    } else cont.append(h('p', { clase: 'nota' }, `${hijos[0].nombre} · ${hijos[0].colegio || ''} ${hijos[0].grupo || ''}`));
  }
  const zona = h('div');
  cont.append(zona);
  async function cargar() {
    vaciar(zona).append(h('p', { clase: 'nota' }, 'Cargando…'));
    const { data, error } = await rpc('mis_resultados', { p_estudiante: estudiante });
    vaciar(zona);
    if (error) { zona.append(h('p', { clase: 'error' }, error.message)); return; }
    if (!data?.length) { zona.append(h('div', { clase: 'proximo' }, 'Todavía no hay resultados publicados.')); return; }
    const ult = data[data.length - 1];
    let sel = ult;
    const selSim = h('select', { onchange: (e) => { sel = data.find((d) => d.aplicacion_id === e.target.value); pintarSim(); } },
      data.map((d) => h('option', { value: d.aplicacion_id, selected: d === ult }, d.simulacro)));
    const detalle = h('div');
    zona.append(
      h('div', { clase: 'rejilla' },
        kpi(numero(ult.puntaje_global), 'Puntaje global (último)', 'de 500'),
        kpi(data.length > 1 ? (ult.puntaje_global - data[data.length - 2].puntaje_global >= 0 ? '+' : '') + (ult.puntaje_global - data[data.length - 2].puntaje_global) : '—', 'Cambio frente al anterior'),
        kpi(ult.percentil != null ? `P${ult.percentil}` : '—', 'Tu percentil', 'Solo tú ves tu posición')),
      h('div', { clase: 'tarjeta', estilo: 'margin:14px 0' }, h('h3', { estilo: 'margin-top:0' }, 'Evolución del puntaje global'), h('div', { id: 'g-evo' })),
      h('div', { clase: 'filtros' }, h('div', { clase: 'campo' }, h('label', {}, 'Simulacro'), selSim)), detalle);
    grafica({ tipo: 'line', etiquetas: data.map((d) => d.simulacro.replace(' (demo)', '')), max: 500,
      series: [{ label: 'Global', data: data.map((d) => d.puntaje_global), borderColor: COLORES.morado2, backgroundColor: COLORES.morado2, tension: 0.25 }] })
      .then((g) => document.getElementById('g-evo')?.append(g));
    async function pintarSim() {
      vaciar(detalle);
      detalle.append(h('div', { clase: 'rejilla' }, AREAS.map(([k, c, n]) => h('div', { clase: 'tarjeta' },
        h('div', { clase: 'nota' }, n), h('div', { clase: 'kpi' }, h('div', { clase: 'valor' }, sel[k] ?? '—')),
        barra(sel[k], COLORES.areas[c]), h('div', { estilo: 'margin-top:6px' }, h('span', { clase: 'chip' }, sel[k + '_nivel'] || '—'))))));
      const tabs = ['Competencias y componentes'];
      if (sel.modalidad === 'en_linea') tabs.push('Tiempos y respuestas');
      const area2 = h('div', { estilo: 'margin-top:14px' });
      detalle.append(h('div', { estilo: 'margin-top:16px' }, pestanas(tabs, (t) => mostrar(t))), area2);
      async function mostrar(t) {
        vaciar(area2);
        if (t === 'Tiempos y respuestas') return revisionPersonal(area2, sel.aplicacion_id, estudiante);
        const { data: comp } = await rpc('mis_competencias', { p_aplicacion: sel.aplicacion_id, p_estudiante: estudiante });
        if (!comp?.length) { area2.append(h('p', { clase: 'nota' }, 'Este simulacro no tiene detalle por competencias.')); return; }
        for (const [, c, n] of AREAS) {
          const filas = comp.filter((x) => x.area === c);
          if (!filas.length) continue;
          area2.append(h('div', { clase: 'tarjeta', estilo: 'margin-bottom:10px' }, h('h3', { estilo: 'margin-top:0' }, n),
            filas.map((f) => h('div', { clase: 'fila-barra' }, h('span', {}, `${f.tipo === 'competencia' ? 'Competencia' : 'Componente'}: ${f.nombre}`),
              barra(f.porcentaje, COLORES.areas[c]), h('b', {}, `${f.porcentaje ?? 0}% (${f.aciertos}/${f.total})`)))));
        }
      }
      mostrar(tabs[0]);
    }
    pintarSim();
  }
  cargar();
}

async function revisionPersonal(zona, aplicacion, estudiante) {
  const { data, error } = await rpc('revision_intento', { p_aplicacion: aplicacion, p_estudiante: estudiante });
  if (error || !data?.length) { zona.append(h('p', { clase: 'nota' }, 'No hay registro del simulacro en línea.')); return; }
  const resp = data.filter((d) => d.opcion != null);
  const rapidas = resp.filter((d) => d.rapida).length;
  const conClave = data.some((d) => d.clave != null);
  zona.append(h('div', { clase: 'rejilla' },
    kpi(numero(resp.length), 'Respondidas', `de ${data.length}`),
    kpi(Math.round(resp.reduce((s, d) => s + (d.tiempo_s || 0), 0) / 60) + ' min', 'Tiempo total'),
    kpi(resp.length ? Math.round(resp.reduce((s, d) => s + (d.tiempo_s || 0), 0) / resp.length) + ' s' : '—', 'Promedio por pregunta'),
    kpi(numero(data.reduce((s, d) => s + (d.cambios || 0), 0)), 'Cambios de respuesta'),
    kpi(resp.length ? Math.round(100 * (resp.length - rapidas) / resp.length) + '%' : '—', 'Respuestas con lectura completa', `${rapidas} muy rápidas`)));
  if (!conClave) zona.append(h('p', { clase: 'nota' }, 'Las respuestas correctas se mostrarán cuando la coordinación publique los resultados.'));
  zona.append(h('div', { clase: 'mapa-preg' }, data.map((d) => h('div', {
    clase: 'celda' + (d.opcion == null ? ' vacia' : d.correcta === true ? ' bien' : d.correcta === false ? ' mal' : '') + (d.rapida ? ' rapida' : ''),
    title: `${NOMBRE[d.area]} ${d.numero} · ${d.opcion != null ? 'Marcó ' + 'ABCD'[d.opcion] : 'Sin responder'}${d.clave != null ? ' · Clave ' + 'ABCD'[d.clave] : ''} · ${d.tiempo_s ?? 0} s${d.cambios ? ' · ' + d.cambios + ' cambios' : ''}${d.en_duda ? ' · marcada para revisar' : ''}`,
  }, h('b', {}, `${d.area} ${d.numero}`), h('small', {}, `${d.tiempo_s ?? 0}s`)))),
  h('p', { clase: 'nota' }, 'Verde: correcta · Rojo: incorrecta · Gris: sin responder o pregunta aún sin clave · Borde naranja: respondida muy rápido. Pase el cursor sobre cada pregunta para ver el detalle.'));
}

// =================== INSTITUCIONAL ===================
export async function seccionResultadosInst(cont, sesion, soloLinea = false) {
  cont.append(h('h1', {}, soloLinea ? 'Resultados en línea' : 'Resultados de simulacros'),
    h('p', { clase: 'intro' }, 'Promedios, niveles, competencias y estudiantes. Las comparaciones entre escalas distintas se hacen solo por niveles.'));
  let q = tabla('v_aplicaciones').select('*').gt('con_resultado', 0).order('inicio_s1', { ascending: false });
  if (soloLinea) q = q.eq('modalidad', 'en_linea');
  const { data: apls, error } = await q;
  if (error) { cont.append(h('p', { clase: 'error' }, error.message)); return; }
  if (!apls?.length) { cont.append(h('div', { clase: 'proximo' }, 'Aún no hay resultados para sus colegios.')); return; }
  const { data: grupos } = await tabla('grupos').select('id, nombre, colegio_id, colegios(nombre)').order('nombre');
  const selA = h('select', {}, apls.map((a) => h('option', { value: a.id }, `${a.nombre}${a.modalidad === 'en_linea' && !a.nombre.includes('en línea') ? ' (en línea)' : ''}`)));
  const selG = h('select', {}, h('option', { value: '' }, 'Todos los grupos'));
  const zona = h('div');
  cont.append(h('div', { clase: 'filtros' },
    h('div', { clase: 'campo', estilo: 'flex:1;min-width:260px' }, h('label', {}, 'Simulacro'), selA),
    h('div', { clase: 'campo' }, h('label', {}, 'Grupo'), selG)), zona);

  function opcionesGrupo() {
    const a = apls.find((x) => x.id === selA.value);
    const nombres = (a.grupos || '').split(', ');
    const cols = (a.colegios || '').split(', ');
    vaciar(selG).append(h('option', { value: '' }, 'Todos los grupos'),
      (grupos || []).filter((g) => nombres.includes(g.nombre) && cols.includes(g.colegios?.nombre)).map((g) => h('option', { value: g.id }, `${g.colegios?.nombre || ''} ${g.nombre}`)));
  }
  async function cargar() {
    const a = apls.find((x) => x.id === selA.value);
    const tabs = ['Resumen', 'Competencias', 'Estudiantes', 'Evolución'];
    if (a.modalidad === 'en_linea') tabs.push('Tiempos y respuestas');
    const area = h('div', { estilo: 'margin-top:14px' });
    vaciar(zona).append(pestanas(tabs, (t) => ver(t)), area);
    async function ver(t) {
      vaciar(area).append(h('p', { clase: 'nota' }, 'Cargando…'));
      const g = selG.value || null;
      try {
        if (t === 'Resumen') await resumen(area, a, g);
        else if (t === 'Competencias') await competencias(area, a, g);
        else if (t === 'Estudiantes') await estudiantes(area, a, g);
        else if (t === 'Evolución') await evolucion(area, apls, g);
        else await tiempos(area, a);
      } catch (e) { vaciar(area).append(h('p', { clase: 'error' }, e.message)); }
    }
    ver('Resumen');
  }
  selA.addEventListener('change', () => { opcionesGrupo(); cargar(); });
  selG.addEventListener('change', cargar);
  opcionesGrupo();
  cargar();
}

function agrupar(filas) {
  const por = {};
  for (const f of filas) {
    const p = por[f.area] || (por[f.area] = { n: 0, suma: 0, niv: [0, 0, 0, 0] });
    p.n += f.estudiantes; p.suma += f.promedio * f.estudiantes;
    p.niv[0] += f.nivel1; p.niv[1] += f.nivel2; p.niv[2] += f.nivel3; p.niv[3] += f.nivel4;
  }
  return por;
}

async function resumen(area, a, g) {
  let q = tabla('v_resultados_grupo').select('*').eq('aplicacion_id', a.id);
  if (g) q = q.eq('grupo_id', g);
  const [{ data: rg }, { data: est }] = await Promise.all([q, rpc('estudiantes_aplicacion', { p_aplicacion: a.id, p_grupo: g })]);
  const por = agrupar(rg || []);
  const glob = (est || []).map((e) => e.puntaje_global).filter((x) => x != null);
  const prom = glob.length ? Math.round(glob.reduce((s, x) => s + x, 0) / glob.length) : null;
  vaciar(area).append(h('div', { clase: 'rejilla' },
    kpi(numero(glob.length), 'Estudiantes con resultado'),
    kpi(prom ?? '—', 'Puntaje global promedio', 'de 500'),
    kpi(glob.length ? Math.max(...glob) : '—', 'Puntaje global más alto'),
    kpi(glob.length ? `${Math.round(100 * glob.filter((x) => x >= 300).length / glob.length)}%` : '—', 'Con 300 o más')));
  const fila = h('div', { clase: 'dos-col' });
  area.append(fila);
  const cods = AREAS.map(([, c]) => c).filter((c) => por[c]);
  fila.append(h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Promedio por prueba (0–100)'),
    await grafica({ tipo: 'bar', etiquetas: cods.map((c) => NOMBRE[c]), max: 100,
      series: [{ label: 'Promedio', data: cods.map((c) => Math.round(por[c].suma / por[c].n * 10) / 10), backgroundColor: cods.map((c) => COLORES.areas[c]) }] })));
  fila.append(h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Distribución por niveles (% de estudiantes)'),
    await grafica({ tipo: 'bar', apilado: true, horizontal: true, max: 100, etiquetas: cods.map((c) => NOMBRE[c]),
      series: [0, 1, 2, 3].map((k) => ({ label: cods.length && cods.includes('IN') ? `Nivel ${k + 1} (Inglés: ${['Pre A1', 'A1', 'A2', 'B1'][k]})` : `Nivel ${k + 1}`,
        data: cods.map((c) => Math.round(1000 * por[c].niv[k] / por[c].n) / 10), backgroundColor: COLORES.niveles[k] })) })));
}

async function competencias(area, a, g) {
  let q = tabla('v_competencias_grupo').select('*').eq('aplicacion_id', a.id);
  if (g) q = q.eq('grupo_id', g);
  const { data } = await q;
  vaciar(area);
  if (!data?.length) { area.append(h('p', { clase: 'nota' }, 'Sin detalle por competencias para este simulacro.')); return; }
  const por = {};
  for (const d of data) {
    const k = `${d.area}|${d.tipo}|${d.nombre}`;
    const p = por[k] || (por[k] = { ...d, aciertos: 0, total: 0 });
    p.aciertos += Number(d.aciertos); p.total += Number(d.total);
  }
  for (const [, c, n] of AREAS) {
    const filas = Object.values(por).filter((x) => x.area === c).sort((x, y) => x.tipo.localeCompare(y.tipo));
    if (!filas.length) continue;
    area.append(h('div', { clase: 'tarjeta', estilo: 'margin-bottom:10px' }, h('h3', { estilo: 'margin-top:0' }, n),
      filas.map((f) => { const pct = Math.round(1000 * f.aciertos / f.total) / 10; return h('div', { clase: 'fila-barra' },
        h('span', {}, `${f.tipo === 'competencia' ? 'Competencia' : 'Componente'}: ${f.nombre}`), barra(pct, COLORES.areas[c]), h('b', {}, `${pct}%`)); })));
  }
}

async function estudiantes(area, a, g) {
  const { data } = await rpc('estudiantes_aplicacion', { p_aplicacion: a.id, p_grupo: g });
  const excel = h('button', { clase: 'btn btn-borde btn-chico', onclick: async () => {
    const m = await import('./constructor.js');
    m.descargar('informe_resultados', { aplicacion_id: a.id, grupo_id: g || null }, 'informe_resultados.xlsx');
  } }, 'Descargar informe en Excel');
  vaciar(area).append(h('div', { clase: 'acciones', estilo: 'margin-bottom:8px' }, excel), h('div', { clase: 'tabla-cont' }, h('table', {},
    h('thead', {}, h('tr', {}, ['Puesto en el grupo', 'Estudiante', 'Grupo', 'Global', 'LC', 'MA', 'SC', 'CN', 'Inglés', 'Percentil'].map((t) => h('th', {}, t)))),
    h('tbody', {}, (data || []).map((e) => h('tr', {},
      h('td', {}, e.puesto_grupo ?? '—'), h('td', {}, h('b', {}, e.estudiante)), h('td', {}, e.grupo || ''),
      h('td', {}, h('b', {}, e.puntaje_global ?? '—')),
      ['lc', 'ma', 'sc', 'cn', 'ing'].map((k) => h('td', { title: e[k + '_nivel'] || '' }, e[k] ?? '—', h('div', { clase: 'nota' }, e[k + '_nivel'] || ''))),
      h('td', {}, e.percentil != null ? `P${e.percentil}` : '—')))))));
}

async function evolucion(area, apls, g) {
  const ids = apls.map((a) => a.id);
  let q = tabla('v_resultados_grupo').select('*').in('aplicacion_id', ids);
  if (g) q = q.eq('grupo_id', g);
  const { data } = await q;
  const orden = [...apls].sort((x, y) => new Date(x.inicio_s1) - new Date(y.inicio_s1));
  const usadas = orden.filter((a) => (data || []).some((d) => d.aplicacion_id === a.id));
  const series = AREAS.map(([, c, n]) => ({ label: n, borderColor: COLORES.areas[c], backgroundColor: COLORES.areas[c], tension: 0.25,
    data: usadas.map((a) => { const p = agrupar((data || []).filter((d) => d.aplicacion_id === a.id))[c]; return p ? Math.round(p.suma / p.n * 10) / 10 : null; }) }));
  vaciar(area).append(h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Promedio por prueba en cada simulacro'),
    await grafica({ tipo: 'line', max: 100, etiquetas: usadas.map((a) => `${a.simulacro.replace(' (demo)', '')} · ${a.inicio_s1 ? new Date(a.inicio_s1).toLocaleDateString('es-CO') : ''}`), series }, 320)));
}

async function tiempos(area, a) {
  const [{ data: al }, { data: calor }] = await Promise.all([rpc('analisis_linea', { p_aplicacion: a.id }), rpc('calor_linea', { p_aplicacion: a.id })]);
  vaciar(area);
  const sosp = (al || []).filter((x) => (x.esfuerzo ?? 100) < 85 || x.rachas >= 5);
  area.append(h('div', { clase: 'rejilla' },
    kpi(numero((al || []).length), 'Presentaron en línea'),
    kpi(numero(sosp.length), 'Con señales de azar', 'Esfuerzo < 85% o rachas rápidas'),
    kpi(numero((al || []).filter((x) => x.salidas > 0).length), 'Salieron de la ventana'),
    kpi((al || []).length ? Math.round((al || []).reduce((s, x) => s + Number(x.minutos), 0) / al.length) + ' min' : '—', 'Tiempo promedio')));
  area.append(h('p', { clase: 'nota' },
    'Índice de esfuerzo (Wise y Kong, 2005): porcentaje de respuestas dadas con tiempo suficiente para leer la pregunta. Rachas: 4 o más respuestas rápidas seguidas con la misma letra. «Sin recorrer»: respuestas sin pasar el cursor por las opciones (menos de 1 s).'));
  area.append(h('div', { clase: 'tabla-cont', estilo: 'margin:12px 0' }, h('table', {},
    h('thead', {}, h('tr', {}, ['Estudiante', 'Grupo', 'Global', 'Respondidas', 'Rápidas', 'Esfuerzo', 'Rachas', 'Cambios', 'Dudas', 'Sin recorrer', 'Salidas', 'Minutos'].map((t) => h('th', {}, t)))),
    h('tbody', {}, (al || []).map((x) => h('tr', { estilo: sosp.includes(x) ? 'background:#FFF8E6' : '' },
      h('td', {}, h('b', {}, x.estudiante)), h('td', {}, x.grupo), h('td', {}, x.puntaje_global ?? '—'), h('td', {}, x.respondidas), h('td', {}, x.rapidas),
      h('td', { estilo: (x.esfuerzo ?? 100) < 85 ? 'color:#B26A00;font-weight:800' : '' }, x.esfuerzo != null ? x.esfuerzo + '%' : '—'),
      h('td', { estilo: x.rachas >= 5 ? 'color:#B26A00;font-weight:800' : '' }, x.rachas), h('td', {}, x.cambios), h('td', {}, x.dudas),
      h('td', {}, x.sin_recorrer), h('td', { estilo: x.salidas ? 'color:#C62828;font-weight:800' : '' }, x.salidas ? `${x.salidas} (${x.segundos_fuera} s)` : '0'),
      h('td', {}, x.minutos)))))));
  if (calor?.length) {
    const areas = [...new Set(calor.map((c) => c.area))];
    const max = Math.max(...calor.map((c) => Number(c.ms_promedio) || 0)) || 1;
    area.append(h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Mapa de calor del grupo: tiempo del cursor sobre cada opción'),
      h('table', { clase: 'calor' }, h('thead', {}, h('tr', {}, h('th', {}, 'Prueba'), ['A', 'B', 'C', 'D'].map((l) => h('th', {}, l)))),
        h('tbody', {}, areas.map((ar) => h('tr', {}, h('td', {}, NOMBRE[ar]), [0, 1, 2, 3].map((o) => {
          const c = calor.find((x) => x.area === ar && x.opcion === o) || {};
          const t = (Number(c.ms_promedio) || 0) / max;
          return h('td', { estilo: `background:rgba(91,43,168,${0.08 + t * 0.75});color:${t > 0.55 ? '#fff' : 'inherit'}` },
            `${((Number(c.ms_promedio) || 0) / 1000).toFixed(1)} s`, h('div', { clase: 'nota', estilo: t > 0.55 ? 'color:#eee' : '' }, `${c.eleccion_pct ?? 0}% la eligió`));
        }))))),
      h('p', { clase: 'nota' }, 'Un estudiante que lee compara las opciones; quien responde al azar suele marcar sin recorrerlas.')));
  }
}
