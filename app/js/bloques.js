// Dibuja los bloques de una pregunta (párrafo, lista, tabla, fórmula, imagen, diagrama) sin innerHTML
import { h } from './ui.js';

// Formato de cada trozo de texto: 1 negrilla, 2 cursiva, 4 variable (cursiva), 8 subrayado
function trozo([texto, f]) {
  if (texto === null || texto === undefined || texto === 'null') return '';
  let el = document.createTextNode(String(texto));
  if (f & 8) el = h('u', {}, el);
  if (f & 2 || f & 4) el = h('i', {}, el);
  if (f & 1) el = h('b', {}, el);
  return el;
}

// imagenes: función que recibe la ruta guardada y devuelve la URL firmada (o null)
export function dibujarBloques(bloques, imagenes = () => null) {
  const frag = document.createDocumentFragment();
  let lista = null;
  for (const b of bloques || []) {
    const [tipo, dato] = b;
    if (tipo !== 'li') lista = null;
    if (tipo === 'p') { const t = (dato || []).map(trozo).filter((x) => x !== ''); if (t.length) frag.append(h('p', { clase: 'bq-p' }, t)); }
    else if (tipo === 'li') {
      if (!lista) { lista = h('ul', { clase: 'bq-ul' }); frag.append(lista); }
      lista.append(h('li', {}, (dato || []).map(trozo)));
    } else if (tipo === 'm') frag.append(h('div', { clase: 'bq-m' }, dato));
    else if (tipo === 'tb') {
      const [cab, ...filas] = dato || [];
      frag.append(h('div', { clase: 'bq-tb' }, h('table', {},
        cab ? h('thead', {}, h('tr', {}, cab.map((c) => h('th', {}, c)))) : null,
        h('tbody', {}, filas.map((f) => h('tr', {}, f.map((c) => h('td', {}, c))))))));
    } else if (tipo === 'img') {
      const url = imagenes(dato);
      frag.append(url ? h('img', { clase: 'bq-img', src: url, alt: 'Imagen de la pregunta', loading: 'lazy' })
        : h('div', { clase: 'bq-sinimg' }, 'Imagen no disponible'));
    } else if (tipo === 'diagrama') frag.append(diagrama(dato));
  }
  return frag;
}

// Diagramas simples generados por el constructor (barras o línea) en SVG
function diagrama(d) {
  if (!d || !Array.isArray(d.x) || !Array.isArray(d.y)) return h('div', { clase: 'bq-sinimg' }, 'Diagrama');
  const NS = 'http://www.w3.org/2000/svg';
  const W = 420, H = 230, m = { l: 44, r: 12, t: 26, b: 40 };
  const max = Math.max(...d.y) * 1.15 || 1;
  const sx = (i) => m.l + (i + 0.5) * ((W - m.l - m.r) / d.x.length);
  const sy = (v) => H - m.b - (v / max) * (H - m.t - m.b);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'bq-diag');
  const el = (t, a, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; svg.append(e); return e; };
  el('text', { x: W / 2, y: 16, 'text-anchor': 'middle', 'font-weight': '700', 'font-size': '13' }, d.titulo || '');
  el('line', { x1: m.l, y1: H - m.b, x2: W - m.r, y2: H - m.b, stroke: '#888' });
  el('line', { x1: m.l, y1: m.t, x2: m.l, y2: H - m.b, stroke: '#888' });
  const bw = (W - m.l - m.r) / d.x.length * 0.6;
  d.x.forEach((x, i) => {
    el('text', { x: sx(i), y: H - m.b + 16, 'text-anchor': 'middle', 'font-size': '11' }, x);
    if (d.tipo === 'barras') el('rect', { x: sx(i) - bw / 2, y: sy(d.y[i]), width: bw, height: H - m.b - sy(d.y[i]), fill: '#5B2BA8' });
  });
  if (d.tipo !== 'barras') {
    el('polyline', { points: d.y.map((v, i) => `${sx(i)},${sy(v)}`).join(' '), fill: 'none', stroke: '#5B2BA8', 'stroke-width': '2.5' });
    d.y.forEach((v, i) => el('circle', { cx: sx(i), cy: sy(v), r: 3.5, fill: '#5B2BA8' }));
  }
  for (let k = 0; k <= 4; k++) {
    const v = (max / 4) * k;
    el('text', { x: m.l - 6, y: sy(v) + 4, 'text-anchor': 'end', 'font-size': '10' }, Math.round(v * 10) / 10);
  }
  el('text', { x: W / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': '11' }, d.eje_x || '');
  const ey = el('text', { x: 12, y: H / 2, 'text-anchor': 'middle', 'font-size': '11' }, d.eje_y || '');
  ey.setAttribute('transform', `rotate(-90 12 ${H / 2})`);
  return svg;
}

// Texto plano de los bloques (para listas y resúmenes)
export function textoPlano(bloques) {
  return (bloques || []).filter((b) => b[0] === 'p' || b[0] === 'li').map((b) => (b[1] || []).map((t) => t[0]).join('')).join(' ');
}
