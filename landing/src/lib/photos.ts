import type { ImageMetadata } from 'astro';
import { API_URL, getContent } from '../data/content';

// Fotos de muestra (src/assets/photos, por nombre de archivo). Las del colegio se suben desde el panel.
const files = import.meta.glob<{ default: ImageMetadata }>('../assets/photos/*.webp', { eager: true });

const samples: Record<string, ImageMetadata> = Object.fromEntries(
  Object.entries(files).map(([path, mod]) => [path.split('/').pop()!.replace('.webp', ''), mod.default]),
);

/** Punto que queda a la vista al recortar (object-position), donde el centro no sirve. */
const focus: Record<string, string> = { 'docente-3': '22% 50%' };

export interface Photo {
  /** Para `<Image {...photo.image} />`. */
  image: { src: ImageMetadata } | { src: string; width: number; height: number };
  /** Solo en las subidas: el nombre que le puso el colegio. */
  label?: string;
  focus?: string;
}

/** Foto de muestra o subida, por su id. `null` si ya no existe. */
export async function photo(id: string | null | undefined): Promise<Photo | null> {
  if (!id) return null;
  if (samples[id]) return { image: { src: samples[id] }, focus: focus[id] };
  const uploaded = (await getContent()).uploadedPhotos[id];
  if (!uploaded) return null;
  const { label, width, height } = uploaded;
  return { image: { src: `${API_URL}/public/website/photos/${id}`, width, height }, label };
}

export async function photos(ids: (string | null | undefined)[]): Promise<Photo[]> {
  return (await Promise.all(ids.map(photo))).filter((p) => p !== null);
}
