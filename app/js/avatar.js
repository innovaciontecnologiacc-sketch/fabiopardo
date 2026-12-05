// Avatar sencillo en SVG (versión de construcción del avatar manga del diseño: piel, cabello, ropa, accesorio y raza)
export const PIELES = ['#F6D7C3', '#E8B896', '#C98E66', '#9C6644', '#6B4226'];
export const PELOS = ['#2B1B12', '#5A3825', '#A0522D', '#E1B04A', '#7A3E9D', '#1F6FB2'];
export const ROPAS = ['#3C1675', '#5B2BA8', '#1E88E5', '#43A047', '#F4511E', '#E91E63', '#212121', '#ABFF04'];
export const PEINADOS = ['corto', 'largo', 'erizado', 'cola'];
const RAZA = { magos: '#43A047', forjadores: '#1E88E5', oraculos: '#5B2BA8', guardianes: '#F4511E', navegantes: '#8E24AA', aprendiz: '#9E9E9E' };

export function avatarSVG(cfg = {}, raza = 'aprendiz', tam = 120) {
  const NS = 'http://www.w3.org/2000/svg';
  const piel = PIELES[cfg.piel ?? (cfg.preset ?? 0) % PIELES.length];
  const pelo = PELOS[cfg.pelo ?? (cfg.preset ?? 0) % PELOS.length];
  const ropa = ROPAS[cfg.ropa ?? (cfg.preset ?? 0) % ROPAS.length];
  const peinado = PEINADOS[cfg.peinado ?? (cfg.preset ?? 0) % PEINADOS.length];
  const acc = [...(cfg.acc || []), ...(cfg.prem || [])];
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 120 140'); svg.setAttribute('width', tam); svg.setAttribute('height', tam * 140 / 120);
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Avatar');
  const e = (t, a) => { const el = document.createElementNS(NS, t); for (const k in a) el.setAttribute(k, a[k]); svg.append(el); return el; };
  if (acc.includes('aura')) e('circle', { cx: 60, cy: 70, r: 58, fill: '#ABFF04', opacity: 0.25 });
  if (acc.includes('alas') || acc.includes('alas-dragon')) {
    const c = acc.includes('alas-dragon') ? '#6E9F00' : '#FFFFFF';
    e('path', { d: 'M38 90 Q5 60 12 110 Q25 100 40 108Z', fill: c, stroke: '#ccc' });
    e('path', { d: 'M82 90 Q115 60 108 110 Q95 100 80 108Z', fill: c, stroke: '#ccc' });
  }
  e('rect', { x: 30, y: 92, width: 60, height: 46, rx: 20, fill: ropa });                       // cuerpo
  e('rect', { x: 52, y: 92, width: 16, height: 10, fill: piel });                                 // cuello
  e('circle', { cx: 92, cy: 100, r: 9, fill: RAZA[raza] || RAZA.aprendiz, stroke: '#fff', 'stroke-width': 2 }); // emblema de raza
  if (peinado === 'largo') e('rect', { x: 28, y: 40, width: 64, height: 60, rx: 22, fill: pelo });
  e('ellipse', { cx: 60, cy: 62, rx: 30, ry: 33, fill: piel });                                   // cara
  if (peinado === 'corto' || peinado === 'largo') e('path', { d: 'M30 58 Q32 26 60 26 Q88 26 90 58 Q76 44 60 46 Q44 44 30 58Z', fill: pelo });
  if (peinado === 'erizado') e('path', { d: 'M28 58 L34 30 L44 42 L50 22 L60 38 L70 20 L76 40 L86 28 L92 58 Q76 46 60 48 Q44 46 28 58Z', fill: pelo });
  if (peinado === 'cola') { e('path', { d: 'M30 58 Q32 26 60 26 Q88 26 90 58 Q76 44 60 46 Q44 44 30 58Z', fill: pelo }); e('ellipse', { cx: 94, cy: 50, rx: 8, ry: 18, fill: pelo }); }
  e('ellipse', { cx: 48, cy: 66, rx: 5, ry: 7, fill: '#1F1633' }); e('ellipse', { cx: 72, cy: 66, rx: 5, ry: 7, fill: '#1F1633' });
  e('circle', { cx: 50, cy: 63, r: 2, fill: '#fff' }); e('circle', { cx: 74, cy: 63, r: 2, fill: '#fff' });
  e('path', { d: 'M52 80 Q60 86 68 80', stroke: '#9C4A3A', 'stroke-width': 2.5, fill: 'none', 'stroke-linecap': 'round' });
  if (acc.includes('gafas-sol')) { e('rect', { x: 38, y: 60, width: 18, height: 11, rx: 4, fill: '#1F1633' }); e('rect', { x: 64, y: 60, width: 18, height: 11, rx: 4, fill: '#1F1633' }); e('line', { x1: 56, y1: 64, x2: 64, y2: 64, stroke: '#1F1633', 'stroke-width': 2 }); }
  if (acc.includes('gorra')) e('path', { d: 'M30 46 Q60 18 90 46 L100 50 L30 50Z', fill: '#ABFF04' });
  if (acc.includes('audifonos') || acc.includes('audifonos-dorados')) { const c = acc.includes('audifonos-dorados') ? '#E1B04A' : '#333'; e('path', { d: 'M28 64 Q28 22 60 22 Q92 22 92 64', stroke: c, 'stroke-width': 5, fill: 'none' }); e('rect', { x: 22, y: 58, width: 10, height: 16, rx: 4, fill: c }); e('rect', { x: 88, y: 58, width: 10, height: 16, rx: 4, fill: c }); }
  if (acc.includes('corona') || acc.includes('corona-oro')) e('path', { d: 'M40 30 L44 14 L52 26 L60 10 L68 26 L76 14 L80 30Z', fill: '#E1B04A', stroke: '#B8860B' });
  if (acc.includes('sombrero-mago')) e('path', { d: 'M34 40 L60 2 L86 40Z', fill: '#5B2BA8', stroke: '#ABFF04', 'stroke-width': 2 });
  if (acc.includes('matraz')) e('path', { d: 'M100 112 l0-10 h6 l0 10 l7 14 h-20z', fill: '#AED581', stroke: '#33691E' });
  if (acc.includes('compas')) e('path', { d: 'M102 104 l-6 24 M102 104 l6 24', stroke: '#E1B04A', 'stroke-width': 3 });
  if (acc.includes('pluma')) e('path', { d: 'M96 128 Q104 108 116 100 Q108 116 98 128Z', fill: '#fff', stroke: '#5B2BA8' });
  if (acc.includes('globo-terraqueo')) { e('circle', { cx: 106, cy: 120, r: 10, fill: '#64B5F6', stroke: '#1E88E5' }); e('path', { d: 'M100 116 q6 2 4 8 q6 0 8-6', fill: '#81C784' }); }
  if (acc.includes('escudo')) e('path', { d: 'M8 100 h20 v14 q0 12-10 18 q-10-6-10-18z', fill: '#F4511E', stroke: '#fff', 'stroke-width': 2 });
  if (acc.includes('baston')) e('line', { x1: 14, y1: 96, x2: 20, y2: 138, stroke: '#90CAF9', 'stroke-width': 5, 'stroke-linecap': 'round' });
  return svg;
}
