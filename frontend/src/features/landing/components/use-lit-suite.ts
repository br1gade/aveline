import { useEffect, useState, type RefObject } from 'react';

/** How the suite leans and where the light falls, as CSS reads them (`landing.css`). */
export interface Light {
  /** Tilt, in degrees. */
  rx: number;
  ry: number;
  /** The light's place on the picture, 0 to 1 from the top left. */
  lx: number;
  ly: number;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** A point on the picture to the suite's lean, at most 6° each way, and the light there. */
export function tiltFrom(x: number, y: number): Light {
  const across = clamp(x);
  const down = clamp(y);
  return { rx: (0.5 - down) * 10, ry: (across - 0.5) * 12, lx: across, ly: down };
}

/** With no pointer, the light wanders slowly over the suite, as a lamp might sway. */
export function driftAt(ms: number): Light {
  const seconds = ms / 1000;
  const light = tiltFrom(
    0.5 + Math.sin(seconds * 0.45) * 0.35,
    0.35 + Math.cos(seconds * 0.33) * 0.25,
  );
  return { ...light, rx: light.rx * 0.6, ry: light.ry * 0.6 };
}

/** The pointer is taken to have left after this long still. */
const IDLE_MS = 2500;

function write(target: HTMLElement, light: Light) {
  target.style.setProperty('--rx', `${light.rx.toFixed(2)}deg`);
  target.style.setProperty('--ry', `${light.ry.toFixed(2)}deg`);
  target.style.setProperty('--lx', light.lx.toFixed(3));
  target.style.setProperty('--ly', light.ly.toFixed(3));
}

/**
 * The suite lit by the visitor (design PD-218): over the picture the pointer leans it and moves
 * the light; without one the light drifts. Eased in one animation frame loop that runs only while
 * `isActive` (the motion may run and the opening is over), writing CSS variables, never React state.
 */
export function useLitSuite(stage: RefObject<HTMLElement | null>, isActive: boolean): void {
  useEffect(() => {
    const target = stage.current;
    if (!target || !isActive) return undefined;
    const current: Light = { rx: 0, ry: 0, lx: 0.3, ly: 0.2 };
    let aim = current;
    let pointedAt = Number.NEGATIVE_INFINITY;
    let last = performance.now();
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      const box = target.getBoundingClientRect();
      aim = tiltFrom(
        (event.clientX - box.left) / box.width,
        (event.clientY - box.top) / box.height,
      );
      pointedAt = performance.now();
    };
    const onLeave = () => {
      pointedAt = Number.NEGATIVE_INFINITY;
    };
    const step = (now: number) => {
      if (now - pointedAt > IDLE_MS) aim = driftAt(now);
      const ease = 1 - Math.pow(0.001, Math.min(64, now - last) / 1000);
      last = now;
      current.rx += (aim.rx - current.rx) * ease;
      current.ry += (aim.ry - current.ry) * ease;
      current.lx += (aim.lx - current.lx) * ease;
      current.ly += (aim.ly - current.ly) * ease;
      write(target, current);
      frame = requestAnimationFrame(step);
    };
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerleave', onLeave);
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerleave', onLeave);
    };
  }, [stage, isActive]);
}

/** The Unsealing's last moves: the deck's cards rising out of the envelope, the tools unfolding. */
const OPENING = new Set(['card-rise', 'unfold']);

/**
 * Whether the Unsealing is over: when the deck's cards have risen (`card-rise`) and the tools have
 * unfolded (`unfold`), never waiting on the foil's endless sheen; a move cut short (a tool hidden
 * as the window crosses a breakpoint) counts as ended, but never ends the others' wait. At once
 * where nothing plays (reduced motion, a browser without the Web Animations API).
 */
export function useOpened(picture: RefObject<HTMLElement | null>): boolean {
  const [isOpen, setOpen] = useState(false);
  useEffect(() => {
    const element = picture.current;
    if (!element) return undefined;
    const moves =
      typeof element.getAnimations === 'function'
        ? element
            .getAnimations({ subtree: true })
            .filter(
              (animation) =>
                animation instanceof CSSAnimation && OPENING.has(animation.animationName),
            )
        : [];
    let isCurrent = true;
    const open = () => {
      if (isCurrent) setOpen(true);
    };
    void Promise.allSettled(moves.map((animation) => animation.finished)).then(open);
    return () => {
      isCurrent = false;
    };
  }, [picture]);
  return isOpen;
}
