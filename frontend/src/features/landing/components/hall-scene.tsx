import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';

import { isOfferedLanguage } from '@/lib/i18n';
import { cx } from '@/ui';

import {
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
  type HallHousehold,
  type HallTable,
} from '../act-hall';
import type { Halo as HaloShape, ScenePoint } from '../scene-motion';
import {
  drawn,
  EscortCard,
  Halo,
  lozengePath,
  roundPath,
  SceneCount,
  SceneDefs,
  sceneIds,
  SceneLegend,
  tenth,
} from './scene-drawing';

const IDS = sceneIds('hall');

type NameOf = (key: HallHousehold['key']) => string;

function arcPath(centre: ScenePoint, from: number, to: number): string {
  const at = (angle: number) =>
    `${tenth(centre.x + TABLE.arc * Math.cos(angle))} ${tenth(centre.y + TABLE.arc * Math.sin(angle))}`;
  const isLarge = to - from > Math.PI ? 1 : 0;
  return `M${at(from)} A${TABLE.arc} ${TABLE.arc} 0 ${isLarge} 1 ${at(to)}`;
}

interface ChairProps {
  at: ScenePoint;
  size: number;
  isTaken: boolean;
  halo: HaloShape | null;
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
      <Halo at={at} halo={halo} />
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
      <path d={head} className="scene-line" {...drawn(room.head)} />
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
      {frame.glow > 0 && <circle r="86" fill={`url(#${IDS.glow})`} opacity={0.85 * frame.glow} />}
      <path d={roundPath(TABLE.radius)} className="scene-line" {...drawn(frame.ring)} />
      {frame.trace > 0 && (
        <path
          d={roundPath(TABLE.radius)}
          className="scene-traced"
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
        <path d={lozengePath(19)} className="scene-lozenge" transform={`scale(${frame.bloom})`} />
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

/** The cards waiting at the door, the later ones beneath. */
function WaitingRow({ local, nameOf }: { local: number; nameOf: NameOf }) {
  return HALL_HOUSEHOLDS.map((household, index) => ({ household, spot: queueSpotAt(local, index) }))
    .reverse()
    .map(({ household, spot }) =>
      spot ? (
        <EscortCard
          shadow={IDS.shadow}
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
        shadow={IDS.shadow}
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
        shadow={IDS.shadow}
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
  const count = hallCountAt(local);
  return (
    <>
      <svg
        viewBox={`0 0 ${HALL_VIEW.width} ${HALL_VIEW.height}`}
        lang={own}
        className="scene-picture"
      >
        <SceneDefs scene="hall" />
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
      <SceneLegend
        phrases={[
          { text: t('story.hall'), shown: 1 - set },
          { text: t('story.everyTableSet'), shown: set },
        ]}
      />
      <SceneCount
        count={count.count}
        total={HALL_GUESTS}
        rise={count.rise}
        shown={count.shown}
        caption={t('story.seated')}
      />
    </>
  );
}
