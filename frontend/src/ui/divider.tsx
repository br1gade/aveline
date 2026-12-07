import { cx } from './cx';

interface DividerProps {
  isLong?: boolean;
  /**
   * Its hairlines draw outward from the lozenge when its section rises into view (`rule-draw`,
   * the front page's motion, design PD-218); still otherwise, and under reduced motion.
   */
  isDrawnIn?: boolean;
  className?: string;
}

/** A hairline, a lozenge, a hairline, in `ornament`. Decoration: at most twice a page. */
export function Divider({ isLong = false, isDrawnIn = false, className }: DividerProps) {
  const rule = cx('h-px bg-ornament', isLong ? 'w-24' : 'w-12', isDrawnIn && 'rule-draw');
  return (
    <div aria-hidden="true" className={cx('flex items-center justify-center gap-3', className)}>
      <span className={cx(rule, isDrawnIn && 'origin-right')} />
      <Lozenge />
      <span className={cx(rule, isDrawnIn && 'origin-left')} />
    </div>
  );
}

export function Lozenge({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx('bg-ornament size-1.5 flex-none rotate-45', className)}
    />
  );
}
