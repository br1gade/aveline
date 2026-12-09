import { useTranslation } from 'react-i18next';

import { isOfferedLanguage } from '@/lib/i18n';

import {
  arrivedAt,
  closingAt,
  DOOR,
  DOOR_ARCH,
  doorsAt,
  DOORWAY,
  EVERYONE,
  fanlightAt,
  GARLAND,
  garlandAt,
  leafAt,
  PHONE,
  phoneAt,
  PHOTO,
  photoAt,
  photographsAt,
  PHOTOS,
} from '../act-day';
import type { ReplyingHousehold } from '../act-replies';
import type { ScenePoint } from '../scene-motion';
import {
  drawn,
  Halo,
  lozengePath,
  Paper,
  SceneCount,
  SceneDefs,
  sceneIds,
  SceneLegend,
  tenth,
} from './scene-drawing';

const IDS = sceneIds('day');
const OWN = { doorway: 'day-doorway', screen: 'day-screen', dusk: 'day-dusk' };

type NameOf = (key: ReplyingHousehold['key']) => string;

const polygon = (points: readonly ScenePoint[]) =>
  `M${points.map((point) => `${tenth(point.x)} ${tenth(point.y)}`).join(' L')} Z`;

/** A round as a path, so it can draw itself like the rest of a sketch. */
const ring = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

const GLASS = 'M-9 0 Q-9 20 0 20 Q9 20 9 0 Z M0 20 V40 M-8 40 H8';

/** The photographs' gold sketches, in a frame 102 wide: a first dance, a toast, the cake. */
const SKETCHES: Record<
  (typeof PHOTOS)[number]['sketch'],
  Array<{ d: string; transform?: string }>
> = {
  dance: [
    { d: ring(-12, 36, 6) },
    { d: 'M-12 43 L-14 66 L-28 100 L2 100 L-8 66' },
    { d: ring(13, 33, 6) },
    { d: 'M13 40 L13 100 M13 52 L-6 56 M8 100 L18 100' },
    { d: 'M-30 30 l3 3 l-3 3 l-3 -3 Z M30 70 l3 3 l-3 3 l-3 -3 Z' },
  ],
  toast: [
    { d: GLASS, transform: 'translate(-16 46) rotate(16)' },
    { d: GLASS, transform: 'translate(16 46) rotate(-16)' },
    { d: 'M0 26 V18 M-8 28 L-13 22 M8 28 L13 22' },
  ],
  cake: [
    { d: 'M-30 76 H30 V98 H-30 Z' },
    { d: 'M-21 56 H21 V76 H-21 Z' },
    { d: 'M-13 38 H13 V56 H-13 Z' },
    { d: 'M0 26 l5 5 l-5 5 l-5 -5 Z M-40 100 H40' },
  ],
};

/** The room beyond the doorway: dusk, two strings of lights, a glow that warms as guests come in. */
function Room({ local }: { local: number }) {
  const { inside } = doorsAt(local);
  const warmth = arrivedAt(local).count / EVERYONE;
  const lights = [
    { y: 292, sag: 22, r: 2.4 },
    { y: 330, sag: 16, r: 1.8 },
  ].flatMap(({ y, sag, r }) =>
    Array.from({ length: 13 }, (_, bulb) => {
      const t = bulb / 12;
      return { x: 228 + t * 244, y: y + sag * 4 * t * (1 - t), r };
    }),
  );
  return (
    <g clipPath={`url(#${OWN.doorway})`} opacity={inside}>
      <rect
        x={DOOR.left}
        y={DOOR.spring - DOOR.radius}
        width={DOOR.right - DOOR.left}
        height={DOOR.base - DOOR.spring + DOOR.radius}
        fill={`url(#${OWN.dusk})`}
      />
      <ellipse
        cx="350"
        cy="380"
        rx="200"
        ry="200"
        fill={`url(#${IDS.glow})`}
        opacity={0.35 + 0.65 * warmth}
      />
      {lights.map((bulb) => (
        <circle
          key={`${tenth(bulb.x)}-${tenth(bulb.y)}`}
          cx={tenth(bulb.x)}
          cy={tenth(bulb.y)}
          r={bulb.r}
          className="day-light"
          opacity={0.4 + 0.6 * warmth}
        />
      ))}
    </g>
  );
}

/** The two door leaves, drawn in gold, swinging open in depth. */
function Doors({ local }: { local: number }) {
  const { drawn: shown } = doorsAt(local);
  return [0, 1].map((side) => {
    const leaf = leafAt(local, side);
    return (
      <g key={side}>
        <path
          d={polygon(leaf.outline)}
          className="day-leaf"
          fillOpacity={shown}
          {...(shown < 1 ? drawn(shown) : {})}
        />
        {shown >= 1 && (
          <>
            {leaf.panels.map((panel) => (
              <path key={polygon(panel)} d={polygon(panel)} className="day-panel" />
            ))}
            <circle
              cx={tenth(leaf.handle.x)}
              cy={tenth(leaf.handle.y)}
              r="2.6"
              className="scene-seal"
            />
          </>
        )}
      </g>
    );
  });
}

