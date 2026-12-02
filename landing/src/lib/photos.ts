import type { ImageMetadata } from 'astro';

// Fotos WebP de src/assets/photos, por nombre de archivo.
const files = import.meta.glob<{ default: ImageMetadata }>('../assets/photos/*.webp', { eager: true });

export const photos: Record<string, ImageMetadata> = Object.fromEntries(
  Object.entries(files).map(([path, mod]) => [path.split('/').pop()!.replace('.webp', ''), mod.default]),
);

export function photo(name: string): ImageMetadata {
  const p = photos[name];
  if (!p) throw new Error(`Falta la foto «${name}» en src/assets/photos`);
  return p;
}
