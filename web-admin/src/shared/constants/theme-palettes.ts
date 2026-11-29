// Catálogo de temas. Los colores de cada tema viven en CSS (index.css para los dos
// originales y shared/styles/theme-palettes.css, generado, para los demás); aquí solo
// están los datos para elegirlos y las muestras del selector.
export type ThemeScheme = 'light' | 'dark'

export interface ThemePalette {
  id: string
  name: string
  scheme: ThemeScheme
  description: string
  /** Colores de la muestra: fondo, tarjeta, acento y barra lateral. */
  swatch: { bg: string; card: string; accent: string; bar: string }
}

export const THEME_PALETTES: ThemePalette[] = [
  {
    id: 'clasico',
    name: 'Clásico',
    scheme: 'light',
    description: 'Azul institucional sobre blanco',
    swatch: { bg: '#f3f4f6', card: '#ffffff', accent: '#000089', bar: '#000060' },
  },
  {
    id: 'pergamino',
    name: 'Pergamino',
    scheme: 'light',
    description: 'Marfil cálido y burdeos académico',
    swatch: { bg: '#f3eee4', card: '#fffcf6', accent: '#9d2a39', bar: '#2a1417' },
  },
  {
    id: 'glaciar',
    name: 'Glaciar',
    scheme: 'light',
    description: 'Blanco nórdico y azul petróleo',
    swatch: { bg: '#edf2f5', card: '#ffffff', accent: '#005e7b', bar: '#0a2430' },
  },
  {
    id: 'indigo',
    name: 'Índigo',
    scheme: 'dark',
    description: 'Capas azuladas e índigo de marca',
    swatch: { bg: '#0b0d12', card: '#11141b', accent: '#6170f5', bar: '#0d1020' },
  },
  {
    id: 'grafito',
    name: 'Grafito',
    scheme: 'dark',
    description: 'Negro grafito neutro y bronce dorado',
    swatch: { bg: '#0a0a0b', card: '#121214', accent: '#ab6b00', bar: '#070708' },
  },
  {
    id: 'amatista',
    name: 'Amatista',
    scheme: 'dark',
    description: 'Violeta nocturno y amatista luminosa',
    swatch: { bg: '#0c0a13', card: '#13101c', accent: '#8f61d3', bar: '#09070f' },
  },
]

/** Tema base de cada esquema (no necesita atributo data-palette). */
export const DEFAULT_PALETTE: Record<ThemeScheme, string> = { light: 'clasico', dark: 'indigo' }

export const paletteById = (id: string | null | undefined) => THEME_PALETTES.find((p) => p.id === id)
