import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';

import { isOfferedLanguage } from '@/lib/i18n';
import { cx } from '@/ui';

import {
  CARD,
  chairsAt,
  COUPLE_SEATS,
  everyTableSetAt,
  figuresAt,
  HALL_GUESTS,
  HALL_HOUSEHOLDS,
  HALL_TABLES,
  HALL_VIEW,
  HALL_WALLS,
  hallCountAt,
  HEAD,
  householdArcAt,
  openingAt,
  queueSpotAt,
  ripplesAt,
  roomAt,
  TABLE,
  tableAt,
  trailAt,
  walkAt,
  type Halo,
  type HallHousehold,
  type HallPoint,
  type HallTable,
} from '../scroll-story';

/** The glow under a finished table and the cards' shadow; one hall is drawn at a time. */
const GLOW = 'hall-glow';
const SHADOW = 'hall-shadow';
const LOZENGE = 'M0 -19 L19 0 L0 19 L-19 0 Z';

type NameOf = (key: HallHousehold['key']) => string;

const tenth = (value: number) => Math.round(value * 10) / 10;

/** A line drawn along its length, `share` of it so far. */
function drawn(share: number) {
  return { pathLength: 1, strokeDasharray: '1 1', strokeDashoffset: 1 - share };
}

/** A circle as a path from its top, clockwise, so it draws from there. */
function roundPath(radius: number): string {
  return `M0 ${-radius} A${radius} ${radius} 0 1 1 0 ${radius} A${radius} ${radius} 0 1 1 0 ${-radius}`;
}

function arcPath(centre: HallPoint, from: number, to: number): string {
  const at = (angle: number) =>
    `${tenth(centre.x + TABLE.arc * Math.cos(angle))} ${tenth(centre.y + TABLE.arc * Math.sin(angle))}`;
  const isLarge = to - from > Math.PI ? 1 : 0;
  return `M${at(from)} A${TABLE.arc} ${TABLE.arc} 0 ${isLarge} 1 ${at(to)}`;
}

function HallDefs() {
  return (
    <defs>
      <radialGradient id={GLOW}>
        <stop offset="0" stopOpacity="0.42" className="hall-glow-stop" />
        <stop offset="0.55" stopOpacity="0.12" className="hall-glow-stop" />
        <stop offset="1" stopOpacity="0" className="hall-glow-stop" />
      </radialGradient>
      <filter id={SHADOW} x="-30%" y="-60%" width="160%" height="240%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" floodOpacity="0.45" className="hall-shadow" />
      </filter>
    </defs>
  );
}

interface ChairProps {
  at: HallPoint;
  size: number;
  isTaken: boolean;
  halo: Halo | null;
}

/** A chair, gold once its guest sits, with the soft ring of their sitting down. */
function Chair({ at, size, isTaken, halo }: ChairProps) {
  return (
    <>
      <circle
        cx={tenth(at.x)}
        cy={tenth(at.y)}
        r={tenth(size)}
        className={cx('hall-chair', isTaken && 'is-taken')}
      />
      {halo && (
        <circle
          cx={tenth(at.x)}
          cy={tenth(at.y)}
          r={tenth(halo.radius)}
          className="hall-halo"
          strokeOpacity={halo.opacity}
        />
      )}
    </>
  );
}

/** The room drawing itself: walls, the head table, the couple's two seats lit first, their names. */
function HallRoom({ local, couple }: { local: number; couple: string }) {
  const room = roomAt(local);
  const head = `M${HEAD.x - HEAD.width / 2} ${HEAD.y - HEAD.height / 2} h${HEAD.width} v${HEAD.height} h${-HEAD.width} Z`;
  return (
    <>
      <path d={HALL_WALLS} className="hall-wall" {...drawn(room.walls)} />
      <path d={head} className="hall-line" {...drawn(room.head)} />
      {COUPLE_SEATS.map((seat) => (
        <Chair
          key={seat.x}
          at={seat}
          size={TABLE.chair * room.head}
          isTaken={room.isCoupleSeated}
          halo={room.halo}
        />
      ))}
      <text x={HEAD.x} y={HEAD.y + 34} className="hall-couple" opacity={room.names}>
        {couple}
      </text>
    </>
  );
}

