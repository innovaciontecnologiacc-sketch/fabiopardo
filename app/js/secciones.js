// Qué pantalla abre cada sección del menú, por perfil. Las que no estén aquí muestran «próxima entrega».
// Las pantallas se cargan solo cuando se abren.
const v = (archivo, funcion, ...extra) => async (cont, sesion, nav) => {
  const m = await import(`./vistas/${archivo}.js`);
  return m[funcion](cont, sesion, ...extra, nav);
};

const resultadosInst = v('resultados', 'seccionResultadosInst', false);
const resultadosLinea = v('resultados', 'seccionResultadosInst', true);
const resultadosPersonal = v('resultados', 'seccionResultadosPersonal');
const monitor = v('monitor', 'seccionMonitor');

export const SECCIONES = {
  programador: {
    'Ver como': v('programador', 'seccionProgramador'), Sistema: v('programador', 'seccionProgramador'), Auditoría: v('programador', 'seccionProgramador'),
    'Simulacros en línea': monitor, Resultados: resultadosInst,
  },
  estudiante: {
    'Mi isla': v('estudiante', 'seccionIsla'), Logros: v('estudiante', 'seccionLogros'), 'Mi avatar': v('estudiante', 'seccionAvatar'),
    Hangar: v('estudiante', 'seccionHangar'), 'Plaza de juegos': v('estudiante', 'seccionPlaza'),
    Resultados: resultadosPersonal,
    'Simulacros en línea': async (cont, sesion, nav) => {
      const m = await import('./vistas/simulacro.js');
      return m.listaSimulacros(cont, (id) => nav.pantallaCompleta(id));
    },
  },
  padre: { Inicio: v('familia', 'seccionInicioFamilia'), Resultados: resultadosPersonal, Asistencia: v('estudiante', 'seccionIsla'),
    Calendario: v('familia', 'seccionCalendario'), Programa: v('estudiante', 'seccionIsla') },
  examinador: { Asignaciones: v('examinador', 'seccionAsignaciones'), 'Llamar a lista': v('examinador', 'seccionLista'), Novedades: v('examinador', 'seccionNovedades') },
  coord: {
    Panel: v('coordinacion', 'seccionPanel'), Grupos: v('coordinacion', 'seccionGrupos'), 'Crear grupo': v('coordinacion', 'seccionCrearGrupo'),
    Programación: v('comun', 'seccionCronograma'), Preguntas: v('coordinacion', 'seccionPreguntas'), 'Docentes y examinadores': v('coordinacion', 'seccionPersonal'),
    Histórico: v('coordinacion', 'seccionHistorico'), Nómina: v('coordinacion', 'seccionNomina'), Asistencia: v('coordinacion', 'seccionAsistenciaGrupo'),
    Cronogramas: v('comun', 'seccionCronograma'), 'Hojas de vida': v('comun', 'seccionHojaVida'),
    'Simulacros en línea': monitor, Resultados: resultadosInst, 'Resultados en línea': resultadosLinea,
  },
  admin: {
    'Panel financiero': v('admin', 'seccionPanelFinanciero'), Matrículas: v('admin', 'seccionMatriculas'), 'Colegios y contratos': v('admin', 'seccionColegios'),
    'Cursos y libros': v('admin', 'seccionCursos'), 'Otros productos': v('admin', 'seccionProductos'), Docentes: v('admin', 'seccionDocentesAdmin'),
    Examinadores: v('admin', 'seccionExaminadoresAdmin'), 'Pagos de nómina': v('admin', 'seccionPagosNomina'), Programación: v('comun', 'seccionCronograma'),
    'Autorizaciones de valor': v('comun', 'seccionAutorizaciones'), Cronogramas: v('comun', 'seccionCronograma'), 'Hojas de vida': v('comun', 'seccionHojaVida'),
    'Simulacros en línea': monitor, 'Resultados en línea': resultadosLinea, 'Solicitudes web': v('comun', 'seccionContactosWeb'),
  },
  asesor: {
    Panel: v('asesor', 'seccionPanelAsesor'), 'Colegios y oportunidades': v('asesor', 'seccionOportunidades'), 'Nueva propuesta': v('asesor', 'seccionNuevaPropuesta'),
    'Cronogramas y socializaciones': v('comun', 'seccionCronograma'), 'Hojas de vida': v('comun', 'seccionHojaVida'),
    'Simulacros en línea': monitor, 'Resultados de mis colegios': resultadosInst, 'Agenda de visitas': v('asesor', 'seccionAgenda'), 'Cursos y servicios': v('asesor', 'seccionCatalogo'), 'Solicitudes web': v('comun', 'seccionContactosWeb'),
  },
  master: {
    'Panel de indicadores': v('master', 'seccionIndicadores'), Aprobaciones: v('master', 'seccionAprobaciones'), Comercial: v('master', 'seccionComercialMaster'),
    Académico: resultadosInst, Financiero: v('admin', 'seccionPanelFinanciero'), 'Cronogramas y hojas de vida': v('comun', 'seccionHojaVida'), Reportes: v('master', 'seccionReportes'),
  },
  colegio: {
    Inicio: v('colegio', 'seccionInicioColegio'), 'Resultados de simulacros': resultadosInst, 'Simulacros en línea': monitor,
    Cronograma: v('comun', 'seccionCronograma'), 'Constructor IA': v('constructor', 'seccionConstructor'),
    'Tableros a la medida': v('colegio', 'seccionTableros'), 'Mi plan': v('colegio', 'seccionMiPlan'),
  },
  docente: {
    Hoy: v('docente', 'seccionHoy'), Programación: v('docente', 'seccionProgramacion'), Asistencia: v('docente', 'seccionAsistencia'),
    Dinámicas: v('docente', 'seccionDinamicas'), 'Presentar preguntas': v('docente', 'seccionPresentar'),
    'Monedas y reconocimientos': v('docente', 'seccionReconocimientos'), 'Resultados del grupo': resultadosInst, 'Constructor IA': v('constructor', 'seccionConstructor'), 'Mi avatar': v('estudiante', 'seccionAvatar'),
  },
};
