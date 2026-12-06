/**
 * The front page's photographs: Aveline's own, licensed, never a reference site's (design
 * PLACEHOLDER_IMAGES.md, "Empty slots"). Each place is `null` until its files are in
 * `public/landing/`; the page shows a plain fill there meanwhile. Putting a photograph in is one
 * entry here, in two or three widths so a phone never downloads the desktop's:
 * `{ src: '/landing/hero-1600.webp', srcSet: '/landing/hero-800.webp 800w, /landing/hero-1600.webp
 * 1600w', width: 1600, height: 2000 }`. They set the scene and say nothing the words don't, so each
 * is decorative (`alt=""`).
 */
export interface LandingPhoto {
  /** The largest file, for a browser that reads no `srcset`. */
  src: string;
  /** Every width of it, each with its `w` descriptor. */
  srcSet: string;
  /** The largest file's own size, so the page keeps its place before it loads. */
  width: number;
  height: number;
}

export type LandingPhotoPlace = 'hero' | 'wide' | 'table' | 'flowers' | 'stationery';

export const LANDING_PHOTOS: Record<LandingPhotoPlace, LandingPhoto | null> = {
  hero: null,
  wide: null,
  table: null,
  flowers: null,
  stationery: null,
};
