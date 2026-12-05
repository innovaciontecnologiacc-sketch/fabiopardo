// Simulacros en línea (institucional): monitoreo en tiempo real, reanudar, lanzar prueba, cerrar y publicar
import { h, vaciar, avisar, confirmar, fechaHora, numero } from '../ui.js';
import { sb, tabla, rpc } from '../supa.js';

const ESTADOS = { en_curso: ['En curso', '#2E7D32'], fuera: ['Fuera de la ventana', '#B26A00'], pausado: ['En pausa', '#C62828'],
  desconectado: ['Sin señal', '#6B6680'], finalizado: ['Terminó', '#3C1675'], anulado: ['Anulado', '#6B6680'] };
const AREA = { LC: 'LC', MA: 'MA', SC: 'SC', CN: 'CN', IN: 'IN' };

export async function seccionMonitor(cont, sesion) {
  const gestiona = ['programador', 'coord', 'admin'].includes(sesion.rol);
  cont.append(h('h1', {}, 'Simulacros en línea'),
    h('p', { clase: 'intro' }, 'Quiénes están presentando, en qué pregunta van, su tiempo y si salen de la ventana. Se actualiza en tiempo real.'));
  const { data: apls, error } = await tabla('v_aplicaciones').select('*').neq('modalidad', 'papel').order('inicio_s1', { ascending: false, nullsFirst: true });
  if (error) { cont.append(h('p', { clase: 'error' }, error.message)); return; }
  if (!apls.length) { cont.append(h('div', { clase: 'proximo' }, 'No hay simulacros en línea para sus colegios.')); return; }
  const sel = h('select', { id: 'apl' }, apls.map((a) => h('option', { value: a.id },
    `${a.nombre} · ${a.estado}${a.es_prueba ? ' · prueba' : ''}`)));
  const acciones = h('div', { clase: 'acciones' });
  const kpis = h('div', { clase: 'rejilla', estilo: 'margin:14px 0' });
  const filtro = h('select', { id: 'fest' }, h('option', { value: '' }, 'Todos'), Object.entries(ESTADOS).map(([k, v]) => h('option', { value: k }, v[0])));
  const cuerpo = h('tbody');
  const pie = h('p', { clase: 'nota' });
  let canal = null; let timer = null; let filas = [];

  async function cargar() {
    const a = apls.find((x) => x.id === sel.value);
    const { data } = await tabla('v_monitor').select('*').eq('aplicacion_id', sel.value).order('estudiante');
    filas = data || [];
    pintar(a);
  }
  function pintar(a) {
    const cuenta = {}; filas.forEach((f) => { cuenta[f.estado_vivo] = (cuenta[f.estado_vivo] || 0) + 1; });
    vaciar(kpis).append(
      kpi(filas.length, 'Ingresaron', ''),
      ...['en_curso', 'fuera', 'pausado', 'desconectado', 'finalizado'].map((k) => kpi(cuenta[k] || 0, ESTADOS[k][0], k)));
    vaciar(cuerpo);
    const vis = filas.filter((f) => !filtro.value || f.estado_vivo === filtro.value);
    if (!vis.length) cuerpo.append(h('tr', {}, h('td', { colspan: '8', clase: 'vacio' }, a?.estado === 'programada' ? 'Aún no ha ingresado nadie.' : 'Sin estudiantes con este filtro.')));
    for (const f of vis) {
      const [t, c] = ESTADOS[f.estado_vivo] || [f.estado_vivo, '#666'];
      cuerpo.append(h('tr', {},
        h('td', {}, h('b', {}, f.estudiante)),
        h('td', {}, h('span', { clase: 'chip', estilo: `background:${c}1A;color:${c}` }, t)),
        h('td', {}, f.area_actual ? `S${f.sesion_actual} · ${AREA[f.area_actual]} ${f.pregunta_actual ?? ''}` : `Sesión ${f.sesion_actual}`),
        h('td', {}, numero(f.respondidas)),
        h('td', {}, `${Math.floor(f.tiempo_total_s / 60)} min`),
        h('td', { estilo: f.rapidas > 15 ? 'color:#B26A00;font-weight:800' : '' }, numero(f.rapidas)),
        h('td', { estilo: f.salidas ? 'color:#C62828;font-weight:800' : '' }, f.salidas ? `${f.salidas} (${f.segundos_fuera} s)` : '0'),
        h('td', {}, f.estado_vivo === 'pausado' ? h('button', { clase: 'btn btn-primario btn-chico', onclick: () => reanudar(f) }, 'Reanudar') : '')));
    }
    pie.textContent = 'Actualizado ' + new Date().toLocaleTimeString('es-CO') + ' · «Rápidas»: respuestas en menos tiempo del necesario para leer la pregunta (posible azar).';
    pintarAcciones(a);
  }
  function kpi(v, t, k) {
    return h('button', { clase: 'tarjeta kpi', estilo: 'text-align:left;cursor:pointer', onclick: () => { filtro.value = k; pintar(apls.find((x) => x.id === sel.value)); } },
      h('div', { clase: 'valor', estilo: k ? `color:${ESTADOS[k][1]}` : '' }, numero(v)), h('div', { clase: 'etq' }, t));
  }
  function pintarAcciones(a) {
    vaciar(acciones);
    if (!a) return;
    acciones.append(h('span', { clase: 'nota' }, `${a.colegios || ''} · ${a.grupos || ''} · ${a.inicio_s1 ? fechaHora(a.inicio_s1) : 'sin fecha'}${a.codigo ? ' · Código: ' : ''}`, a.codigo ? h('b', {}, a.codigo) : ''));
    if (a.es_prueba && ['programador', 'coord'].includes(sesion.rol)) {
      acciones.append(h('button', { clase: 'btn btn-lima', onclick: lanzar }, 'Lanzar simulacro de prueba'));
    }
    if (gestiona && a.estado !== 'cerrada') acciones.append(h('button', { clase: 'btn btn-borde', onclick: () => cerrar(a) }, 'Cerrar el simulacro'));
    if (gestiona && a.estado === 'cerrada') {
      acciones.append(h('button', { clase: 'btn btn-borde', onclick: () => publicar(a, !a.resultados_publicados) },
        a.resultados_publicados ? 'Ocultar resultados a estudiantes' : 'Publicar resultados a estudiantes'));
    }
  }
  async function reanudar(f) {
    const r = await rpc('reanudar_intento', { p_intento: f.intento_id });
    if (r.error) avisar(r.error.message, 'error'); else { avisar(`Reanudado: ${f.estudiante}`); cargar(); }
  }
  async function lanzar() {
    if (!await confirmar('Lanzar simulacro de prueba', 'Se borran los intentos de pruebas anteriores y el simulacro queda abierto desde ahora para el grupo «Prueba en línea» con el código PRUEBA.', 'Lanzar')) return;
    const r = await rpc('lanzar_prueba', { p_aplicacion: sel.value });
    if (r.error) { avisar(r.error.message, 'error'); return; }
    avisar('Listo. Los estudiantes entran por la pestaña «Estudiante» con el código PRUEBA y los documentos 1000000901, 1000000902 o 1000000903.');
    const i = apls.findIndex((x) => x.id === sel.value); apls[i] = { ...apls[i], estado: 'programada', inicio_s1: r.data.inicio_s1, resultados_publicados: false };
    cargar();
  }
  async function cerrar(a) {
    if (!await confirmar('Cerrar el simulacro', 'Los intentos que sigan abiertos se darán por terminados y se calificarán. Nadie más podrá ingresar.', 'Cerrar')) return;
    const r = await rpc('cerrar_aplicacion', { p_aplicacion: a.id, p_publicar: false });
    if (r.error) avisar(r.error.message, 'error'); else { a.estado = 'cerrada'; avisar('Simulacro cerrado.'); cargar(); }
  }
  async function publicar(a, v) {
    const r = await rpc('publicar_resultados', { p_aplicacion: a.id, p_publicar: v });
    if (r.error) avisar(r.error.message, 'error'); else { a.resultados_publicados = v; avisar(v ? 'Resultados publicados.' : 'Resultados ocultos.'); pintarAcciones(a); }
  }
  function suscribir() {
    if (canal) sb.removeChannel(canal);
    canal = sb.channel('monitor-' + sel.value)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'intentos', filter: `aplicacion_id=eq.${sel.value}` }, () => cargar())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'eventos_ventana' }, () => cargar())
      .subscribe();
  }

  sel.addEventListener('change', () => { cargar(); suscribir(); });
  filtro.addEventListener('change', () => pintar(apls.find((x) => x.id === sel.value)));
  timer = setInterval(() => { if (!document.body.contains(cuerpo)) { clearInterval(timer); if (canal) sb.removeChannel(canal); return; } cargar(); }, 10000);

  cont.append(
    h('div', { clase: 'filtros' }, h('div', { clase: 'campo', estilo: 'flex:1;min-width:280px' }, h('label', { for: 'apl' }, 'Simulacro'), sel),
      h('div', { clase: 'campo' }, h('label', { for: 'fest' }, 'Estado'), filtro)),
    acciones, kpis,
    h('div', { clase: 'tabla-cont' }, h('table', {}, h('thead', {}, h('tr', {},
      ['Estudiante', 'Estado', 'Va en', 'Respondidas', 'Tiempo', 'Rápidas', 'Salidas', ''].map((t) => h('th', {}, t)))), cuerpo)),
    pie);
  await cargar();
  suscribir();
}
