import { useCallback, useEffect, useState, type AnimationEvent } from 'react';

import type { Language } from '@/lib/i18n';
import { cx } from '@/ui';

import { HOUSEHOLDS } from '../story';
import { Envelope } from './envelope';
import { SampleInvitation } from './sample-card';

/**
 * How long each invitation stays in front before it is drawn aside; with the 0.6 s that takes
 * (`deal-lift`), the deck riffles every 4.6 s.
 */
export const RIFFLE_MS = 4000;

/** The stack after one riffle: the front invitation goes to the back. */
export function riffleOrder(order: readonly number[]): number[] {
  const [front, ...rest] = order;
  return front === undefined ? [...order] : [...rest, front];
}

/** The invitation on its way to the back: drawn aside from the front, then settling behind. */
interface Dealing {
  card: number;
  move: 'lift' | 'settle';
}

interface Riffle {
  /** Each household's invitation by its place in the stack, front first. */
  order: number[];
  /** How many times the stack has riffled. */
  step: number;
  dealing: Dealing | null;
}

/** The lift's end: clear of the others, the drawn invitation goes to the back, the next forward. */
function swap(riffle: Riffle): Riffle {
  if (riffle.dealing?.move !== 'lift') return riffle;
  return {
    order: riffleOrder(riffle.order),
    step: riffle.step + 1,
    dealing: { card: riffle.dealing.card, move: 'settle' },
  };
}

/**
 * The deck's riffle, in two moves. Every few seconds while the motion may run, the deck parts and
 * the front invitation is drawn aside (`deal-lift`); when that animation ends, clear of the others,
 * the stack turns over by one, so the next invitation and the tools' numbers arrive together, and
 * the others close over the first as it settles behind (`deal-settle`). The swap follows the
 * animation, not a timer of its own, so the stack turns over exactly when no card covers the drawn
 * one. One timer per step, counted from the swap, which a pause, reduced motion, a hidden tab or
 * the hero off the screen clears; a move under way finishes.
 */
export function useRiffle(
  isActive: boolean,
): Riffle & { onLifted: () => void; onSettled: () => void } {
  const [riffle, setRiffle] = useState<Riffle>({
    order: HOUSEHOLDS.map((_, index) => index),
    step: 0,
    dealing: null,
  });
  useEffect(() => {
    if (!isActive) return undefined;
    const timer = setTimeout(() => {
      setRiffle((current) => ({
        ...current,
        dealing: { card: current.order[0] ?? 0, move: 'lift' },
      }));
    }, RIFFLE_MS);
    return () => clearTimeout(timer);
  }, [isActive, riffle.step]);
  const onLifted = useCallback(() => setRiffle(swap), []);
  const onSettled = useCallback(
    () =>
      setRiffle((current) =>
        current.dealing?.move === 'settle' ? { ...current, dealing: null } : current,
      ),
    [],
  );
  return { ...riffle, onLifted, onSettled };
}

/** Each move of the riffle as `landing.css` draws it. */
const MOVE_CLASS = { lift: 'is-lifting', settle: 'is-settling' } as const;

interface DeckProps {
  language: Language;
  order: number[];
  dealing: Dealing | null;
  onLifted: () => void;
  onSettled: () => void;
}

/**
 * One invitation for each household, stacked and set back by place (`deck-card`, `data-i`), with
 * the envelope they open from. Each card keeps its household; only its place moves. While the
 * front one is drawn aside the deck is parted, the others shifted the other way (`is-parting`).
 */
export function Deck({ language, order, dealing, onLifted, onSettled }: DeckProps) {
  const onAnimationEnd = (event: AnimationEvent) => {
    if (event.animationName === 'deal-lift') onLifted();
    if (event.animationName === 'deal-settle') onSettled();
  };
  return (
    <div
      className={cx(
        'hero-deck relative -mt-[50%] mr-auto w-[68%] sm:w-[62%]',
        dealing?.move === 'lift' && 'is-parting',
      )}
    >
      <Envelope />
      {HOUSEHOLDS.map((household, index) => (
        <div
          key={household.key}
          data-i={order.indexOf(index)}
          className={cx('deck-card', dealing?.card === index && MOVE_CLASS[dealing.move])}
          onAnimationEnd={onAnimationEnd}
        >
          <SampleInvitation language={language} household={household} isFoil />
        </div>
      ))}
    </div>
  );
}
