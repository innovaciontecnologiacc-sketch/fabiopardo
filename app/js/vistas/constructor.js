// Premium · Constructor de preguntas con IA (colegio, docentes del colegio y equipo interno)
import { h, vaciar, avisar, confirmar, pedirTexto, numero, fechaHora } from '../ui.js';
import { sb, tabla, rpc, funcion } from '../supa.js';
import { dibujarBloques } from '../bloques.js';
import { tablaDatos } from '../tabla.js';

const AREA = { LC: 'Lectura Crítica', MA: 'Matemáticas', SC: 'Sociales y Ciudadanas', CN: 'Ciencias Naturales', IN: 'Inglés' };
const COMPETENCIAS = {
  LC: ['Identificar y entender los contenidos locales', 'Comprender cómo se articulan las partes de un texto', 'Reflexionar a partir de un texto y evaluar su contenido'],
  MA: ['Interpretación y representación', 'Formulación y ejecución', 'Argumentación'],
  SC: ['Pensamiento social', 'Interpretación y análisis de perspectivas', 'Pensamiento reflexivo y sistémico'],
  CN: ['Uso comprensivo del conocimiento científico', 'Explicación de fenómenos', 'Indagación'],
  IN: ['Comprensión de avisos y mensajes', 'Léxico en contexto', 'Gramática en contexto', 'Comprensión de lectura literal', 'Comprensión de lectura inferencial'],
};
const campo = (etq, el, ancho) => h('div', { clase: 'campo', estilo: ancho ? `min-width:${ancho}px` : '' }, h('label', {}, etq), el);

export async function descargar(accion, cuerpo, nombre) {
  avisar('Generando el archivo…');
  const { data, error } = await sb.functions.invoke('documentos', { body: { accion, ...cuerpo } });
  if (error) { let m = error.message; try { const j = await error.context.json(); m = j.error || m; } catch { /* */ } avisar(m, 'error'); return; }
  const blob = data instanceof Blob ? data : new Blob([data]);
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: nombre }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function pestanas(opciones, alCambiar) {
  const cont = h('div', { clase: 'pestanas', role: 'tablist', estilo: 'max-width:600px' });
  let act = opciones[0];
  const pintar = () => { vaciar(cont); opciones.forEach((o) => cont.append(h('button', { role: 'tab', 'aria-selected': String(o === act), onclick: () => { act = o; pintar(); alCambiar(o); } }, o))); };
  pintar();
  return cont;
}

export async function seccionConstructor(cont, sesion) {
  cont.append(h('h1', {}, 'Constructor de preguntas con IA'), h('span', { clase: 'chip lima' }, 'Premium'));
  const interno = ['programador', 'coord', 'admin', 'master'].includes(sesion.rol);
  const { data: cols } = await rpc('mis_colegios_constructor');
  if (!interno && !cols?.length) {
    cont.append(h('div', { clase: 'proximo', estilo: 'margin-top:14px' }, h('b', {}, 'Servicio Premium'),
      h('p', {}, 'Genere preguntas tipo Saber con diagramación (gráficas, tablas, diagramas), su matriz de diseño centrado en evidencias y descárguelas en Word y Excel, o aplíquelas en línea con el mismo sistema de los simulacros.'),
      h('p', {}, 'Para activarlo, comuníquese con su asesor comercial de Fabio Pardo.')));
    return;
  }
  const area = h('div', { estilo: 'margin-top:14px' });
  cont.append(h('p', { clase: 'intro', estilo: 'margin-top:8px' }, 'Las preguntas las genera la IA de Claude con las instrucciones de Fabio Pardo; siempre deben revisarse y aprobarse antes de usarlas.'),
    pestanas(['Generar', 'Banco de preguntas', 'Uso y docentes'], (t) => ver(t)), area);
  const opcionesCol = [...(interno ? [{ id: '', nombre: 'Banco propio de Fabio Pardo' }] : []), ...(cols || [])];
  async function ver(t) {
    vaciar(area);
    if (t === 'Generar') return generar(area, opcionesCol, () => ver('Banco de preguntas'));
    if (t === 'Banco de preguntas') return banco(area, sesion, opcionesCol);
    return uso(area, cols || []);
  }
  ver('Generar');
}

