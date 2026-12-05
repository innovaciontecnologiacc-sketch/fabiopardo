// Perfil del máster (gerente): indicadores, aprobaciones, comercial, financiero y reportes
import { h, vaciar, avisar, pedirTexto, numero } from '../ui.js';
import { tabla, rpc } from '../supa.js';
import { tablaDatos, descargarCSV } from '../tabla.js';
import { pesos } from './comun.js';
import { grafica, COLORES } from '../graficas.js';

const kpi = (v, t, fuente) => h('div', { clase: 'tarjeta kpi' }, h('div', { clase: 'valor' }, v), h('div', { clase: 'etq' }, t), fuente ? h('div', { clase: 'nota' }, 'Fuente: ' + fuente) : '');

export async function seccionIndicadores(cont) {
  cont.append(h('h1', {}, 'Panel de indicadores'), h('p', { clase: 'intro' }, 'Cada cifra indica de dónde sale.'));
  const [{ data: fin }, { data: ops }, { count: est }, { count: cols }, { data: glob }, { data: asis }] = await Promise.all([
    tabla('v_panel_financiero').select('*').maybeSingle(), tabla('oportunidades').select('etapa, valor_estimado'),
    tabla('grupo_estudiantes').select('estudiante_id', { count: 'exact', head: true }).eq('activo', true), tabla('colegios').select('id', { count: 'exact', head: true }).eq('activo', true),
    tabla('resultados_globales').select('puntaje_global, simulacro_id'), tabla('asistencia').select('estado')]);
  const abiertas = (ops || []).filter((o) => !['ganada', 'perdida'].includes(o.etapa));
  const g = (glob || []).map((x) => x.puntaje_global).filter((x) => x != null);
  const a = asis || [];
  cont.append(h('div', { clase: 'rejilla' },
    kpi(numero(cols), 'Colegios activos', 'colegios'), kpi(numero(est), 'Estudiantes inscritos', 'grupos'),
    kpi(g.length ? Math.round(g.reduce((s, x) => s + x, 0) / g.length) : '—', 'Puntaje global promedio (todos los simulacros)', 'resultados'),
    kpi(a.length ? Math.round(100 * a.filter((x) => x.estado !== 'ausente').length / a.length) + '%' : '—', 'Asistencia a clases', 'asistencia'),
    kpi(pesos(fin?.matriculado), 'Valor matriculado', 'matrículas'), kpi(pesos((fin?.recaudo_matriculas || 0) + (fin?.recaudo_colegios || 0)), 'Recaudo total', 'cuotas y pagos de colegios'),
    kpi(pesos(fin?.nomina_por_pagar), 'Nómina por pagar', 'liquidaciones'), kpi(pesos(abiertas.reduce((s, o) => s + Number(o.valor_estimado || 0), 0)), 'Valor en el embudo comercial', 'oportunidades')));
}

export async function seccionAprobaciones(cont, sesion) {
  cont.append(h('h1', {}, 'Aprobaciones'));
  const m = await import('./comun.js');
  const z1 = h('div'); await m.seccionAutorizaciones(z1, sesion); cont.append(z1);
  const { data } = await tabla('tarifas_hora').select('*, perfiles!tarifas_hora_perfil_id_fkey(nombres, apellidos, area)').eq('estado', 'propuesta').order('created_at');
  cont.append(h('h2', {}, 'Valor hora propuesto'), tablaDatos([
    { t: 'Persona', f: (t) => h('b', {}, `${t.perfiles?.nombres || ''} ${t.perfiles?.apellidos || ''}`) }, { t: 'Perfil', f: (t) => t.rol }, { t: 'Área', f: (t) => t.perfiles?.area || '' },
    { t: 'Valor hora', f: (t) => pesos(t.valor_hora) }, { t: 'Desde', f: (t) => t.vigente_desde },
    { t: '', f: (t) => h('div', { clase: 'acciones' }, [true, false].map((si) => h('button', { clase: 'btn btn-chico ' + (si ? 'btn-primario' : 'btn-peligro'), onclick: async () => {
      const c = await pedirTexto(si ? 'Aprobar valor hora' : 'Rechazar valor hora', 'Comentario (opcional)'); if (c === null) return;
      const r = await rpc('decidir_tarifa', { p_tarifa: t.id, p_aprueba: si, p_comentario: c || null });
      if (r.error) avisar(r.error.message, 'error'); else { avisar(si ? 'Valor hora aprobado.' : 'Valor hora rechazado.'); vaciar(cont); seccionAprobaciones(cont, sesion); }
    } }, si ? 'Aprobar' : 'Rechazar'))) }], data || [], 'No hay valores hora pendientes.'));
}

