import { cx, Lozenge } from '@/ui';

import type { LandingPhoto } from '../photos';

interface PhotoProps {
  /** `null` until Aveline's licensed photograph is registered in `photos.ts`. */
  photo: LandingPhoto | null;
  /** How wide it is shown at each width, so a phone picks a small file (DESIGN_SYSTEM §6). */
  sizes: string;
  /** The frame's shape and size: an aspect ratio and a width. */
  className: string;
  /** On the first screen it loads at once; below it, when near. */
  isEager?: boolean;
}

/**
 * A photograph in a square-cornered frame (DESIGN_SYSTEM §5, §6), filling it as uploaded. Until
 * the file exists, a plain fill with a lozenge holds its place, hidden from screen readers. The
 * fill is the theme's `hairline` colour, decorative as a hairline is: sand on Ivory and Linen,
 * burgundy-raised on Bordeaux.
 */
export function Photo({ photo, sizes, className, isEager = false }: PhotoProps) {
  if (!photo) {
    return (
      <div
        aria-hidden="true"
        className={cx('bg-hairline flex items-center justify-center', className)}
      >
        <Lozenge />
      </div>
    );
  }
  return (
    <img
      src={photo.src}
      srcSet={photo.srcSet}
      sizes={sizes}
      alt=""
      width={photo.width}
      height={photo.height}
      loading={isEager ? 'eager' : 'lazy'}
      decoding="async"
      className={cx('block object-cover', className)}
    />
  );
}
