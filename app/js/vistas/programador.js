// Perfil del programador: «Ver como», resumen del sistema y auditoría
import { h, vaciar, avisar, confirmar, NOMBRE_ROL, fechaHora, numero } from '../ui.js';
import { tabla, rpc } from '../supa.js';
import { iniciarVerComo } from '../auth.js';

const POR_PAGINA = 40;

export async function seccionProgramador(cont, sesion, seccion) {
  if (seccion === 'Sistema') return sistema(cont);
  if (seccion === 'Auditoría') return auditoria(cont);
  return verComo(cont);
}

async function verComo(cont) {
  cont.append(
    h('h1', {}, 'Ver como'),
    h('p', { clase: 'intro' }, 'Abra la app como cualquier usuario para mostrar su perfil. Se abre en una pestaña aparte; su sesión de programador sigue activa aquí. Cada uso queda en la auditoría.'));

  const { data: colegios } = await tabla('colegios').select('id, nombre').order('nombre');
  const fRol = h('select', { id: 'f-rol' }, h('option', { value: '' }, 'Todos'),
    Object.entries(NOMBRE_ROL).filter(([k]) => k !== 'programador').map(([k, v]) => h('option', { value: k }, v)));
  const fCol = h('select', { id: 'f-col' }, h('option', { value: '' }, 'Todos'), (colegios || []).map((c) => h('option', { value: c.id }, c.nombre)));
  const fTxt = h('input', { id: 'f-txt', type: 'search', placeholder: 'Nombre, alias o documento' });
  const cuerpo = h('tbody');
  const pie = h('div', { clase: 'paginas' });
  let pagina = 0;

  async function cargar() {
    vaciar(cuerpo).append(h('tr', {}, h('td', { colspan: '6', clase: 'vacio' }, 'Cargando…')));
    let q = tabla('v_usuarios').select('*', { count: 'exact' }).neq('rol', 'programador')
      .order('rol').order('colegio', { nullsFirst: true }).order('nombre')
      .range(pagina * POR_PAGINA, pagina * POR_PAGINA + POR_PAGINA - 1);
    if (fRol.value) q = q.eq('rol', fRol.value);
    if (fCol.value) q = q.eq('colegio_id', fCol.value);
    const t = fTxt.value.trim().replace(/[,%()]/g, ' ');
    if (t) q = q.or(`nombre.ilike.%${t}%,alias.ilike.%${t}%,documento.ilike.%${t}%`);
    const { data, error, count } = await q;
    vaciar(cuerpo);
    if (error) { cuerpo.append(h('tr', {}, h('td', { colspan: '6', clase: 'vacio' }, 'Error: ' + error.message))); return; }
    if (!data.length) { cuerpo.append(h('tr', {}, h('td', { colspan: '6', clase: 'vacio' }, 'No hay usuarios con ese filtro.'))); }
    for (const u of data) {
      cuerpo.append(h('tr', {},
        h('td', {}, h('b', {}, u.nombre || '—'), u.alias ? h('div', { clase: 'nota' }, 'Alias: ' + u.alias) : null),
        h('td', {}, h('span', { clase: 'chip' }, NOMBRE_ROL[u.rol]), u.es_demo ? [' ', h('span', { clase: 'chip demo' }, 'demo')] : null),
        h('td', {}, u.colegio || '—', u.grupos ? h('div', { clase: 'nota' }, u.grupos) : null),
        h('td', {}, u.documento ? `${u.tipo_documento || ''} ${u.documento}` : '—'),
        h('td', {}, u.activo ? 'Activo' : 'Inactivo'),
        h('td', {}, h('div', { clase: 'acciones' },
          h('button', { clase: 'btn btn-primario btn-chico', disabled: !u.activo, onclick: () => abrir(u, 'lectura') }, 'Ver como'),
          h('button', { clase: 'btn btn-borde btn-chico', disabled: !u.activo, onclick: () => abrir(u, 'cambios') }, 'Con cambios')))));
    }
    const total = count || 0;
    vaciar(pie).append(
      `${numero(total)} usuarios · página ${pagina + 1} de ${Math.max(1, Math.ceil(total / POR_PAGINA))}`,
      h('button', { clase: 'btn btn-borde btn-chico', disabled: pagina === 0, onclick: () => { pagina--; cargar(); } }, 'Anterior'),
      h('button', { clase: 'btn btn-borde btn-chico', disabled: (pagina + 1) * POR_PAGINA >= total, onclick: () => { pagina++; cargar(); } }, 'Siguiente'));
  }

  async function abrir(u, modo) {
    if (modo === 'cambios') {
      const ok = await confirmar('Ver como, con cambios',
        `Lo que haga en la pestaña nueva quedará registrado como hecho por ${u.nombre}. El inicio de esta sesión queda en la auditoría. ¿Continuar?`, 'Abrir con cambios');
      if (!ok) return;
    }
    const msg = await iniciarVerComo(u.id, modo);
    if (msg) avisar(msg, 'error'); else avisar(`Abriendo la app como ${u.nombre}…`);
  }

  let espera;
  for (const el of [fRol, fCol]) el.addEventListener('change', () => { pagina = 0; cargar(); });
  fTxt.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(() => { pagina = 0; cargar(); }, 350); });

  cont.append(
    h('div', { clase: 'filtros' },
      h('div', { clase: 'campo' }, h('label', { for: 'f-rol' }, 'Perfil'), fRol),
      h('div', { clase: 'campo' }, h('label', { for: 'f-col' }, 'Colegio'), fCol),
      h('div', { clase: 'campo', estilo: 'flex:1;min-width:220px' }, h('label', { for: 'f-txt' }, 'Buscar'), fTxt)),
    h('div', { clase: 'tabla-cont' },
      h('table', {}, h('thead', {}, h('tr', {}, ['Usuario', 'Perfil', 'Colegio y grupo', 'Documento', 'Estado', ''].map((t) => h('th', {}, t)))), cuerpo)),
    pie);
  cargar();
}