/** The arch over the doors and its fanlight, whose bars light as the guests come in. */
function Arch({ local }: { local: number }) {
  const doors = doorsAt(local);
  const closing = closingAt(local);
  const fanlight = `M${DOOR.left} ${DOOR.spring} H${DOOR.right} M${DOOR.centre - 34} ${DOOR.spring} A34 34 0 0 1 ${DOOR.centre + 34} ${DOOR.spring}`;
  return (
    <>
      <path d={DOOR_ARCH} className="scene-line" {...drawn(doors.drawn)} />
      {closing.traced > 0 && (
        <path d={DOOR_ARCH} className="scene-traced" {...drawn(closing.traced)} />
      )}
      <path d={fanlight} className="scene-line" {...drawn(doors.fanlight)} />
      {fanlightAt(local).map((bar) => (
        <g key={`${tenth(bar.to.x)}-${tenth(bar.to.y)}`}>
          <path
            d={`M${tenth(bar.from.x)} ${tenth(bar.from.y)} L${tenth(bar.to.x)} ${tenth(bar.to.y)}`}
            className="day-bar"
            strokeOpacity={bar.isLit ? 1 : 0.28}
            {...drawn(bar.drawn)}
          />
          <Halo at={bar.to} halo={bar.halo} />
        </g>
      ))}
      {closing.keystone > 0 && (
        <path
          d={lozengePath(14)}
          className="scene-lozenge"
          transform={`translate(${DOOR.centre} ${DOOR.spring - DOOR.radius}) scale(${closing.keystone.toFixed(3)})`}
        />
      )}
    </>
  );
}

/** The phone at the door: its list of arrivals, the newest at the top with its gold tick. */
function Phone({ local, nameOf }: { local: number; nameOf: NameOf }) {
  const phone = phoneAt(local);
  if (phone.shown <= 0) return null;
  return (
    <>
      <Paper at={PHONE} shadow={IDS.shadow} opacity={phone.shown}>
        <rect x="-55" y="-84" width="110" height="168" rx="14" className="scene-paper" />
        <rect x="-49" y="-68" width="98" height="140" rx="3" className="day-screen" />
        <path d="M-41 -60 H41" className="day-rule" />
        <g clipPath={`url(#${OWN.screen})`}>
          {phone.rows.map((row) => (
            <g key={row.key} transform={`translate(0 ${tenth(row.y)})`} opacity={row.opacity}>
              <path
                d={lozengePath(3.6 * row.tick)}
                transform="translate(-41 0)"
                className="scene-seal"
              />
              <text x="-34" className="day-row-name">
                {nameOf(row.key)}
              </text>
              <text x="42" className="day-row-seats">
                {row.seats}
              </text>
            </g>
          ))}
        </g>
        <rect x="-12" y="-78" width="24" height="3" rx="1.5" className="scene-seal" opacity="0.5" />
      </Paper>
      <Halo at={{ x: PHONE.x - 41, y: PHONE.y - 48 }} halo={phone.halo} />
    </>
  );
}

/** The garland across the room and the three photographs pinned to it, their sketches drawn in. */
function Photographs({ local }: { local: number }) {
  return (
    <>
      <path d={GARLAND} className="scene-line" {...drawn(garlandAt(local))} />
      {PHOTOS.map((_, index) => {
        const photo = photoAt(local, index);
        if (!photo) return null;
        return (
          <g key={photo.sketch}>
            <Paper at={photo.at} shadow={IDS.shadow} rotate={photo.rotate}>
              <rect
                x={-PHOTO.width / 2}
                y="4"
                width={PHOTO.width}
                height={PHOTO.height - 4}
                className="scene-paper"
              />
              <rect x="-51" y="11" width="102" height="106" className="day-photo-ground" />
              <g className="day-sketch">
                {SKETCHES[photo.sketch].map((line) => (
                  <path
                    key={`${line.d}${line.transform ?? ''}`}
                    d={line.d}
                    transform={line.transform}
                    {...drawn(photo.drawn)}
                  />
                ))}
              </g>
              <path d="M-30 128 H30" className="day-rule" />
            </Paper>
            <rect
              x={photo.peg.x - 2}
              y={tenth(photo.peg.y - 5)}
              width="4"
              height="9"
              className="scene-seal"
              opacity={photo.pegShown}
            />
          </g>
        );
      })}
    </>
  );
}

/**
 * The day: double doors drawn in gold under the invitation's arch open in depth onto a room hung
 * with lights. The households who replied are checked in on the phone at the door, each sliding
 * into its list with a gold tick, and the door answers where it stands: a bar of the fanlight lights
 * and the room grows warmer, until everyone is in and the keystone blooms. Then the garland and
 * three photographs drawn in gold. Nothing walks or flies in: the check-in is the moment.
 */
export function DayScene({ local }: { local: number }) {
  const { t, i18n } = useTranslation('landing');
  const own = isOfferedLanguage(i18n.language) ? i18n.language : 'en';
  const nameOf: NameOf = (key) => t(`samples.${own}.families.${key}`);
  const arrived = arrivedAt(local);
  const photographs = photographsAt(local);
  return (
    <>
      <svg viewBox="0 0 700 600" lang={own} className="scene-picture">
        <SceneDefs scene="day">
          <linearGradient id={OWN.dusk} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="day-dusk-top" />
            <stop offset="1" className="day-dusk-bottom" />
          </linearGradient>
          <clipPath id={OWN.doorway}>
            <path d={DOORWAY} />
          </clipPath>
          <clipPath id={OWN.screen}>
            <rect x="-49" y="-58" width="98" height="130" rx="3" />
          </clipPath>
        </SceneDefs>
        <path
          d="M60 540 H640 M300 600 L320 540 M400 600 L380 540"
          className="day-floor"
          {...drawn(doorsAt(local).drawn)}
        />
        <Room local={local} />
        <Doors local={local} />
        <Arch local={local} />
        <Phone local={local} nameOf={nameOf} />
        <Photographs local={local} />
      </svg>
      <SceneLegend
        phrases={[
          { text: t('tools.door.label'), shown: 1 - photographs },
          { text: t('story.photos'), shown: photographs },
        ]}
      />
      <SceneCount
        count={arrived.count}
        total={EVERYONE}
        rise={arrived.rise}
        shown={arrived.shown}
        caption={t('tools.door.arrived')}
      />
    </>
  );
}
