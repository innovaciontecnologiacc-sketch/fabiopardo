# Plataforma Saber · Fabio Pardo

App (PWA) de simulacros, resultados y gamificación, y página web con portal para colegios aliados.

## Estructura

```
/                     Página web (provisional mientras se construye la institucional)
/app/                 App PWA para todos los perfiles
  index.html, sw.js, manifest.webmanifest
  css/app.css
  js/config.js        URL y clave publicable de Supabase (públicas, protegidas con RLS)
  js/supa.js          Cliente de Supabase y protección del modo «Ver como»
  js/auth.js          Ingreso, salida, «Ver como»
  js/menus.js         Menú de cada perfil
  js/vistas/          Pantallas
  icons/              Logo e íconos de Fabio Pardo
/supabase/migrations/ SQL en orden (001 a 011): se ejecutan en el SQL Editor
/supabase/functions/  Edge Functions (ver-como, ingreso-simulacro)
/.github/workflows/   Tareas programadas (anti-pausa)
```

## Reglas

- JavaScript puro, sin frameworks. Supabase (Auth, Postgres con RLS, Edge Functions). GitHub Pages.
- La clave secreta de Supabase **nunca** va en el código ni en GitHub: solo existe en el entorno de las Edge Functions.
- En cada despliegue se sube `VERSION` en `app/sw.js`.
- Todo JavaScript se valida con `node --check` antes de subirlo.
- Datos de estudiantes menores de edad: Ley 1581 de 2012 (datos mínimos, nada personal en URL, rankings con alias).

## Datos de ejemplo

El proyecto Demo tiene datos ficticios marcados `es_demo`. Se borran con `select public.borrar_datos_demo();`.
