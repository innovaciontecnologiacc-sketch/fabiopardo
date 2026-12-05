// Perfil del administrador: panel financiero, matrículas, colegios y contratos, cursos, otros productos,
// docentes, examinadores y pagos de nómina
import { h, vaciar, avisar, confirmar, pedirTexto, numero, fechaHora } from '../ui.js';
import { tabla, rpc } from '../supa.js';
import { tablaDatos, botonCSV } from '../tabla.js';
import { pesos } from './comun.js';
import { formUsuario, desprendible } from './coordinacion.js';
import { grafica, COLORES } from '../graficas.js';

const campo = (etq, el, ancho) => h('div', { clase: 'campo', estilo: ancho ? `min-width:${ancho}px` : '' }, h('label', {}, etq), el);
const kpi = (v, t, sub) => h('div', { clase: 'tarjeta kpi' }, h('div', { clase: 'valor' }, v), h('div', { clase: 'etq' }, t), sub ? h('div', { clase: 'nota' }, sub) : '');
const fecha = (f) => f ? new Date(f + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const ESTADO_COLOR = { Pagado: '#2E7D32', 'Al día': '#1E88E5', Vencido: '#C62828', Pendiente: '#B26A00' };
const chipEstado = (e) => h('span', { clase: 'chip', estilo: `background:${ESTADO_COLOR[e] || '#666'}1A;color:${ESTADO_COLOR[e] || '#666'}` }, e);

// ---------------- Panel financiero ----------------
export async function seccionPanelFinanciero(cont) {
  cont.append(h('h1', {}, 'Panel financiero'), h('p', { clase: 'intro' }, 'Cifras calculadas con las matrículas, contratos, productos y nómina registrados.'));
  const [{ data: p }, { data: mats }] = await Promise.all([tabla('v_panel_financiero').select('*').maybeSingle(), tabla('v_matriculas').select('estado, saldo, colegio')]);
  if (!p) { cont.append(h('p', { clase: 'error' }, 'Sin acceso a la información financiera.')); return; }
  const est = {}; (mats || []).forEach((m) => { est[m.estado] = (est[m.estado] || 0) + 1; });
  cont.append(h('div', { clase: 'rejilla' },
    kpi(pesos(p.matriculado), 'Valor matriculado'), kpi(pesos(p.recaudo_matriculas), 'Recaudo de matrículas', `${Math.round(100 * p.recaudo_matriculas / (p.matriculado || 1))}%`),
    kpi(numero(p.matriculas_vencidas), 'Matrículas vencidas'), kpi(pesos(p.contratado_colegios), 'Contratado con colegios'),
    kpi(pesos(p.recaudo_colegios), 'Recaudo de colegios'), kpi(pesos(p.saldo_productos), 'Saldo de otros productos'),
    kpi(pesos(p.nomina_por_pagar), 'Nómina por pagar'), kpi(pesos(p.nomina_pagada), 'Nómina pagada')),
  h('div', { clase: 'dos-col' }, h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Estado de las matrículas'), h('div', { id: 'g-mat' })),
    h('div', { clase: 'tarjeta' }, h('h3', { estilo: 'margin-top:0' }, 'Saldo por colegio'), h('div', { id: 'g-col' }))));
  const etq = Object.keys(est);
  grafica({ tipo: 'doughnut', etiquetas: etq, series: [{ data: etq.map((k) => est[k]), backgroundColor: etq.map((k) => ESTADO_COLOR[k]) }] }).then((g) => document.getElementById('g-mat')?.append(g));
  const sal = {}; (mats || []).forEach((m) => { sal[m.colegio || 'Sin colegio'] = (sal[m.colegio || 'Sin colegio'] || 0) + Number(m.saldo || 0); });
  grafica({ tipo: 'bar', etiquetas: Object.keys(sal), series: [{ label: 'Saldo', data: Object.values(sal), backgroundColor: COLORES.morado2 }] }).then((g) => document.getElementById('g-col')?.append(g));
}

// ---------------- Matrículas ----------------
export async function seccionMatriculas(cont, sesion) {
  const escribe = ['admin', 'programador'].includes(sesion.rol);
  cont.append(h('h1', {}, 'Matrículas'), h('p', { clase: 'intro' }, 'Estado y saldo calculados con las cuotas. El valor viene del curso; si se cambia, queda resaltado.'));
  const { data } = await tabla('v_matriculas').select('*').order('colegio').order('estudiante');
  const fEst = h('select', {}, h('option', { value: '' }, 'Todos'), ['Pagado', 'Al día', 'Vencido', 'Pendiente'].map((e) => h('option', {}, e)));
  const fTxt = h('input', { type: 'search', placeholder: 'Estudiante o colegio' });
  const zona = h('div');
  const cols = [
    { t: 'Estudiante', f: (m) => h('b', {}, m.estudiante), csv: (m) => m.estudiante }, { t: 'Colegio', f: (m) => m.colegio || '', csv: (m) => m.colegio },
    { t: 'Curso', f: (m) => m.curso || '', csv: (m) => m.curso },
    { t: 'Valor', f: (m) => h('span', { estilo: m.valor_editado ? 'background:#FFF3D6;padding:2px 6px;border-radius:6px' : '' }, pesos(m.valor_programa)), csv: (m) => m.valor_programa },
    { t: 'Pagado', f: (m) => pesos(m.pagado), csv: (m) => m.pagado }, { t: 'Saldo', f: (m) => h('b', {}, pesos(m.saldo)), csv: (m) => m.saldo },
    { t: 'Cuotas', f: (m) => m.numero_cuotas, csv: (m) => m.numero_cuotas }, { t: 'Medio', f: (m) => m.medio_pago || '', csv: (m) => m.medio_pago },
    { t: 'Estado', f: (m) => chipEstado(m.estado), csv: (m) => m.estado }, { t: 'Próxima cuota', f: (m) => fecha(m.proxima_fecha), csv: (m) => m.proxima_fecha },
    { t: '', f: (m) => escribe ? h('button', { clase: 'btn btn-borde btn-chico', onclick: () => cuotas(m) }, 'Cuotas') : '', csv: () => '' }];
  const pintar = () => {
    const t = fTxt.value.toLowerCase();
    const filas = (data || []).filter((m) => (!fEst.value || m.estado === fEst.value) && (!t || `${m.estudiante} ${m.colegio}`.toLowerCase().includes(t)));
    vaciar(zona).append(h('div', { clase: 'acciones', estilo: 'margin-bottom:8px' }, h('span', { clase: 'nota' }, `${filas.length} matrículas`), botonCSV('matriculas', cols.slice(0, -1), filas)), tablaDatos(cols, filas));
  };
  fEst.addEventListener('change', pintar); fTxt.addEventListener('input', pintar);
  cont.append(h('div', { clase: 'filtros' }, campo('Estado', fEst), campo('Buscar', fTxt, 260)), zona);
  pintar();
  async function cuotas(m) {
    const { data: cs } = await tabla('matricula_cuotas').select('*').eq('matricula_id', m.id).order('numero');
    const velo = h('div', { clase: 'velo', onclick: (e) => { if (e.target === velo) velo.remove(); } });
    const n = h('select', {}, [1, 2, 3, 4, 6].map((k) => h('option', { value: k, selected: k === m.numero_cuotas }, `${k} cuota${k > 1 ? 's' : ''}`)));
    const primera = h('input', { type: 'date', value: cs?.[0]?.fecha || '' });
    velo.append(h('div', { clase: 'dialogo', estilo: 'width:min(640px,100%)' }, h('h2', {}, m.estudiante), h('p', { clase: 'nota' }, `${m.curso} · ${pesos(m.valor_programa)}`),
      tablaDatos([{ t: 'Cuota', f: (c) => c.numero }, { t: 'Valor', f: (c) => pesos(c.valor) }, { t: 'Fecha', f: (c) => fecha(c.fecha) },
        { t: 'Pago', f: (c) => c.pagada ? `${fecha(c.fecha_pago)} · ${c.medio_pago || ''}` : h('button', { clase: 'btn btn-primario btn-chico', onclick: async () => {
          const { error } = await tabla('matricula_cuotas').update({ pagada: true, fecha_pago: new Date().toISOString().slice(0, 10), medio_pago: m.medio_pago }).eq('id', c.id);
          if (error) avisar(error.message, 'error'); else { avisar('Pago registrado.'); velo.remove(); vaciar(cont); seccionMatriculas(cont, sesion); }
        } }, 'Registrar pago') }], cs || []),
      h('div', { clase: 'filtros', estilo: 'margin-top:12px' }, campo('Repartir en', n), campo('Primera fecha', primera),
        h('button', { clase: 'btn btn-borde', onclick: async () => {
          const r = await rpc('repartir_cuotas', { p_matricula: m.id, p_numero: Number(n.value), p_primera: primera.value || new Date().toISOString().slice(0, 10) });
          if (r.error) avisar(r.error.message, 'error'); else { avisar('Cuotas repartidas.'); velo.remove(); vaciar(cont); seccionMatriculas(cont, sesion); }
        } }, 'Repartir')),
      h('div', { clase: 'botones' }, h('button', { clase: 'btn btn-primario', onclick: () => velo.remove() }, 'Cerrar'))));
    document.body.append(velo);
  }
}

// ---------------- Colegios y contratos ----------------
export async function seccionColegios(cont, sesion) {
  cont.append(h('h1', {}, 'Colegios y contratos'), h('p', { clase: 'intro' }, 'Servicios contratados por colegio (Premium · Constructor IA y Premium · Tableros a la medida), contratos y pagos.'));
  const [{ data: cols }, { data: ks }, { data: ases }] = await Promise.all([tabla('colegios').select('*').order('nombre'), tabla('v_contratos').select('*').order('colegio'),
    tabla('perfiles').select('id, nombres, apellidos').eq('rol', 'asesor')]);
  cont.append(tablaDatos([
    { t: 'Colegio', f: (c) => h('div', {}, h('b', {}, c.nombre), h('div', { clase: 'nota' }, `${c.ciudad || ''} · ${c.tipo || ''}`)) },
    { t: 'Asesor', f: (c) => h('select', { onchange: (e) => guardar(c, { asesor_id: e.target.value || null }) }, h('option', { value: '' }, '—'), (ases || []).map((a) => h('option', { value: a.id, selected: a.id === c.asesor_id }, `${a.nombres} ${a.apellidos}`))) },
    { t: 'Constructor IA', f: (c) => h('label', {}, h('input', { type: 'checkbox', checked: c.constructor_ia, onchange: (e) => guardar(c, { constructor_ia: e.target.checked, plan: e.target.checked || c.tableros_medida ? 'premium' : 'basico' }) }), ` cupo ${c.cuota_ia_mes ?? 200}/mes`) },
    { t: 'Tableros a la medida', f: (c) => h('input', { type: 'checkbox', checked: c.tableros_medida, onchange: (e) => guardar(c, { tableros_medida: e.target.checked, plan: e.target.checked || c.constructor_ia ? 'premium' : 'basico' }) }) },
    { t: 'Activo', f: (c) => h('input', { type: 'checkbox', checked: c.activo, onchange: (e) => guardar(c, { activo: e.target.checked }) }) },
    { t: 'Usuario del colegio', f: (c) => h('button', { clase: 'btn btn-borde btn-chico', onclick: (e) => {
      const fila = e.target.closest('tr'); const extra = h('tr', {}, h('td', { colspan: '6' }, formUsuario('colegio', { colegio_id: c.id }, () => extra.remove(), true))); fila.after(extra);
    } }, '+ Rector o coordinador') },
  ], cols || []));
  async function guardar(c, cambios) {
    const { error } = await tabla('colegios').update(cambios).eq('id', c.id);
    if (error) avisar(error.message, 'error'); else { Object.assign(c, cambios); avisar('Colegio actualizado.'); }
  }
  const col = h('input', {}); const ciudad = h('input', {}); const tipo = h('select', {}, h('option', { value: 'aliado' }, 'Aliado'), h('option', { value: 'independiente' }, 'Independiente'));
  cont.append(h('details', { clase: 'tarjeta', estilo: 'margin:14px 0' }, h('summary', {}, h('b', {}, '+ Nuevo colegio')),
    h('div', { clase: 'filtros', estilo: 'margin-top:10px' }, campo('Nombre', col, 260), campo('Ciudad', ciudad), campo('Tipo', tipo),
      h('button', { clase: 'btn btn-primario', onclick: async () => {
        const { error } = await tabla('colegios').insert({ nombre: col.value, ciudad: ciudad.value || null, tipo: tipo.value });
        if (error) avisar(error.message, 'error'); else { avisar('Colegio creado.'); vaciar(cont); seccionColegios(cont, sesion); }
      } }, 'Crear'))),
    h('h3', {}, 'Contratos'),
    tablaDatos([{ t: 'Colegio', f: (k) => h('b', {}, k.colegio) }, { t: 'Tipo', f: (k) => k.tipo }, { t: 'Descripción', f: (k) => k.descripcion || '' }, { t: 'Estudiantes', f: (k) => k.estudiantes ?? '' },
      { t: 'Valor', f: (k) => pesos(k.valor_total) }, { t: 'Pagado', f: (k) => pesos(k.pagado) }, { t: 'Saldo', f: (k) => h('b', {}, pesos(k.saldo)) }, { t: 'Estado', f: (k) => chipEstado(k.estado_pago) },
      { t: '', f: (k) => h('button', { clase: 'btn btn-borde btn-chico', onclick: () => pagos(k) }, 'Pagos') }], ks || [], 'Sin contratos.'));
  async function pagos(k) {
    const { data: ps } = await tabla('contrato_pagos').select('*').eq('contrato_id', k.id).order('numero');
    const velo = h('div', { clase: 'velo', onclick: (e) => { if (e.target === velo) velo.remove(); } }, h('div', { clase: 'dialogo', estilo: 'width:min(620px,100%)' }, h('h2', {}, k.colegio),
      tablaDatos([{ t: 'Pago', f: (p) => p.numero }, { t: 'Valor', f: (p) => pesos(p.valor) }, { t: 'Fecha acordada', f: (p) => fecha(p.fecha) },
        { t: 'Estado', f: (p) => p.pagado ? `Pagado ${fecha(p.fecha_pago)} · ${p.factura || ''}` : h('button', { clase: 'btn btn-primario btn-chico', onclick: async () => {
          const fac = await pedirTexto('Registrar pago', 'Número de factura (opcional)'); if (fac === null) return;
          const { error } = await tabla('contrato_pagos').update({ pagado: true, fecha_pago: new Date().toISOString().slice(0, 10), factura: fac || null, medio_pago: 'Transferencia' }).eq('id', p.id);
          if (error) avisar(error.message, 'error'); else { velo.remove(); vaciar(cont); seccionColegios(cont, sesion); }
        } }, 'Registrar pago') }], ps || []),
      h('div', { clase: 'botones' }, h('button', { clase: 'btn btn-primario', onclick: () => velo.remove() }, 'Cerrar'))));
    document.body.append(velo);
  }
}

// ---------------- Cursos y libros ----------------
export async function seccionCursos(cont, sesion) {
  cont.append(h('h1', {}, 'Cursos y libros'), h('p', { clase: 'intro' }, 'El catálogo que ofrece el asesor comercial.'));
  const [{ data: cursos }, { data: serv }] = await Promise.all([tabla('cursos').select('*').order('nombre'), tabla('servicios').select('*').order('tipo')]);
  const nom = h('input', {}); const grado = h('input', { type: 'number', value: '11' }); const nc = h('input', { type: 'number', value: '25' }); const ns = h('input', { type: 'number', value: '5' });
  const valor = h('input', { type: 'number' }); const libros = h('input', { placeholder: 'Separados por coma' });
  cont.append(h('details', { clase: 'tarjeta', estilo: 'margin-bottom:12px' }, h('summary', {}, h('b', {}, '+ Nuevo curso')),
    h('div', { clase: 'filtros', estilo: 'margin-top:10px' }, campo('Nombre', nom, 240), campo('Grado', grado), campo('Clases', nc), campo('Simulacros', ns), campo('Valor', valor), campo('Libros', libros, 240)),
    h('button', { clase: 'btn btn-primario', onclick: async () => {
      const { data: c, error } = await tabla('cursos').insert({ nombre: nom.value, grado: Number(grado.value), numero_clases: Number(nc.value), numero_simulacros: Number(ns.value), valor: Number(valor.value) || null,
        libros: libros.value ? libros.value.split(',').map((x) => x.trim()) : [] }).select().single();
      if (error) { avisar(error.message, 'error'); return; }
      await tabla('servicios').insert({ nombre: c.nombre, tipo: 'curso', curso_id: c.id, unidad: 'estudiante', valor: c.valor || 0 });
      avisar('Curso creado y agregado al catálogo.'); vaciar(cont); seccionCursos(cont, sesion);
    } }, 'Crear curso')),
  tablaDatos([{ t: 'Curso', f: (c) => h('b', {}, c.nombre) }, { t: 'Grado', f: (c) => c.grado }, { t: 'Clases', f: (c) => c.numero_clases }, { t: 'Simulacros', f: (c) => c.numero_simulacros },
    { t: 'Libros', f: (c) => (c.libros || []).join(', ') }, { t: 'Valor', f: (c) => pesos(c.valor) }, { t: 'Activo', f: (c) => c.activo ? 'Sí' : 'No' }], cursos || []),
  h('h3', {}, 'Servicios y valores de lista'),
  tablaDatos([{ t: 'Servicio', f: (s) => h('b', {}, s.nombre) }, { t: 'Tipo', f: (s) => s.tipo }, { t: 'Unidad', f: (s) => s.unidad },
    { t: 'Valor', f: (s) => h('input', { type: 'number', value: s.valor, estilo: 'width:120px', onchange: async (e) => {
      const { error } = await tabla('servicios').update({ valor: Number(e.target.value) }).eq('id', s.id); avisar(error ? error.message : 'Valor actualizado.', error ? 'error' : ''); } }) },
    { t: 'Activo', f: (s) => h('input', { type: 'checkbox', checked: s.activo, onchange: async (e) => { await tabla('servicios').update({ activo: e.target.checked }).eq('id', s.id); } }) }], serv || []));
}

// ---------------- Otros productos ----------------
export async function seccionProductos(cont) {
  cont.append(h('h1', {}, 'Otros productos'), h('p', { clase: 'intro' }, 'Los asigna el asesor comercial a cada colegio; administración registra los pagos.'));
  const { data } = await tabla('colegio_productos').select('*, colegios(nombre), servicios(nombre), perfiles(nombres)').order('fecha', { ascending: false });
  cont.append(tablaDatos([{ t: 'Colegio', f: (p) => h('b', {}, p.colegios?.nombre || '') }, { t: 'Producto', f: (p) => p.servicios?.nombre || '' }, { t: 'Cantidad', f: (p) => p.cantidad },
    { t: 'Valor', f: (p) => pesos(p.valor) }, { t: 'Pagado', f: (p) => h('input', { type: 'number', value: p.pagado, estilo: 'width:130px', onchange: async (e) => {
      const { error } = await tabla('colegio_productos').update({ pagado: Number(e.target.value) }).eq('id', p.id); avisar(error ? error.message : 'Pago actualizado.', error ? 'error' : ''); } }) },
    { t: 'Saldo', f: (p) => pesos(p.valor - p.pagado) }, { t: 'Asesor', f: (p) => p.perfiles?.nombres || '' }, { t: 'Fecha', f: (p) => fecha(p.fecha) }], data || []));
}

// ---------------- Docentes y examinadores (con valor hora) ----------------
export async function seccionPersonalAdmin(cont, sesion, rol) {
  cont.append(h('h1', {}, rol === 'docente' ? 'Docentes' : 'Examinadores'), h('p', { clase: 'intro' }, 'Administración propone el valor hora; el máster lo aprueba. Las horas salen de las clases dictadas y los simulacros cerrados.'));
  const { data } = await tabla('v_personal').select('*').eq('rol', rol).order('nombre');
  cont.append(formUsuario(rol, {}, () => { vaciar(cont); seccionPersonalAdmin(cont, sesion, rol); }),
    tablaDatos([{ t: 'Nombre', f: (p) => h('div', {}, h('b', {}, p.nombre), h('div', { clase: 'nota' }, p.correo || '')) }, { t: 'Área', f: (p) => p.area || '—' },
      { t: 'Valor hora', f: (p) => h('div', {}, p.valor_hora ? pesos(p.valor_hora) : h('span', { clase: 'chip demo' }, 'Sin aprobar'), p.valor_propuesto ? h('div', { clase: 'nota' }, `Propuesto ${pesos(p.valor_propuesto)} (en aprobación)`) : '') },
      { t: 'Horas', f: (p) => numero(p.horas) }, { t: 'Sin liquidar', f: (p) => numero(p.horas_sin_liquidar) },
      { t: '', f: (p) => h('button', { clase: 'btn btn-borde btn-chico', onclick: async () => {
        const v = await pedirTexto('Proponer valor hora', `Nuevo valor hora para ${p.nombre} (pesos)`); if (!v) return;
        const { error } = await tabla('tarifas_hora').insert({ perfil_id: p.id, rol, valor_hora: Number(v.replace(/\D/g, '')), vigente_desde: new Date().toISOString().slice(0, 10) });
        avisar(error ? error.message : 'Valor propuesto. Queda pendiente de aprobación del máster.', error ? 'error' : '');
      } }, 'Proponer valor hora') }], data || []));
}
export const seccionDocentesAdmin = (c, s) => seccionPersonalAdmin(c, s, 'docente');
export const seccionExaminadoresAdmin = (c, s) => seccionPersonalAdmin(c, s, 'examinador');

// ---------------- Pagos de nómina ----------------
export async function seccionPagosNomina(cont, sesion) {
  cont.append(h('h1', {}, 'Pagos de nómina'), h('p', { clase: 'intro' }, 'Cree el periodo, liquídelo (exige valor hora aprobado para todos) y registre los pagos. Retención en la fuente según parámetro (provisional).'));
  const [{ data: pers }, { data: liqs }] = await Promise.all([tabla('nomina_periodos').select('*').order('inicio', { ascending: false }), tabla('v_desprendibles').select('*')]);
  const nom = h('input', { placeholder: 'Diciembre 2026' }); const ini = h('input', { type: 'date' }); const fin = h('input', { type: 'date' });
  cont.append(h('div', { clase: 'tarjeta', estilo: 'margin-bottom:14px' }, h('div', { clase: 'filtros' }, campo('Periodo', nom, 220), campo('Desde', ini), campo('Hasta', fin),
    h('button', { clase: 'btn btn-primario', onclick: async () => {
      const { error } = await tabla('nomina_periodos').insert({ nombre: nom.value, inicio: ini.value, fin: fin.value });
      if (error) avisar(error.message, 'error'); else { vaciar(cont); seccionPagosNomina(cont, sesion); }
    } }, 'Crear periodo'))));
  for (const p of pers || []) {
    const ls = (liqs || []).filter((l) => l.periodo_id === p.id);
    cont.append(h('div', { clase: 'tarjeta', estilo: 'margin-bottom:12px' },
      h('div', { clase: 'acciones' }, h('h3', { estilo: 'margin:0' }, p.nombre), h('span', { clase: 'chip' + (p.estado === 'pagado' ? ' lima' : '') }, p.estado), h('span', { clase: 'nota' }, `${fecha(p.inicio)} – ${fecha(p.fin)}`),
        p.estado !== 'pagado' ? h('button', { clase: 'btn btn-lima btn-chico', onclick: async () => {
          const r = await rpc('liquidar_periodo', { p_periodo: p.id });
          if (r.error) avisar(r.error.message, 'error'); else { avisar(`Liquidadas ${r.data} personas.`); vaciar(cont); seccionPagosNomina(cont, sesion); }
        } }, p.estado === 'liquidado' ? 'Reliquidar' : 'Liquidar') : ''),
      ls.length ? tablaDatos([{ t: 'Persona', f: (l) => h('b', {}, l.persona) }, { t: 'Perfil', f: (l) => l.rol }, { t: 'Horas', f: (l) => numero(l.horas) }, { t: 'Neto', f: (l) => pesos(l.neto) },
        { t: 'Estado', f: (l) => l.estado === 'pagado' ? `Pagado ${fecha(l.fecha_pago)}` : h('button', { clase: 'btn btn-primario btn-chico', onclick: async () => {
          const r = await rpc('pagar_liquidacion', { p_liquidacion: l.id, p_fecha: new Date().toISOString().slice(0, 10), p_medio: 'Transferencia', p_comprobante: null });
          if (r.error) avisar(r.error.message, 'error'); else { vaciar(cont); seccionPagosNomina(cont, sesion); }
        } }, 'Registrar pago') },
        { t: '', f: (l) => h('button', { clase: 'btn btn-borde btn-chico', onclick: () => desprendible(l) }, 'Desprendible') }], ls) : h('p', { clase: 'nota' }, 'Sin liquidar.')));
  }
}
