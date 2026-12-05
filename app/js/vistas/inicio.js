// Sección provisional de cada perfil: muestra la sesión real y anuncia la entrega en que se construye
import { h, NOMBRE_ROL } from '../ui.js';

export function seccionProvisional(cont, sesion, seccion) {
  const primera = seccion === undefined;
  cont.append(
    h('h1', {}, primera ? `Hola, ${sesion.nombres || sesion.alias || ''}` : seccion),
    h('p', { clase: 'intro' }, primera ? `${NOMBRE_ROL[sesion.rol]}${sesion.colegio ? ' · ' + sesion.colegio : ''}` : 'Sección del perfil ' + NOMBRE_ROL[sesion.rol]),
  );
  if (primera) {
    cont.append(h('div', { clase: 'tarjeta', estilo: 'max-width:560px;margin-bottom:16px' },
      h('h3', { estilo: 'margin-top:0' }, 'Su sesión'),
      h('dl', { clase: 'dato-sesion' },
        h('dt', {}, 'Nombre'), h('dd', {}, `${sesion.nombres} ${sesion.apellidos}`.trim() || '—'),
        h('dt', {}, 'Perfil'), h('dd', {}, NOMBRE_ROL[sesion.rol]),
        sesion.alias ? [h('dt', {}, 'Alias'), h('dd', {}, sesion.alias)] : null,
        sesion.colegio ? [h('dt', {}, 'Colegio'), h('dd', {}, sesion.colegio)] : null,
        sesion.colegio ? [h('dt', {}, 'Servicios'), h('dd', {}, [
          sesion.constructor_ia ? 'Premium · Constructor IA' : null,
          sesion.tableros_medida ? 'Premium · Tableros a la medida' : null,
        ].filter(Boolean).join(' · ') || 'Básico')] : null,
        sesion.es_demo ? [h('dt', {}, 'Datos'), h('dd', {}, h('span', { clase: 'chip demo' }, 'Ficticios (demo)'))] : null)));
  }
  cont.append(h('div', { clase: 'proximo' },
    h('p', {}, h('b', {}, primera ? 'Las secciones de este perfil se construyen en las próximas entregas.' : 'Esta sección se construye en una próxima entrega.')),
    h('p', {}, 'La base de datos ya tiene la información y las reglas de acceso; falta la pantalla.')));
}
