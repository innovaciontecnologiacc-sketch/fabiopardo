// Tablas y exportación a CSV reutilizables
import { h } from './ui.js';

// columnas: [{ t: 'Título', f: (fila) => contenido, csv: (fila) => texto }]
export function tablaDatos(columnas, filas, vacio = 'Sin datos.') {
  return h('div', { clase: 'tabla-cont' }, h('table', {},
    h('thead', {}, h('tr', {}, columnas.map((c) => h('th', {}, c.t)))),
    h('tbody', {}, filas.length ? filas.map((r) => h('tr', {}, columnas.map((c) => h('td', {}, c.f(r) ?? ''))))
      : h('tr', {}, h('td', { colspan: String(columnas.length), clase: 'vacio' }, vacio)))));
}

export function descargarCSV(nombre, columnas, filas) {
  const esc = (v) => { const s = v == null ? '' : String(v); return /[";\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
  const texto = [columnas.map((c) => esc(c.t)).join(';'), ...filas.map((r) => columnas.map((c) => esc(c.csv ? c.csv(r) : c.f(r))).join(';'))].join('\n');
  const url = URL.createObjectURL(new Blob(['﻿' + texto], { type: 'text/csv;charset=utf-8' }));
  const a = h('a', { href: url, download: nombre.endsWith('.csv') ? nombre : nombre + '.csv' });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const botonCSV = (nombre, columnas, filas) => h('button', { clase: 'btn btn-borde btn-chico', onclick: () => descargarCSV(nombre, columnas, filas) }, 'Descargar CSV (Excel)');
