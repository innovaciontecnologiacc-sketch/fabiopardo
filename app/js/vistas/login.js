// Pantalla de ingreso: «Ingreso» (correo y contraseña; el rol lo decide la cuenta) y «Estudiante» (código y documento)
import { h, vaciar, avisar } from '../ui.js';
import { ingresarConCorreo, ingresarConCodigo, recuperarClave } from '../auth.js';

export function pantallaIngreso(raiz, alIngresar) {
  const qs = new URLSearchParams(location.search);
  let pestana = qs.get('codigo') || qs.get('ingreso') === 'estudiante' ? 'estudiante' : 'ingreso';
  const error = h('div', { clase: 'error', role: 'alert' }, sessionStorage.getItem('fp_aviso_ingreso') || '');
  sessionStorage.removeItem('fp_aviso_ingreso');
  const cuerpo = h('div');

  function formCorreo() {
    const correo = h('input', { id: 'correo', type: 'email', autocomplete: 'username', required: true, placeholder: 'nombre@correo.com' });
    const clave = h('input', { id: 'clave', type: 'password', autocomplete: 'current-password', required: true });
    const boton = h('button', { clase: 'btn btn-primario btn-bloque', type: 'submit' }, 'Ingresar');
    return h('form', {
      onsubmit: async (e) => {
        e.preventDefault(); error.textContent = ''; boton.disabled = true;
        const msg = await ingresarConCorreo(correo.value, clave.value);
        boton.disabled = false;
        if (msg) error.textContent = msg; else alIngresar();
      },
    },
    h('div', { clase: 'campo' }, h('label', { for: 'correo' }, 'Correo'), correo),
    h('div', { clase: 'campo' }, h('label', { for: 'clave' }, 'Contraseña'), clave),
    error, boton,
    h('p', { clase: 'nota', estilo: 'text-align:center;margin-top:14px' },
      h('a', { href: '#', onclick: async (e) => {
        e.preventDefault();
        if (!correo.value) { error.textContent = 'Escriba su correo para enviarle el enlace de recuperación.'; return; }
        const m = await recuperarClave(correo.value);
        avisar(m ? 'No se pudo enviar: ' + m : 'Si el correo está registrado, recibirá un enlace para crear una nueva contraseña.', m ? 'error' : '');
      } }, '¿Olvidó su contraseña?')));
  }

  function formEstudiante() {
    const codigo = h('input', { id: 'codigo', autocomplete: 'off', required: true, maxlength: '8', placeholder: 'Ej.: 4F7K2Q',
      estilo: 'text-transform:uppercase;letter-spacing:.15em;font-weight:800',
      value: new URLSearchParams(location.search).get('codigo') || '' });
    const doc = h('input', { id: 'documento', inputmode: 'numeric', autocomplete: 'off', required: true, placeholder: 'Número de documento' });
    const boton = h('button', { clase: 'btn btn-lima btn-bloque', type: 'submit' }, 'Entrar al simulacro');
    return h('form', {
      onsubmit: async (e) => {
        e.preventDefault(); error.textContent = ''; boton.disabled = true; boton.textContent = 'Verificando…';
        const r = await ingresarConCodigo(codigo.value, doc.value);
        boton.disabled = false; boton.textContent = 'Entrar al simulacro';
        if (r.error) error.textContent = r.error; else alIngresar();
      },
    },
    h('div', { clase: 'campo' }, h('label', { for: 'codigo' }, 'Código del simulacro'), codigo),
    h('div', { clase: 'campo' }, h('label', { for: 'documento' }, 'Documento de identidad'), doc),
    error, boton,
    h('p', { clase: 'nota' }, 'El código lo entrega el examinador o tu colegio. Solo sirve para presentar simulacros en línea.'));
  }

  const tabs = h('div', { clase: 'pestanas', role: 'tablist' });
  function pintar() {
    vaciar(tabs);
    for (const [k, t] of [['ingreso', 'Ingreso'], ['estudiante', 'Estudiante']]) {
      tabs.append(h('button', { role: 'tab', 'aria-selected': String(pestana === k), onclick: () => { pestana = k; error.textContent = ''; pintar(); } }, t));
    }
    vaciar(cuerpo).append(pestana === 'ingreso' ? formCorreo() : formEstudiante());
  }
  pintar();

  vaciar(raiz).append(
    h('main', { clase: 'ingreso' },
      h('section', { clase: 'ingreso-marca' },
        h('img', { src: 'icons/logo.png', alt: 'Fabio Pardo Centro Educativo' }),
        h('p', {}, 'Simulacros, resultados y progreso para estudiantes, familias, docentes y colegios aliados.')),
      h('section', { clase: 'ingreso-panel' },
        h('div', { clase: 'tarjeta-ingreso' },
          h('h1', {}, 'Bienvenido'),
          h('p', { clase: 'sub' }, 'Plataforma Saber · Fabio Pardo'),
          tabs, cuerpo,
          h('p', { clase: 'nota', estilo: 'margin-top:18px' },
            'Sus datos se tratan según la Ley 1581 de 2012 y la política de tratamiento de datos de Fabio Pardo.')))));
}