/** A number set in gold as its table fills, from the muted ink it is printed in. */
function numberStyle(gold: number): CSSProperties {
  return {
    fill: `color-mix(in srgb, var(--ornament) ${Math.round(gold * 100)}%, var(--text-muted))`,
    fontWeight: gold >= 1 ? 500 : 400,
  };
}

/** A round table, its chairs and number; when full, its traced ring, lozenge and glow. */
function HallTableDrawing({
  local,
  table,
  index,
}: {
  local: number;
  table: HallTable;
  index: number;
}) {
  const frame = tableAt(local, index);
  return (
    <g transform={`translate(${table.x} ${table.y})`}>
      {frame.glow > 0 && <circle r="86" fill={`url(#${GLOW})`} opacity={0.85 * frame.glow} />}
      <path d={roundPath(TABLE.radius)} className="hall-line" {...drawn(frame.ring)} />
      {frame.trace > 0 && (
        <path
          d={roundPath(TABLE.radius)}
          className="hall-ring-lit"
          opacity={frame.traced}
          {...drawn(frame.trace)}
        />
      )}
      {chairsAt(local, index).map((chair) => (
        <Chair
          key={chair.chair}
          at={chair}
          size={chair.size}
          isTaken={chair.isTaken}
          halo={chair.halo}
        />
      ))}
      {frame.bloom > 0 && (
        <path d={LOZENGE} className="hall-lozenge" transform={`scale(${frame.bloom})`} />
      )}
      <text className="hall-number" opacity={frame.number} style={numberStyle(frame.gold)}>
        {table.number}
      </text>
    </g>
  );
}

/** Each household's chairs joined by a fine arc once all of it has sat. */
function HouseholdArcs({ local }: { local: number }) {
  return HALL_HOUSEHOLDS.map((household, index) => {
    const arc = householdArcAt(local, index);
    if (!arc) return null;
    return (
      <path
        key={household.key}
        d={arcPath(arc.centre, arc.from, arc.to)}
        className="hall-arc"
        {...drawn(arc.drawn)}
      />
    );
  });
}

interface EscortCardProps {
  at: HallPoint;
  name: string;
  seats: number;
  opacity: number;
  part?: number;
}

/**
 * An ivory escort card: the household's name and how many it seats, or on a phone the count alone.
 * Closed it is one card; opening, its halves part.
 */
function EscortCard({ at, name, seats, opacity, part = 0 }: EscortCardProps) {
  const half = CARD.height / 2;
  const left = -CARD.width / 2;
  return (
    <g
      data-theme="ivory"
      className="hall-card"
      filter={`url(#${SHADOW})`}
      opacity={opacity}
      transform={`translate(${tenth(at.x)} ${tenth(at.y)})`}
    >
      {part > 0 ? (
        <>
          <rect x={left} y={-half - part} width={CARD.width} height={half} />
          <rect x={left} y={part} width={CARD.width} height={half} />
        </>
      ) : (
        <rect x={left} y={-half} width={CARD.width} height={CARD.height} />
      )}
      <text className="hall-card-full" y={-part}>
        <tspan className="hall-card-name">{name}</tspan>
        <tspan className="hall-card-seats">{` · ${seats}`}</tspan>
      </text>
      <text className="hall-card-short" y={-part}>
        {seats}
      </text>
    </g>
  );
}

/** The cards waiting at the door, the later ones beneath. */
function WaitingRow({ local, nameOf }: { local: number; nameOf: NameOf }) {
  return HALL_HOUSEHOLDS.map((household, index) => ({ household, spot: queueSpotAt(local, index) }))
    .reverse()
    .map(({ household, spot }) =>
      spot ? (
        <EscortCard
          key={household.key}
          at={spot}
          name={nameOf(household.key)}
          seats={household.seats}
          opacity={spot.opacity}
        />
      ) : null,
    );
}

/** The trails the walking cards leave, fading. */
function Trails({ local }: { local: number }) {
  return HALL_HOUSEHOLDS.flatMap((household, index) =>
    trailAt(local, index).map((part, at) => (
      <line
        key={`${household.key}-${at}`}
        x1={tenth(part.from.x)}
        y1={tenth(part.from.y)}
        x2={tenth(part.to.x)}
        y2={tenth(part.to.y)}
        className="hall-trail"
        strokeOpacity={part.opacity}
      />
    )),
  );
}

