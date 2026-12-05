// Cliente de Supabase y protección del modo «Ver como».
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_CLAVE } from './config.js';

// Una pestaña abierta con «Ver como» guarda su sesión aparte (sessionStorage),
// así no reemplaza la sesión del programador en las demás pestañas.
export const esVerComo = new URLSearchParams(location.search).has('vc');

export const sb = createClient(SUPABASE_URL, SUPABASE_CLAVE, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: !esVerComo,   // recibe el enlace de recuperación de contraseña
    storageKey: esVerComo ? 'fp-vercomo' : 'fp-sesion',
    storage: esVerComo ? window.sessionStorage : window.localStorage,
  },
});

export function infoVerComo() {
  if (!esVerComo) return null;
  try { return JSON.parse(sessionStorage.getItem('fp_vc_info') || 'null'); } catch { return null; }
}
export const soloLectura = () => {
  const i = infoVerComo();
  return !!i && i.modo !== 'cambios';
};

// Funciones que solo consultan: permitidas en modo solo lectura
const RPC_CONSULTA = new Set([
  'cupo_constructor', 'raza_sugerida', 'pregunta_dinamica', 'distribucion_dinamica', 'posiciones_dinamica',
  'ranking_grupo', 'resumen_sistema', 'preguntas_intento',
]);
const MENSAJE_LECTURA = 'Está en «Ver como» de solo lectura: esta acción está desactivada.';

export function rpc(nombre, args) {
  if (soloLectura() && !RPC_CONSULTA.has(nombre)) return Promise.resolve({ data: null, error: { message: MENSAJE_LECTURA } });
  return sb.rpc(nombre, args);
}

// Acceso a tablas: en solo lectura bloquea insertar, actualizar y borrar
export function tabla(nombre) {
  const q = sb.from(nombre);
  if (!soloLectura()) return q;
  return new Proxy(q, {
    get(objetivo, prop) {
      if (['insert', 'update', 'upsert', 'delete'].includes(prop)) {
        return () => { throw new Error(MENSAJE_LECTURA); };
      }
      const v = objetivo[prop];
      return typeof v === 'function' ? v.bind(objetivo) : v;
    },
  });
}

export async function funcion(nombre, cuerpo) {
  const { data, error } = await sb.functions.invoke(nombre, { body: cuerpo });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); if (j?.error) msg = j.error; } catch { /* sin cuerpo */ }
    return { data: null, error: { message: msg } };
  }
  return { data, error: null };
}
