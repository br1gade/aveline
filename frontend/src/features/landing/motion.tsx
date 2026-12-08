import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';
import { useTranslation } from 'react-i18next';

import { Button, cx, Icon, useIsHydrated } from '@/ui';

/**
 * The front page's ambient motion (design PD-218, ⚠ DESIGN_SYSTEM §8): the hero's riffle, its tilt
 * and drift and the foil's sheen, and the occasions' marquee. One pause for all of it, as WCAG 2.2.2
 * asks of anything that moves for more than five seconds, whichever of its buttons is pressed; held
 * for the visit, in memory.
 */
interface MotionState {
  isPaused: boolean;
  setPaused: (isPaused: boolean) => void;
}

const MotionContext = createContext<MotionState>({ isPaused: false, setPaused: () => undefined });

export function MotionProvider({ children }: { children: ReactNode }) {
  const [isPaused, setPaused] = useState(false);
  const state = useMemo(() => ({ isPaused, setPaused }), [isPaused]);
  return <MotionContext.Provider value={state}>{children}</MotionContext.Provider>;
}

const REDUCE = '(prefers-reduced-motion: reduce)';
const hasMatchMedia = () => typeof matchMedia === 'function';

function subscribeToReduce(onChange: () => void): () => void {
  if (!hasMatchMedia()) return () => undefined;
  const query = matchMedia(REDUCE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function subscribeToVisibility(onChange: () => void): () => void {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

/** The server and a browser that can't tell are both taken to want no motion. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReduce,
    () => !hasMatchMedia() || matchMedia(REDUCE).matches,
    () => true,
  );
}

function usePageVisible(): boolean {
  return useSyncExternalStore(
    subscribeToVisibility,
    () => document.visibilityState === 'visible',
    () => false,
  );
}

function useOnScreen(region: RefObject<HTMLElement | null>): boolean {
  const [isOnScreen, setOnScreen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const element = region.current;
    if (!element || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) =>
      setOnScreen(entry?.isIntersecting ?? false),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [region]);
  return isOnScreen;
}

/**
 * Whether a region's motion may run: not paused by the visitor, not refused by their system, in a
 * visible tab and on the screen, so a phone spends nothing on what nobody sees. Never on the
 * server or before hydration, so the first paint is still.
 */
export function useAmbientMotion(region: RefObject<HTMLElement | null>): boolean {
  const { isPaused } = useContext(MotionContext);
  const isReduced = usePrefersReducedMotion();
  const isVisible = usePageVisible();
  const isOnScreen = useOnScreen(region);
  return !isPaused && !isReduced && isVisible && isOnScreen;
}

/** Holds a region's ongoing CSS motion (the marquee, the foil's sheen) while it may not run. */
export function motionClass(isRunning: boolean): string | false {
  return !isRunning && 'motion-paused';
}

/**
 * Pauses and plays all of the page's motion, beside what moves. Hidden when the system asks for
 * reduced motion, as then nothing moves; usable once the page has hydrated.
 */
export function MotionToggle({ className }: { className?: string }) {
  const { t } = useTranslation('landing');
  const { isPaused, setPaused } = useContext(MotionContext);
  const isHydrated = useIsHydrated();
  return (
    <Button
      variant="quiet"
      disabled={!isHydrated}
      onClick={() => setPaused(!isPaused)}
      className={cx('motion-reduce:hidden', className)}
    >
      <Icon name={isPaused ? 'play' : 'pause'} size={16} />
      {isPaused ? t('motion.play') : t('motion.pause')}
    </Button>
  );
}
