// Gráficas con Chart.js (se carga solo cuando una pantalla lo necesita)
import { h } from './ui.js';

let cargado = null;
async function Chart() {
  if (!cargado) cargado = import('https://cdn.jsdelivr.net/npm/chart.js@4.4.4/auto/+esm').then((m) => m.default);
  return cargado;
}

export const COLORES = { morado: '#3C1675', morado2: '#5B2BA8', lima: '#ABFF04', limaOsc: '#6E9F00', gris: '#B8B2C8',
  niveles: ['#E57373', '#FFB74D', '#AED581', '#43A047'], areas: { LC: '#5B2BA8', MA: '#1E88E5', SC: '#F4511E', CN: '#43A047', IN: '#8E24AA' } };

export async function grafica(config, alto = 260) {
  const lienzo = h('canvas', { role: 'img', 'aria-label': config.titulo || 'Gráfica' });
  const caja = h('div', { estilo: `position:relative;height:${alto}px` }, lienzo);
  const C = await Chart();
  // eslint-disable-next-line no-new
  new C(lienzo, {
    type: config.tipo,
    data: { labels: config.etiquetas, datasets: config.series },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: config.series.length > 1, position: 'bottom' }, title: { display: !!config.titulo, text: config.titulo } },
      scales: config.tipo === 'doughnut' ? {} : {
        x: { stacked: !!config.apilado, grid: { display: false } },
        y: { stacked: !!config.apilado, beginAtZero: true, max: config.max, ticks: { precision: 0 } },
      },
      indexAxis: config.horizontal ? 'y' : 'x',
    },
  });
  return caja;
}
