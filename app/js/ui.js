// Ayudas de interfaz sin innerHTML: todo el texto entra como texto (seguro ante datos de usuarios).
export function h(etiqueta, atributos = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'clase') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'estilo') el.setAttribute('style', v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const hijo of hijos.flat(Infinity)) {
    if (hijo === null || hijo === undefined || hijo === false) continue;
    el.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  }
  return el;
}

export function vaciar(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

let temporizador;
export function avisar(texto, tipo = '') {
  const a = document.getElementById('aviso');
  a.textContent = texto;
  a.className = 'aviso' + (tipo ? ' ' + tipo : '');
  a.hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { a.hidden = true; }, 4200);
}

export function confirmar(titulo, mensaje, textoSi = 'Aceptar') {
  return new Promise((resolver) => {
    const cerrar = (v) => { velo.remove(); resolver(v); };
    const velo = h('div', { clase: 'velo', onclick: (e) => { if (e.target === velo) cerrar(false); } },
      h('div', { clase: 'dialogo', role: 'dialog', 'aria-modal': 'true' },
        h('h2', {}, titulo),
        h('p', {}, mensaje),
        h('div', { clase: 'botones' },
          h('button', { clase: 'btn btn-borde', onclick: () => cerrar(false) }, 'Cancelar'),
          h('button', { clase: 'btn btn-primario', onclick: () => cerrar(true) }, textoSi))));
    document.body.append(velo);
  });
}

export function pedirTexto(titulo, etiqueta, valor = '') {
  return new Promise((resolver) => {
    const campo = h('textarea', { rows: '3', estilo: 'width:100%' }, valor);
    const cerrar = (v) => { velo.remove(); resolver(v); };
    const velo = h('div', { clase: 'velo' }, h('div', { clase: 'dialogo' }, h('h2', {}, titulo), h('label', {}, etiqueta), campo,
      h('div', { clase: 'botones' }, h('button', { clase: 'btn btn-borde', onclick: () => cerrar(null) }, 'Cancelar'),
        h('button', { clase: 'btn btn-primario', onclick: () => cerrar(campo.value.trim()) }, 'Aceptar'))));
    document.body.append(velo); campo.focus();
  });
}

export function pedirClave(titulo, mensaje) {
  return new Promise((resolver) => {
    const campo = h('input', { type: 'password', autocomplete: 'new-password', minlength: '8', required: true, estilo: 'width:100%' });
    const error = h('div', { clase: 'error' });
    const cerrar = (v) => { velo.remove(); resolver(v); };
    const velo = h('div', { clase: 'velo' },
      h('form', { clase: 'dialogo', onsubmit: (e) => {
        e.preventDefault();
        if (campo.value.length < 8) { error.textContent = 'Mínimo 8 caracteres.'; return; }
        cerrar(campo.value);
      } },
        h('h2', {}, titulo), h('p', {}, mensaje), h('div', { clase: 'campo' }, campo), error,
        h('div', { clase: 'botones' },
          h('button', { type: 'button', clase: 'btn btn-borde', onclick: () => cerrar(null) }, 'Cancelar'),
          h('button', { type: 'submit', clase: 'btn btn-primario' }, 'Guardar'))));
    document.body.append(velo);
    campo.focus();
  });
}

export const NOMBRE_ROL = {
  programador: 'Programador', master: 'Máster', admin: 'Administrador', coord: 'Coordinación académica',
  asesor: 'Asesor comercial', examinador: 'Examinador', docente: 'Docente', colegio: 'Colegio',
  padre: 'Familia', estudiante: 'Estudiante',
};

export function fechaHora(t) {
  if (!t) return '';
  return new Date(t).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
}

export function numero(n) { return Number(n ?? 0).toLocaleString('es-CO'); }
