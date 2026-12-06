import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Photo } from './photo';

const PHOTO = {
  src: '/landing/hero-1600.webp',
  srcSet: '/landing/hero-800.webp 800w, /landing/hero-1600.webp 1600w',
  width: 1600,
  height: 2000,
};
const SIZES = '(min-width: 1024px) 400px, 84vw';

describe('a photograph on the front page', () => {
  it('holds its place with the theme’s hairline fill, hidden from screen readers, until the file exists', () => {
    const { container } = render(<Photo photo={null} sizes={SIZES} className="aspect-[4/5]" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(container.firstElementChild).toHaveClass('bg-hairline', 'aspect-[4/5]');
  });

  it('shows a registered photograph as decoration, in its frame and its widths, lazily', () => {
    const { container } = render(<Photo photo={PHOTO} sizes={SIZES} className="aspect-[4/5]" />);
    const image = container.querySelector('img');
    expect(image).toHaveAttribute('src', PHOTO.src);
    expect(image).toHaveAttribute('srcset', PHOTO.srcSet);
    expect(image).toHaveAttribute('sizes', SIZES);
    expect(image).toHaveAttribute('alt', '');
    expect(image).toHaveAttribute('width', '1600');
    expect(image).toHaveAttribute('height', '2000');
    expect(image).toHaveClass('aspect-[4/5]', 'object-cover');
    expect(image).toHaveAttribute('loading', 'lazy');
  });

  it('loads at once when asked, as the hero’s does', () => {
    const { container } = render(
      <Photo photo={PHOTO} sizes={SIZES} isEager className="aspect-[4/5]" />,
    );
    expect(container.querySelector('img')).toHaveAttribute('loading', 'eager');
  });
});