/** The cards opening below their tables, the guests stepping out, and the card on its way. */
function Arrivals({ local, nameOf }: { local: number; nameOf: NameOf }) {
  const opening = HALL_HOUSEHOLDS.map((household, index) => {
    const card = openingAt(local, index);
    if (!card) return null;
    return (
      <EscortCard
        key={`open-${household.key}`}
        at={card.at}
        part={card.part}
        opacity={card.opacity}
        name={nameOf(household.key)}
        seats={household.seats}
      />
    );
  });
  const guests = HALL_HOUSEHOLDS.flatMap((household, index) =>
    figuresAt(local, index).map((at, guest) => (
      <circle
        key={`${household.key}-${guest}`}
        cx={tenth(at.x)}
        cy={tenth(at.y)}
        r="5.5"
        className="hall-dot"
      />
    )),
  );
  const walking = HALL_HOUSEHOLDS.map((household, index) => {
    const at = walkAt(local, index);
    if (!at) return null;
    return (
      <EscortCard
        key={`walk-${household.key}`}
        at={at}
        name={nameOf(household.key)}
        seats={household.seats}
        opacity={1}
      />
    );
  });
  return [...opening, ...guests, ...walking];
}

/** The finale's rings of light from the head table. */
function Ripples({ local }: { local: number }) {
  return ripplesAt(local).map((ripple) => (
    <circle
      key={ripple.from}
      cx={HEAD.x}
      cy={HEAD.y}
      r={tenth(ripple.radius)}
      className="hall-ripple"
      strokeOpacity={ripple.opacity}
    />
  ));
}

/** "N / 48" in serif, the last figure rising into place as each guest sits, as the hero's tools count. */
function HallCount({ local }: { local: number }) {
  const { t } = useTranslation('landing');
  const { count, rise, shown } = hallCountAt(local);
  return (
    <p className="hall-count" style={{ opacity: shown }}>
      <span className="hall-figure">
        <span
          className="hall-rise"
          style={{ translate: `0 ${(1 - rise) * 0.5}em`, opacity: 0.25 + 0.75 * rise }}
        >
          {count}
        </span>
        <span className="hall-of">{` / ${HALL_GUESTS}`}</span>
      </span>
      <span className="hall-caption">{t('story.seated')}</span>
    </p>
  );
}

/**
 * Tables: the hall from above, as a printed seating chart. The room draws itself; escort cards leave
 * a row at the door one at a time and walk the aisles; each opens below its table and its guests
 * step out and sit; a full table is traced in gold, its lozenge blooming; and at the end light
 * spreads from the head table. Every frame is a function of the act's progress, so it plays and
 * rewinds with the scroll. The names are the sample's, in its own language, as the hero's are.
 */
export function TablesScene({ local }: { local: number }) {
  const { t, i18n } = useTranslation('landing');
  const own = isOfferedLanguage(i18n.language) ? i18n.language : 'en';
  const nameOf: NameOf = (key) => t(`samples.${own}.families.${key}`);
  const set = everyTableSetAt(local);
  return (
    <>
      <svg viewBox={`0 0 ${HALL_VIEW.width} ${HALL_VIEW.height}`} lang={own} className="scene-hall">
        <HallDefs />
        <HallRoom local={local} couple={t(`samples.${own}.names`)} />
        {HALL_TABLES.map((table, index) => (
          <HallTableDrawing key={table.number} local={local} table={table} index={index} />
        ))}
        <HouseholdArcs local={local} />
        <Trails local={local} />
        <WaitingRow local={local} nameOf={nameOf} />
        <Arrivals local={local} nameOf={nameOf} />
        <Ripples local={local} />
      </svg>
      <p className="hall-label">
        <span style={{ opacity: 1 - set }}>{t('story.hall')}</span>
        <span style={{ opacity: set }}>{t('story.everyTableSet')}</span>
      </p>
      <HallCount local={local} />
    </>
  );
}
