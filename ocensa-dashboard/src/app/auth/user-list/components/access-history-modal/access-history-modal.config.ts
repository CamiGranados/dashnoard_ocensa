import { MESES } from '../../../../shared/charts/chart-dates';
import { diasNaturalesEntre, etiquetaDia, hora12 } from '../../../../shared/pipes/fecha-relativa.pipe';

/** Accesos por página del modal (el backend acepta hasta 100). */
export const ACCESOS_POR_PAGINA = 10;

export interface FechaAcceso {
  /** "22 Dic 2026, 10:24 AM" (hora local). */
  exacta: string;
  /** "Hoy" · "Ayer" · "Hace 3 días"; `null` si ya pasó una semana (la exacta basta). */
  relativa: string | null;
}

/** `accessedAt` (ISO en UTC) → fecha y hora locales del acceso. */
export function fechaDeAcceso(iso: string, ahora: Date = new Date()): FechaAcceso {
  const fecha = new Date(iso);
  const exacta = `${fecha.getDate()} ${MESES[fecha.getMonth()]} ${fecha.getFullYear()}, ${hora12(fecha)}`;
  const dias = diasNaturalesEntre(fecha, ahora);
  return { exacta, relativa: dias >= 0 && dias < 7 ? etiquetaDia(fecha, ahora) : null };
}

export interface NavegadorResumido {
  /** "Chrome · Windows", "Safari · iOS", "PostmanRuntime"... */
  texto: string;
  movil: boolean;
}

/** Orden importa: Edge y Opera también dicen "Chrome", y Chrome también dice "Safari". */
const NAVEGADORES: readonly [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Version\/.*Safari\//, 'Safari'],
];

const SISTEMAS: readonly [RegExp, string][] = [
  [/Windows/, 'Windows'],
  [/Android/, 'Android'],
  [/iPhone|iPad|iPod/, 'iOS'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/Linux/, 'Linux'],
];

/** Encabezado User-Agent → "Navegador · Sistema". El texto completo va en el `title`. */
export function resumirNavegador(userAgent: string | null): NavegadorResumido {
  const ua = userAgent?.trim() ?? '';
  if (!ua) return { texto: 'Desconocido', movil: false };

  // Otro cliente (Postman, curl...): su nombre es lo primero, antes de "/" o del espacio.
  const navegador =
    NAVEGADORES.find(([patron]) => patron.test(ua))?.[1] ?? ua.split(/[/\s]/)[0];
  const sistema = SISTEMAS.find(([patron]) => patron.test(ua))?.[1];

  return {
    texto: sistema ? `${navegador} · ${sistema}` : navegador,
    movil: /Mobi|Android|iPhone|iPad|iPod/.test(ua),
  };
}
