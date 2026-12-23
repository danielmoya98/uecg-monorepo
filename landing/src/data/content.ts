// Contenido editable desde el panel web (módulo «Sitio web»).
// Se lee de la API al generar la página: en `astro dev` en cada recarga, y en
// `astro build` una vez por compilación. Si la API no responde, se usa el
// contenido de site.ts, así la landing siempre se puede compilar.
import * as site from './site';

export interface Contact { whatsapp: string; days: string; hours: string }
export interface Notice { date: string; tag: string; title: string; text: string; photo: string | null }
export interface Activity { photo: string | null; photos?: string[]; title: string; when: string; text: string }
/** Hito de la línea de tiempo. */
export interface Milestone { year: string; title: string; text: string }
export interface Achievement { year: string; text: string }
export interface Testimonial { quote: string; name: string; who: string; avatar: string }
export interface CalendarDate { date: string; title: string; text: string }

export interface Admissions {
  year: number;
  opens: string | null;
  closes: string | null;
  /** `text`: un documento por línea. */
  requirements: { title: string; text: string }[];
  steps: { title: string; text: string }[];
}

/** Foto subida por el colegio desde el panel. */
export interface UploadedPhoto { label: string; width: number; height: number }

export interface SiteContent {
  contact: Contact;
  history: Milestone[];
  notices: Notice[];
  activities: Activity[];
  achievements: Achievement[];
  testimonials: Testimonial[];
  calendar: { year: number; dates: CalendarDate[] };
  admissions: Admissions;
  photos: Record<site.Spot, string>;
  uploadedPhotos: Record<string, UploadedPhoto>;
}

export const API_URL = (import.meta.env.PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(/\/+$/, '');
// En desarrollo se consulta en cada visita: corto. Al construir para publicar (Cloudflare Pages),
// la API gratuita de Render puede estar dormida y tarda hasta un minuto en despertar.
const FETCH_TIMEOUT_MS = import.meta.env.PROD ? 90_000 : 3000;

const fallback: SiteContent = {
  contact: { whatsapp: site.school.whatsapp, days: site.school.hours.days, hours: site.school.hours.time },
  history: site.history,
  notices: site.notices,
  activities: site.activities,
  achievements: site.achievements,
  testimonials: site.testimonials,
  calendar: { year: site.calendar.year, dates: site.calendar.dates },
  admissions: site.admissions,
  photos: site.spots,
  uploadedPhotos: {},
};

async function fetchContent(): Promise<SiteContent> {
  try {
    const res = await fetch(`${API_URL}/public/website`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    const d = body?.data ?? body;
    return {
      contact: d.contact ?? fallback.contact,
      history: d.history?.items ?? fallback.history,
      notices: d.notices?.items ?? fallback.notices,
      activities: d.activities?.items ?? fallback.activities,
      achievements: d.achievements?.items ?? fallback.achievements,
      testimonials: d.testimonials?.items ?? fallback.testimonials,
      calendar: d.calendar ?? fallback.calendar,
      admissions: d.admissions ?? fallback.admissions,
      photos: { ...fallback.photos, ...d.photos },
      uploadedPhotos: d.uploadedPhotos ?? {},
    };
  } catch (e) {
    console.warn(`[landing] Sin contenido de la API (${API_URL}): se usa el de site.ts. ${(e as Error).message}`);
    return fallback;
  }
}

// Varias secciones piden el contenido al armar la misma página: una sola consulta.
let cached: { at: number; promise: Promise<SiteContent> } | null = null;

export function getContent(): Promise<SiteContent> {
  if (!cached || Date.now() - cached.at > 2000) cached = { at: Date.now(), promise: fetchContent() };
  return cached.promise;
}

export const whatsappLink = (
  number: string,
  text = 'Hola, quisiera información sobre la Unidad Educativa Che Guevara.',
) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
