import { useCallback, useEffect, useState, type AnimationEvent, type Ref } from 'react';

import type { Language } from '@/lib/i18n';
import { cx } from '@/ui';

import { HOUSEHOLDS } from '../story';
import { Envelope } from './envelope';
import { SampleInvitation } from './sample-card';

/** How long each invitation stays in front before the next household's comes forward. */
export const RIFFLE_MS = 4600;

/** The stack after one riffle: the front invitation goes to the back. */
export function riffleOrder(order: readonly number[]): number[] {
  const [front, ...rest] = order;
  return front === undefined ? [...order] : [...rest, front];
}

interface Riffle {
  /** Each household's invitation by its place in the stack, front first. */
  order: number[];
  /** How many times the stack has riffled. */
  step: number;
  /** The invitation on its way to the back, while it travels. */
  dealing: number | null;
}

/**
 * The deck's riffle: every few seconds while the motion may run, the front invitation is dealt to
 * the back. One timer per step, which a pause, reduced motion, a hidden tab or the hero off the
 * screen clears.
 */
export function useRiffle(isActive: boolean): Riffle & { onDealt: () => void } {
  const [riffle, setRiffle] = useState<Riffle>({
    order: HOUSEHOLDS.map((_, index) => index),
    step: 0,
    dealing: null,
  });
  useEffect(() => {
    if (!isActive) return undefined;
    const timer = setTimeout(() => {
      setRiffle((current) => ({
        order: riffleOrder(current.order),
        step: current.step + 1,
        dealing: current.order[0] ?? null,
      }));
    }, RIFFLE_MS);
    return () => clearTimeout(timer);
  }, [isActive, riffle.step]);
  const onDealt = useCallback(() => setRiffle((current) => ({ ...current, dealing: null })), []);
  return { ...riffle, onDealt };
}

interface DeckProps {
  language: Language;
  order: number[];
  dealing: number | null;
  onDealt: () => void;
  deckRef: Ref<HTMLDivElement>;
}

/**
 * One invitation for each household, stacked and set back by place (`deck-card`, `data-i`), with
 * the envelope they open from. Each card keeps its household; only its place moves.
 */
export function Deck({ language, order, dealing, onDealt, deckRef }: DeckProps) {
  const onAnimationEnd = (event: AnimationEvent) => {
    if (event.animationName === 'deal') onDealt();
  };
  return (
    <div ref={deckRef} className="hero-deck relative -mt-[50%] mr-auto w-[68%] sm:w-[62%]">
      <Envelope />
      {HOUSEHOLDS.map((household, index) => (
        <div
          key={household.key}
          data-i={order.indexOf(index)}
          className={cx('deck-card', dealing === index && 'is-dealing')}
          onAnimationEnd={onAnimationEnd}
        >
          <SampleInvitation language={language} household={household} isFoil />
        </div>
      ))}
    </div>
  );
}