export async function seccionComercialMaster(cont) {
  cont.append(h('h1', {}, 'Comercial'), h('p', { clase: 'intro' }, 'Embudo de todos los asesores.'));
  const { data } = await tabla('oportunidades').select('*, perfiles(nombres, apellidos)').order('actualizado', { ascending: false });
  const ETAPAS = ['prospecto', 'visita', 'propuesta', 'negociacion', 'ganada', 'perdida'];
  const ases = [...new Set((data || []).map((o) => `${o.perfiles?.nombres || ''} ${o.perfiles?.apellidos || ''}`))];
  cont.append(h('div', { clase: 'tarjeta' }, await grafica({ tipo: 'bar', apilado: true, etiquetas: ETAPAS,
    series: ases.map((a, i) => ({ label: a, data: ETAPAS.map((e) => (data || []).filter((o) => o.etapa === e && `${o.perfiles?.nombres || ''} ${o.perfiles?.apellidos || ''}` === a).length), backgroundColor: [COLORES.morado2, COLORES.limaOsc, '#1E88E5', '#F4511E'][i % 4] })) })),
  h('h3', {}, 'Oportunidades'), tablaDatos([{ t: 'Colegio', f: (o) => h('b', {}, o.nombre_colegio) }, { t: 'Asesor', f: (o) => `${o.perfiles?.nombres || ''} ${o.perfiles?.apellidos || ''}` },
    { t: 'Etapa', f: (o) => h('span', { clase: 'chip' }, o.etapa) }, { t: 'Valor estimado', f: (o) => pesos(o.valor_estimado) }, { t: 'Próxima acción', f: (o) => o.proxima_accion || '' }], data || []));
}

export async function seccionReportes(cont) {
  cont.append(h('h1', {}, 'Reportes'), h('p', { clase: 'intro' }, 'Descargue los datos en CSV (se abre en Excel). Los informes en Excel con formato se generan desde el servidor en la entrega de servicios premium.'));
  const REP = [
    ['Matrículas', 'v_matriculas', ['estudiante', 'colegio', 'curso', 'valor_programa', 'pagado', 'saldo', 'estado', 'proxima_fecha']],
    ['Contratos con colegios', 'v_contratos', ['colegio', 'tipo', 'estudiantes', 'valor_total', 'pagado', 'saldo', 'estado_pago']],
    ['Liquidaciones de nómina', 'v_desprendibles', ['periodo', 'persona', 'rol', 'horas', 'bruto', 'retencion', 'neto', 'estado', 'fecha_pago']],
    ['Oportunidades comerciales', 'oportunidades', ['nombre_colegio', 'etapa', 'estudiantes_est', 'valor_estimado', 'proxima_accion', 'fecha_proxima']],
    ['Resultados por estudiante', 'v_resultados_estudiante', ['aplicacion_id', 'estudiante_id', 'puntaje_global', 'lc', 'ma', 'sc', 'cn', 'ing']],
    ['Aplicaciones de simulacros', 'v_aplicaciones', ['nombre', 'modalidad', 'estado', 'inicio_s1', 'colegios', 'grupos', 'con_resultado']],
  ];
  cont.append(h('div', { clase: 'rejilla' }, REP.map(([t, vista, campos]) => h('div', { clase: 'tarjeta' }, h('b', {}, t), h('p', { clase: 'nota' }, campos.join(', ')),
    h('button', { clase: 'btn btn-primario btn-chico', onclick: async () => {
      const { data, error } = await tabla(vista).select(campos.join(',')).limit(10000);
      if (error) { avisar(error.message, 'error'); return; }
      descargarCSV(t.toLowerCase().replaceAll(' ', '_'), campos.map((c) => ({ t: c, f: (r) => r[c] })), data || []);
    } }, 'Descargar')))));
}
