import { cx } from '@/ui';

const RING_RADIUS = 15;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** How much of the door's ring is still to fill, as a stroke offset: none once everyone is in. */
export function ringOffset(arrived: number, coming: number): number {
  return RING_LENGTH * (1 - Math.min(arrived / coming, 1));
}

/**
 * The door's arrivals as a thin gold ring that fills as guests come in, easing to each new share
 * (the transition stops under reduced motion with the rest). Decoration, in the hero's picture and
 * the story's day.
 */
export function DoorRing({ arrived, coming }: { arrived: number; coming: number }) {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" className="size-9 flex-none -rotate-90">
      <circle
        cx="18"
        cy="18"
        r={RING_RADIUS}
        fill="none"
        strokeWidth="2"
        className="stroke-hairline"
      />
      <circle
        cx="18"
        cy="18"
        r={RING_RADIUS}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={RING_LENGTH}
        strokeDashoffset={ringOffset(arrived, coming)}
        className="stroke-ornament transition-[stroke-dashoffset] duration-700 ease-out"
      />
    </svg>
  );
}

/** Eight places round a table, as on a seating plan; one at the top, then clockwise. */
const SEATS = Array.from({ length: 8 }, (_, index) => {
  const angle = (index / 8) * 2 * Math.PI - Math.PI / 2;
  return { cx: 18 + 13 * Math.cos(angle), cy: 18 + 13 * Math.sin(angle) };
});

/** The seats fill one after another, as a household sits down. */
const SEAT_DELAYS = ['delay-0', 'delay-150', 'delay-300', 'delay-500'];

/**
 * A round table of eight with the household's seats in gold, filling in turn. Decoration inside the
 * hero's picture; the table card says the same in words.
 */
export function TableSeats({ seats }: { seats: number }) {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" className="size-9 flex-none">
      <circle cx="18" cy="18" r="7" fill="none" strokeWidth="1" className="stroke-hairline" />
      {SEATS.map((seat, index) => (
        <circle
          key={`${seat.cx}-${seat.cy}`}
          cx={seat.cx}
          cy={seat.cy}
          r="2.6"
          strokeWidth="1"
          className={cx(
            'stroke-ornament transition-[fill] duration-300',
            index < seats ? 'fill-ornament' : 'fill-transparent',
            SEAT_DELAYS[index],
          )}
        />
      ))}
    </svg>
  );
}