function generar(cont, cols, alTerminar) {
  const col = h('select', {}, cols.map((c) => h('option', { value: c.id }, c.disponibles != null ? `${c.nombre} · quedan ${c.disponibles} este mes` : c.nombre)));
  const area = h('select', {}, Object.entries(AREA).map(([k, v]) => h('option', { value: k }, v)));
  const comp = h('select', {});
  const pintarComp = () => { vaciar(comp).append(COMPETENCIAS[area.value].map((c) => h('option', {}, c))); };
  area.addEventListener('change', pintarComp); pintarComp();
  const grado = h('select', {}, [3, 5, 7, 9, 10, 11].map((g) => h('option', { value: g, selected: g === 11 }, `Grado ${g}`)));
  const tema = h('input', { placeholder: 'Ej.: Enzimas y temperatura' }); const compo = h('input', { placeholder: 'Ej.: Entorno vivo' });
  const pmin = h('input', { type: 'number', value: '80' }); const pmax = h('input', { type: 'number', value: '180' });
  const diag = h('select', {}, [['ninguna', 'Sin diagramación'], ['grafica', 'Gráfica'], ['tabla', 'Tabla'], ['diagrama', 'Diagrama'], ['infografia', 'Infografía'], ['mapa', 'Mapa']].map(([k, v]) => h('option', { value: k }, v)));
  const nop = h('select', {}, [3, 4, 5].map((n) => h('option', { value: n, selected: n === 4 }, `${n} opciones`)));
  const tresp = h('select', {}, [['texto', 'Escritas'], ['grafica', 'Gráficas'], ['tabla', 'Tablas'], ['diagrama', 'Diagramas']].map(([k, v]) => h('option', { value: k }, v)));
  const compl = h('select', {}, [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta']].map(([k, v]) => h('option', { value: k, selected: k === 'media' }, v)));
  const cant = h('input', { type: 'number', value: '3', min: '1', max: '10' });
  const instr = h('textarea', { rows: '2', estilo: 'width:100%', placeholder: 'Indicaciones adicionales (opcional)' });
  const boton = h('button', { clase: 'btn btn-lima' }, 'Generar preguntas');
  const estado = h('p', { clase: 'nota' });
  boton.addEventListener('click', async () => {
    if (!tema.value.trim()) { avisar('Escriba el tema.', 'error'); return; }
    boton.disabled = true; estado.textContent = 'Creando la solicitud…';
    const datos = { area: area.value, grado: Number(grado.value), tema: tema.value.trim(), competencia: comp.value, componente: compo.value || null,
      palabras_min: Number(pmin.value), palabras_max: Number(pmax.value), diagramacion: diag.value, n_opciones: Number(nop.value), tipo_respuesta: tresp.value,
      complejidad: compl.value, cantidad: Math.min(10, Math.max(1, Number(cant.value) || 1)), instrucciones: instr.value || null };
    if (col.value) datos.colegio_id = col.value;
    const s = await rpc('solicitar_preguntas_ia', { p_datos: datos });
    if (s.error) { avisar(s.error.message, 'error'); boton.disabled = false; estado.textContent = ''; return; }
    estado.textContent = 'La IA está construyendo las preguntas (puede tardar hasta un minuto)…';
    const r = await funcion('constructor-ia', { solicitud_id: s.data });
    boton.disabled = false;
    if (r.error) { estado.textContent = ''; avisar(r.error.message, 'error'); return; }
    estado.textContent = '';
    avisar(`Listo: ${r.data.preguntas} preguntas nuevas en el banco para revisar.`);
    alTerminar();
  });
  cont.append(h('div', { clase: 'tarjeta', estilo: 'max-width:900px' },
    h('div', { clase: 'filtros' }, campo('Para', col, 300), campo('Área', area), campo('Grado', grado)),
    h('div', { clase: 'filtros' }, campo('Tema', tema, 260), campo('Competencia', comp, 300), campo('Componente', compo, 200)),
    h('div', { clase: 'filtros' }, campo('Palabras del contexto (mín.)', pmin), campo('(máx.)', pmax), campo('Diagramación', diag), campo('Opciones', nop), campo('Tipo de respuesta', tresp), campo('Complejidad', compl), campo('Cantidad', cant)),
    instr, h('div', { clase: 'acciones', estilo: 'margin-top:10px' }, boton), estado));
}

async function banco(cont, sesion, cols) {
  const fEst = h('select', {}, [['', 'Todas'], ['generada', 'Por revisar'], ['aprobada', 'Aprobadas'], ['descartada', 'Descartadas']].map(([k, v]) => h('option', { value: k }, v)));
  const fArea = h('select', {}, h('option', { value: '' }, 'Todas'), Object.entries(AREA).map(([k, v]) => h('option', { value: k }, v)));
  const lista = h('div'); const sel = new Set();
  const barra = h('div', { clase: 'acciones', estilo: 'margin:10px 0' });
  async function cargar() {
    let q = tabla('ia_preguntas').select('*').order('created_at', { ascending: false }).limit(60);
    if (fEst.value) q = q.eq('estado', fEst.value);
    if (fArea.value) q = q.eq('area', fArea.value);
    const { data } = await q;
    sel.clear(); pintarBarra(data || []);
    vaciar(lista).append((data || []).length ? data.map((p) => tarjeta(p, data)) : h('div', { clase: 'proximo' }, 'No hay preguntas con este filtro.'));
  }
  function pintarBarra(data) {
    const elegidas = () => data.filter((p) => sel.has(p.id));
    vaciar(barra).append(h('span', { clase: 'nota' }, `${sel.size} seleccionadas`),
      h('button', { clase: 'btn btn-borde btn-chico', disabled: !sel.size, onclick: () => descargar('preguntas_word', { preguntas: [...sel], titulo: 'Preguntas tipo Saber' }, 'preguntas_saber.docx') }, 'Descargar Word'),
      h('button', { clase: 'btn btn-borde btn-chico', disabled: !sel.size, onclick: () => descargar('matriz_mce', { preguntas: [...sel] }, 'matriz_mce.xlsx') }, 'Matriz MCE (Excel)'),
      h('button', { clase: 'btn btn-lima btn-chico', disabled: !sel.size, onclick: () => aplicar(elegidas()) }, 'Aplicar en línea'));
  }
  function tarjeta(p, data) {
    const chk = h('input', { type: 'checkbox', onchange: (e) => { if (e.target.checked) sel.add(p.id); else sel.delete(p.id); pintarBarra(data); } });
    return h('div', { clase: 'tarjeta pregunta-ia', estilo: 'margin-bottom:12px' },
      h('div', { clase: 'acciones' }, chk, h('span', { clase: 'chip' }, AREA[p.area]), h('span', { clase: 'chip' + (p.estado === 'aprobada' ? ' lima' : p.estado === 'descartada' ? ' demo' : '') }, p.estado),
        p.editada ? h('span', { clase: 'chip' }, 'editada') : '', h('span', { clase: 'nota' }, `${p.tema || ''} · ${fechaHora(p.created_at)}`)),
      p.contexto ? h('p', {}, p.contexto) : '', p.diagrama ? h('div', {}, dibujarBloques([['diagrama', p.diagrama]])) : '',
      h('p', {}, h('b', {}, p.enunciado)),
      h('ol', { type: 'A' }, (p.opciones || []).map((o, k) => h('li', { estilo: k === p.clave ? 'font-weight:800;color:#2E7D32' : '' }, o.texto ?? o, (p.justificaciones || [])[k] ? h('div', { clase: 'nota' }, p.justificaciones[k]) : ''))),
      h('details', {}, h('summary', {}, 'Matriz de diseño centrado en evidencias'),
        h('dl', { clase: 'dato-sesion', estilo: 'margin-top:8px' }, [['Competencia', p.competencia], ['Componente', p.componente], ['Afirmación', p.afirmacion], ['Evidencia', p.evidencia], ['Tarea', p.tarea], ['Complejidad', p.nivel]]
          .map(([k, v]) => [h('dt', {}, k), h('dd', { estilo: 'font-weight:400' }, v || '—')]))),
      h('div', { clase: 'acciones', estilo: 'margin-top:8px' },
        p.estado !== 'aprobada' ? h('button', { clase: 'btn btn-primario btn-chico', onclick: () => revisar(p, true) }, 'Aprobar') : '',
        p.estado !== 'descartada' ? h('button', { clase: 'btn btn-peligro btn-chico', onclick: () => revisar(p, false) }, 'Descartar') : '',
        h('button', { clase: 'btn btn-borde btn-chico', onclick: () => editar(p) }, 'Editar'),
        h('button', { clase: 'btn btn-borde btn-chico', onclick: () => regenerar(p) }, 'Regenerar')));
  }
  async function revisar(p, si) {
    const r = await rpc('revisar_pregunta_ia', { p_pregunta: p.id, p_aprueba: si });
    if (r.error) avisar(r.error.message, 'error'); else cargar();
  }
  async function editar(p) {
    const enun = await pedirTexto('Editar enunciado', 'Enunciado', p.enunciado); if (enun === null) return;
    const clave = await pedirTexto('Respuesta correcta', 'Letra de la respuesta correcta (A, B, C, D o E)', 'ABCDE'[p.clave]); if (clave === null) return;
    const k = 'ABCDE'.indexOf(clave.trim().toUpperCase());
    const { error } = await tabla('ia_preguntas').update({ enunciado: enun, clave: k >= 0 ? k : p.clave }).eq('id', p.id);
    if (error) avisar(error.message, 'error'); else { avisar('Pregunta actualizada (queda marcada como editada).'); cargar(); }
  }
  async function regenerar(p) {
    if (!await confirmar('Regenerar', 'Se pedirá una nueva versión de esta pregunta (usa 1 del cupo mensual).', 'Regenerar')) return;
    const datos = { area: p.area, grado: p.grado || 11, tema: p.tema || 'Tema', competencia: p.competencia || 'General', componente: p.componente, diagramacion: p.diagrama ? 'grafica' : 'ninguna',
      n_opciones: (p.opciones || []).length || 4, complejidad: p.nivel || 'media', cantidad: 1, regenera_id: p.id };
    if (p.colegio_id) datos.colegio_id = p.colegio_id;
    const s = await rpc('solicitar_preguntas_ia', { p_datos: datos });
    if (s.error) { avisar(s.error.message, 'error'); return; }
    avisar('Generando la nueva versión…');
    const r = await funcion('constructor-ia', { solicitud_id: s.data });
    if (r.error) avisar(r.error.message, 'error'); else { avisar('Nueva versión en el banco.'); cargar(); }
  }
  async function aplicar(preguntas) {
    if (preguntas.some((p) => p.estado !== 'aprobada' || (p.opciones || []).length !== 4)) { avisar('Para aplicar en línea, todas las preguntas deben estar aprobadas y tener 4 opciones.', 'error'); return; }
    const colegio = preguntas[0].colegio_id;
    let q = tabla('grupos').select('id, nombre, colegios(nombre)').eq('activo', true);
    if (colegio) q = q.eq('colegio_id', colegio);
    const { data: gs } = await q;
    const nombre = h('input', { value: 'Prueba con el constructor IA', estilo: 'width:100%' });
    const fecha = h('input', { type: 'datetime-local' }); const minutos = h('input', { type: 'number', value: String(Math.max(20, preguntas.length * 3)) });
    const checks = (gs || []).map((g) => h('label', { clase: 'chip' }, h('input', { type: 'checkbox', value: g.id }), ` ${g.colegios?.nombre || ''} ${g.nombre}`));
    const velo = h('div', { clase: 'velo' }, h('div', { clase: 'dialogo', estilo: 'width:min(560px,100%)' }, h('h2', {}, `Aplicar ${preguntas.length} preguntas en línea`),
      campo('Nombre', nombre), h('div', { clase: 'filtros' }, campo('Fecha y hora', fecha), campo('Minutos', minutos)), h('label', {}, 'Grupos'), h('div', { clase: 'acciones' }, checks),
      h('p', { clase: 'nota' }, 'Se usa el mismo sistema de los simulacros: código de ingreso, control de la ventana, monitoreo y resultados.'),
      h('div', { clase: 'botones' }, h('button', { clase: 'btn btn-borde', onclick: () => velo.remove() }, 'Cancelar'),
        h('button', { clase: 'btn btn-primario', onclick: async () => {
          const grupos = checks.map((c) => c.querySelector('input')).filter((i) => i.checked).map((i) => i.value);
          if (!grupos.length || !fecha.value) { avisar('Escoja la fecha y al menos un grupo.', 'error'); return; }
          const r = await rpc('aplicar_en_linea', { p_nombre: nombre.value, p_preguntas: preguntas.map((p) => p.id), p_grupos: grupos, p_inicio: new Date(fecha.value).toISOString(), p_minutos: Number(minutos.value) });
          if (r.error) { avisar(r.error.message, 'error'); return; }
          velo.remove(); avisar(`Programado. Código para los estudiantes: ${r.data.codigo}`);
        } }, 'Programar'))));
    document.body.append(velo);
  }
  fEst.addEventListener('change', cargar); fArea.addEventListener('change', cargar);
  cont.append(h('div', { clase: 'filtros' }, campo('Estado', fEst), campo('Área', fArea)), barra, lista);
  cargar();
}

async function uso(cont, cols) {
  const { data } = await tabla('v_uso_constructor').select('*').order('mes', { ascending: false });
  cont.append(h('div', { clase: 'rejilla' }, cols.map((c) => h('div', { clase: 'tarjeta kpi' }, h('div', { clase: 'valor' }, `${numero(c.usadas)} / ${numero(c.cuota)}`), h('div', { clase: 'etq' }, `Preguntas usadas este mes · ${c.nombre}`)))),
    h('h3', {}, 'Uso por persona y mes'),
    tablaDatos([{ t: 'Mes', f: (u) => u.mes?.slice(0, 7) }, { t: 'Persona', f: (u) => h('b', {}, u.persona) }, { t: 'Perfil', f: (u) => u.rol }, { t: 'Solicitudes', f: (u) => u.solicitudes },
      { t: 'Pedidas', f: (u) => u.pedidas }, { t: 'Generadas', f: (u) => u.generadas }, { t: 'Aprobadas', f: (u) => u.aprobadas }], data || [], 'Aún no hay uso registrado.'));
}
