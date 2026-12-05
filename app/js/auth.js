// Ingreso, salida y sesión
import { sb, funcion, esVerComo } from './supa.js';

export async function ingresarConCorreo(correo, clave) {
  const { error } = await sb.auth.signInWithPassword({ email: correo.trim(), password: clave });
  if (error) {
    return error.message.includes('Invalid login') ? 'Correo o contraseña incorrectos.' : 'No fue posible ingresar: ' + error.message;
  }
  return null;
}

// Estudiante: código del simulacro y documento (la Edge Function valida y abre la sesión)
export async function ingresarConCodigo(codigo, documento) {
  const { data, error } = await funcion('ingreso-simulacro', { codigo, documento });
  if (error) return { error: error.message };
  const { error: e2 } = await sb.auth.verifyOtp({ token_hash: data.token_hash, type: 'email' });
  if (e2) return { error: 'No se pudo abrir el ingreso. Intente de nuevo.' };
  sessionStorage.setItem('fp_aplicacion', data.aplicacion_id);
  return { error: null, aplicacion_id: data.aplicacion_id };
}

export async function recuperarClave(correo) {
  const destino = location.origin + location.pathname;
  const { error } = await sb.auth.resetPasswordForEmail(correo.trim(), { redirectTo: destino });
  return error ? error.message : null;
}

// Abre la pestaña de «Ver como» con el acceso de un solo uso entregado por la Edge Function
export async function iniciarVerComo(perfilId, modo) {
  const { data, error } = await funcion('ver-como', { perfil_id: perfilId, modo });
  if (error) return error.message;
  // window.open copia el sessionStorage de esta pestaña a la nueva; luego se borra de aquí
  sessionStorage.setItem('fp_vc_pendiente', JSON.stringify(data));
  const w = window.open(location.pathname + '?vc=1', '_blank');
  setTimeout(() => sessionStorage.removeItem('fp_vc_pendiente'), 1500);
  if (!w) return 'El navegador bloqueó la ventana nueva: permita las ventanas emergentes para este sitio.';
  return null;
}

// En la pestaña «Ver como»: canjea el acceso pendiente por la sesión del usuario elegido
export async function completarVerComo() {
  if (!esVerComo) return null;
  const pendiente = sessionStorage.getItem('fp_vc_pendiente');
  if (pendiente) {
    sessionStorage.removeItem('fp_vc_pendiente');
    const d = JSON.parse(pendiente);
    await sb.auth.signOut({ scope: 'local' });
    const { error } = await sb.auth.verifyOtp({ token_hash: d.token_hash, type: 'email' });
    if (error) return 'El acceso de «Ver como» venció o ya se usó. Ciérrela y ábrala de nuevo desde el panel.';
    sessionStorage.setItem('fp_vc_info', JSON.stringify({ modo: d.modo, nombre: d.nombre, rol: d.rol }));
  }
  return null;
}

export async function salir() {
  if (esVerComo) {
    await sb.auth.signOut({ scope: 'local' });
    sessionStorage.removeItem('fp_vc_info');
    window.close();
    location.replace(location.pathname);
    return;
  }
  await sb.auth.signOut();
  sessionStorage.removeItem('fp_aplicacion');
  location.reload();
}

export async function cargarSesion() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data, error } = await sb.from('mi_sesion').select('*').maybeSingle();
  if (error || !data) {
    // La contraseña fue correcta, pero la cuenta no tiene perfil en la plataforma (o falta ejecutar un SQL)
    sessionStorage.setItem('fp_aviso_ingreso', error
      ? 'Ingresó, pero la base de datos respondió con un error: ' + error.message
      : 'Su correo y contraseña son correctos, pero la cuenta no tiene un perfil activo en la plataforma. Comuníquese con el administrador.');
    if (!esVerComo) await sb.auth.signOut({ scope: 'local' });
    return null;
  }
  return data;
}