async function sistema(cont) {
  cont.append(h('h1', {}, 'Sistema'), h('p', { clase: 'intro' }, 'Conteos reales de la base de datos del proyecto.'));
  const { data, error } = await rpc('resumen_sistema');
  if (error || !data) { cont.append(h('p', { clase: 'error' }, 'No se pudo cargar el resumen: ' + (error?.message || ''))); return; }
  const kpi = (v, t) => h('div', { clase: 'tarjeta kpi' }, h('div', { clase: 'valor' }, numero(v)), h('div', { clase: 'etq' }, t));
  cont.append(
    h('div', { clase: 'rejilla' },
      kpi(data.colegios, 'Colegios'), kpi(data.usuarios, 'Usuarios'), kpi(data.usuarios_demo, 'Usuarios de ejemplo'),
      kpi(data.clases, 'Clases'), kpi(data.simulacros, 'Simulacros'), kpi(data.aplicaciones, 'Aplicaciones'),
      kpi(data.intentos, 'Intentos en línea'), kpi(data.resultados, 'Resultados globales')),
    h('h3', {}, 'Usuarios por perfil'),
    h('div', { clase: 'rejilla' }, Object.entries(data.por_rol || {}).sort((a, b) => b[1] - a[1]).map(([r, n]) => kpi(n, NOMBRE_ROL[r] || r))));
}

async function auditoria(cont) {
  cont.append(h('h1', {}, 'Auditoría'), h('p', { clase: 'intro' }, 'Últimos 100 registros: «Ver como», autorizaciones, nómina, valor hora e ingresos fallidos al simulacro.'));
  const { data, error } = await tabla('v_auditoria').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) { cont.append(h('p', { clase: 'error' }, error.message)); return; }
  const filas = (data || []).map((a) => h('tr', {},
    h('td', {}, fechaHora(a.created_at)),
    h('td', {}, a.actor || '—', a.actor_rol ? h('div', { clase: 'nota' }, NOMBRE_ROL[a.actor_rol]) : null),
    h('td', {}, h('span', { clase: 'chip' }, a.accion.replaceAll('_', ' '))),
    h('td', {}, a.como || '—', a.como_rol ? h('div', { clase: 'nota' }, NOMBRE_ROL[a.como_rol]) : null),
    h('td', { clase: 'nota' }, Object.entries(a.detalle || {}).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · '))));
  cont.append(h('div', { clase: 'tabla-cont' }, h('table', {},
    h('thead', {}, h('tr', {}, ['Fecha', 'Quién', 'Acción', 'Sobre', 'Detalle'].map((t) => h('th', {}, t)))),
    h('tbody', {}, filas.length ? filas : h('tr', {}, h('td', { colspan: '5', clase: 'vacio' }, 'Sin registros todavía.'))))));
}
