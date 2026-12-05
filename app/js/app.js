// Arranque de la app: sesión, «Ver como», menú por perfil y navegación
import { h, vaciar, avisar, pedirClave, NOMBRE_ROL } from './ui.js';
import { sb, esVerComo, infoVerComo } from './supa.js';
import { cargarSesion, completarVerComo, salir } from './auth.js';
import { MENUS } from './menus.js';
import { pantallaIngreso } from './vistas/login.js';
import { seccionProvisional } from './vistas/inicio.js';
import { SECCIONES } from './secciones.js';

const raiz = document.getElementById('app');

function mostrar() {
  document.getElementById('carga').hidden = true;
  raiz.hidden = false;
}

async function iniciar() {
  if ('serviceWorker' in navigator && !esVerComo) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* sin conexión segura: la app funciona igual */ });
  }
  const errVc = await completarVerComo();
  if (errVc) {
    mostrar();
    vaciar(raiz).append(h('div', { clase: 'ingreso-panel', estilo: 'min-height:100vh' },
      h('div', { clase: 'tarjeta-ingreso' }, h('h1', {}, 'Ver como'), h('p', {}, errVc))));
    return;
  }
  const sesion = await cargarSesion();
  mostrar();
  if (!sesion) {
    if (esVerComo) { vaciar(raiz).append(h('p', { clase: 'vacio' }, 'Esta pestaña ya no tiene una sesión de «Ver como». Ciérrela.')); return; }
    pantallaIngreso(raiz, () => location.reload());
    return;
  }
  const qr = new URLSearchParams(location.search).get('qr');
  if (qr && sesion.rol === 'estudiante' && !esVerComo) {
    const { rpc } = await import('./supa.js');
    const r = await rpc('asistencia_qr', { p_token: qr });
    history.replaceState(null, '', location.pathname);
    setTimeout(() => avisar(r.error ? r.error.message : r.data, r.error ? 'error' : ''), 400);
  }
  const apl = sessionStorage.getItem('fp_aplicacion');
  if (sesion.rol === 'estudiante' && apl && !esVerComo) { pantallaSimulacro(sesion, apl); return; }
  marco(sesion);
}

// Estudiante que entró con código: el simulacro ocupa toda la pantalla, sin menú
async function pantallaSimulacro(sesion, aplicacionId) {
  const m = await import('./vistas/simulacro.js');
  await m.presentarSimulacro(raiz, aplicacionId, () => { sessionStorage.removeItem('fp_aplicacion'); salir(); });
}

function marco(sesion) {
  const menu = MENUS[sesion.rol] || ['Inicio'];
  const vc = infoVerComo();
  const nav = h('nav', { 'aria-label': 'Menú principal' });
  const cont = h('main', { clase: 'contenido', id: 'contenido', tabindex: '-1' });
  let actual = decodeURIComponent(location.hash.slice(1)) || menu[0];
  if (!menu.includes(actual)) actual = menu[0];

  const nav_api = {
    ir: (s) => ir(s),
    pantallaCompleta: async (aplicacionId) => {
      const m = await import('./vistas/simulacro.js');
      await m.presentarSimulacro(raiz, aplicacionId, () => marco(sesion));
    },
  };

  function pintarMenu() {
    vaciar(nav);
    for (const s of menu) {
      nav.append(h('button', { 'aria-current': s === actual ? 'page' : null, onclick: () => ir(s) }, s));
    }
  }

  async function ir(s) {
    actual = s;
    history.replaceState(null, '', location.search + '#' + encodeURIComponent(s));
    pintarMenu();
    vaciar(cont);
    try {
      const f = SECCIONES[sesion.rol]?.[s];
      if (f) await f(cont, sesion, nav_api);
      else seccionProvisional(cont, sesion, s === menu[0] ? undefined : s);
    } catch (e) {
      cont.append(h('p', { clase: 'error' }, e.message));
    }
    cont.focus({ preventScroll: true });
  }

  vaciar(raiz).append(h('div', { clase: 'marco' },
    vc ? h('div', { clase: 'banda-vc', role: 'status' },
      h('span', {}, `Viendo como ${vc.nombre} · ${NOMBRE_ROL[vc.rol] || vc.rol} · ${vc.modo === 'cambios' ? 'con cambios' : 'solo lectura'}`),
      h('button', { clase: 'btn btn-primario btn-chico', onclick: salir }, 'Salir de «Ver como»')) : null,
    h('aside', { clase: 'lateral' },
      h('div', { clase: 'marca' }, h('img', { src: 'icons/marca.png', alt: '' }),
        h('div', {}, h('b', {}, 'Plataforma Saber'), h('small', {}, 'Fabio Pardo'))),
      nav,
      h('div', { clase: 'pie' },
        h('div', {}, h('div', { clase: 'quien' }, sesion.alias && sesion.rol === 'estudiante' ? sesion.alias : `${sesion.nombres} ${sesion.apellidos}`.trim()),
          h('div', { clase: 'rol' }, NOMBRE_ROL[sesion.rol])),
        h('button', { onclick: salir }, vc ? 'Cerrar pestaña' : 'Salir'))),
    cont));
  ir(actual);
}

sb.auth.onAuthStateChange((evento) => {
  if (evento === 'PASSWORD_RECOVERY') {
    pedirClave('Nueva contraseña', 'Escriba su nueva contraseña (mínimo 8 caracteres).').then((nueva) => {
      if (!nueva) return;
      sb.auth.updateUser({ password: nueva }).then(({ error }) => avisar(error ? error.message : 'Contraseña actualizada.', error ? 'error' : ''));
    });
  }
});

iniciar().catch((e) => {
  mostrar();
  vaciar(raiz).append(h('p', { clase: 'vacio' }, 'No fue posible iniciar la app: ' + e.message));
});
