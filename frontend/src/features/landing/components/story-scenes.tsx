import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Eyebrow } from '@/ui';

import {
  between,
  countAt,
  glideAt,
  guestsSeatedAt,
  HALL_ENTRANCE,
  HALL_GUESTS,
  HALL_TABLES,
  seatedAt,
} from '../scroll-story';
import { SAMPLE_START } from '../story';
import { DoorRing } from './story-visuals';

/** The hero's sample as it opens: 86 coming of 98 invited. */
const COMING = SAMPLE_START.coming;
const INVITED = SAMPLE_START.coming + SAMPLE_START.waiting;

/** The sheet's lines: what the replies add up to for the kitchen, the bar and the musicians. */
const SHEET = [
  { key: 'vegetarian', count: 9, from: 0.05 },
  { key: 'noAlcohol', count: 14, from: 0.2 },
  { key: 'songs', count: 23, from: 0.35 },
] as const;

/** Twelve replies gathering from all around, each its own distance out. */
const SPARKS = Array.from({ length: 12 }, (_, index) => ({
  angle: (index / 12) * Math.PI * 2,
  distance: 40 + (index % 3) * 6,
}));

/** A card in a scene: porcelain, square, a hairline, as the hero's tools are. */
interface SceneCardProps {
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}

function SceneCard({ className, style, children }: SceneCardProps) {
  return (
    <div data-theme="ivory" className={`scene-card ${className}`} style={style}>
      {children}
    </div>
  );
}

/** Replies: gold sparks gather into the replies card while its count climbs to 86. */
export function RepliesScene({ local }: { local: number }) {
  const { t } = useTranslation('landing');
  const coming = countAt(local, COMING);
  return (
    <>
      {SPARKS.map(({ angle, distance }, index) => {
        const p = between(local, index * 0.04, 0.45 + index * 0.04);
        const style: CSSProperties = {
          left: `${50 + Math.cos(angle) * distance * (1 - p)}%`,
          top: `${50 + Math.sin(angle) * distance * (1 - p)}%`,
          scale: p >= 1 ? '0' : '1',
        };
        return <span key={angle} className="scene-spark" style={style} />;
      })}
      <SceneCard className="scene-card-centre">
        <Eyebrow>{t('tools.replies.label')}</Eyebrow>
        <p className="scene-value">{t('tools.replies.coming', { count: coming })}</p>
        <p className="scene-detail">{t('tools.replies.waiting', { count: INVITED - coming })}</p>
      </SceneCard>
    </>
  );
}

/** Tables: the hall from above; households come in and sit, and their chairs fill in gold. */
export function TablesScene({ local }: { local: number }) {
  const { t } = useTranslation('landing');
  const seated = seatedAt(local);
  return (
    <>
      <svg viewBox="0 0 700 600" className="scene-hall">
        <rect x="235" y="72" width="230" height="20" className="hall-line" />
        <path d={`M310 ${HALL_ENTRANCE.y * 600 + 14} h80`} className="hall-line" />
        {HALL_TABLES.map((table, index) => (
          <g
            key={`${table.x}-${table.y}`}
            transform={`translate(${table.x * 700} ${table.y * 600})`}
          >
            <circle r="38" className="hall-line" />
            {Array.from({ length: 8 }, (_, chair) => {
              const angle = (chair / 8) * Math.PI * 2 - Math.PI / 2;
              const isTaken = chair < (seated[index] ?? 0);
              return (
                <circle
                  key={chair}
                  cx={56 * Math.cos(angle)}
                  cy={56 * Math.sin(angle)}
                  r="8"
                  className={isTaken ? 'hall-chair is-taken' : 'hall-chair'}
                />
              );
            })}
          </g>
        ))}
        {HALL_GUESTS.map((guest, index) => {
          const glide = glideAt(local, index);
          if (glide.p <= 0 || glide.p >= 1) return null;
          return (
            <g
              key={index}
              className="hall-token"
              transform={`translate(${glide.x * 700} ${glide.y * 600})`}
            >
              <circle r="16" />
              <text dy="5">{guest.seats}</text>
            </g>
          );
        })}
      </svg>
      <p className="scene-label">{t('story.hall')}</p>
      <p className="scene-count">{t('story.seated', { count: guestsSeatedAt(local) })}</p>
    </>
  );
}

/** Kitchen and vendors: the catering sheet fills line by line, and a vendor's brief arrives. */
export function KitchenScene({ local }: { local: number }) {
  const { t } = useTranslation('landing');
  const brief = between(local, 0.5, 0.85);
  return (
    <>
      <SceneCard className="scene-card-sheet">
        <Eyebrow>{t('story.sheet.label')}</Eyebrow>
        {SHEET.map(({ key, count, from }) => {
          const p = between(local, from, from + 0.3);
          return (
            <p
              key={key}
              className="scene-line"
              style={{ translate: `${(1 - p) * -12}% 0`, opacity: p }}
            >
              {t(`story.sheet.${key}`, { count: Math.round(count * p) })}
            </p>
          );
        })}
      </SceneCard>
      <SceneCard
        className="scene-card-brief"
        style={{ translate: `${(1 - brief) * 60}% 0`, rotate: `${(1 - brief) * 8}deg` }}
      >
        <Eyebrow>{t('story.vendor.label')}</Eyebrow>
        <p className="scene-value">{t('story.vendor.who')}</p>
        <p className="scene-detail">{t('story.vendor.guests', { count: COMING })}</p>
      </SceneCard>
    </>
  );
}

/**
 * The day: the doors open on a warm glow, everyone arrives, and the guests' photographs rise from
 * below the frame to settle under the count, never across it.
 */
export function DayScene({ local }: { local: number }) {
  const { t } = useTranslation('landing');
  const open = between(local, 0, 0.4);
  const arrived = countAt(between(local, 0.2, 0.75), COMING);
  const photos = between(local, 0.7, 1);
  return (
    <>
      <span className="scene-glow" />
      <div className="scene-arrivals">
        <p className="scene-big">
          {arrived} / {COMING}
        </p>
        <p className="scene-label-centre">{t('tools.door.arrived')}</p>
        <DoorRing arrived={arrived} coming={COMING} />
      </div>
      {[-7, 3, 9].map((angle, index) => (
        <span
          key={angle}
          className="scene-photo"
          style={{
            left: `${18 + index * 24}%`,
            translate: `0 ${(1 - photos) * 40}cqw`,
            rotate: `${angle * photos}deg`,
          }}
        />
      ))}
      <p className="scene-label">{t('story.photos')}</p>
      <span className="scene-doorway">
        <span className="scene-door is-left" style={{ rotate: `y ${-100 * open}deg` }} />
        <span className="scene-door is-right" style={{ rotate: `y ${100 * open}deg` }} />
      </span>
    </>
  );
}
