import type { ReactNode } from 'react';

import { ESCORT_CARD, sealAt, type Halo as HaloShape, type ScenePoint } from '../scene-motion';

/*
 * The scroll story's drawing (design PD-218), shared by its four acts: gold lines that draw
 * themselves, ivory paper, the gold seal and the serif count that rises. Every value comes from
 * the act's progress, so nothing here moves by itself.
 */

export const tenth = (value: number) => Math.round(value * 10) / 10;

/** A line drawn along its length, `share` of it so far. */
export function drawn(share: number) {
  return { pathLength: 1, strokeDasharray: '1 1', strokeDashoffset: 1 - share };
}

/** A circle as a path from its top, clockwise, so it draws from there. */
export function roundPath(radius: number): string {
  return `M0 ${-radius} A${radius} ${radius} 0 1 1 0 ${radius} A${radius} ${radius} 0 1 1 0 ${-radius}`;
}

/** The site's lozenge, `size` from its centre to each point. */
export function lozengePath(size: number): string {
  return `M0 ${-size} L${size} 0 L0 ${size} L${-size} 0 Z`;
}

/** An act's glow and shadow, named for it: the four acts share one page. */
export function sceneIds(scene: string) {
  return { glow: `${scene}-glow`, shadow: `${scene}-shadow` };
}

/** An act's glow, its paper's shadow, and any other definitions it needs. */
export function SceneDefs({ scene, children }: { scene: string; children?: ReactNode }) {
  const ids = sceneIds(scene);
  return (
    <defs>
      <radialGradient id={ids.glow}>
        <stop offset="0" stopOpacity="0.42" className="scene-glow-stop" />
        <stop offset="0.55" stopOpacity="0.12" className="scene-glow-stop" />
        <stop offset="1" stopOpacity="0" className="scene-glow-stop" />
      </radialGradient>
      <filter id={ids.shadow} x="-30%" y="-60%" width="160%" height="240%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" floodOpacity="0.45" className="scene-shadow" />
      </filter>
      {children}
    </defs>
  );
}

/** The soft ring of something arriving, if it is arriving now. */
export function Halo({ at, halo }: { at: ScenePoint; halo: HaloShape | null }) {
  if (!halo) return null;
  return (
    <circle
      cx={tenth(at.x)}
      cy={tenth(at.y)}
      r={tenth(halo.radius)}
      className="scene-halo"
      strokeOpacity={halo.opacity}
    />
  );
}

interface PaperProps {
  at: ScenePoint;
  /** The act's shadow; none for paper inside a group that already casts one. */
  shadow?: string;
  className?: string;
  opacity?: number;
  rotate?: number;
  scale?: number;
  children: ReactNode;
}

/** Ivory paper on the burgundy stage, with its shadow, turned and sized as it moves. */
export function Paper(props: PaperProps) {
  const { at, shadow, className, opacity = 1, rotate = 0, scale = 1, children } = props;
  const turn = rotate ? ` rotate(${rotate.toFixed(2)})` : '';
  const size = scale === 1 ? '' : ` scale(${scale.toFixed(3)})`;
  return (
    <g
      data-theme="ivory"
      className={className}
      filter={shadow ? `url(#${shadow})` : undefined}
      opacity={opacity}
      transform={`translate(${tenth(at.x)} ${tenth(at.y)})${turn}${size}`}
    >
      {children}
    </g>
  );
}

interface EscortCardProps {
  at: ScenePoint;
  shadow: string;
  name: string;
  seats: number;
  opacity: number;
  part?: number;
  rotate?: number;
  scale?: number;
}

/**
 * An ivory escort card: the household's name and how many it seats, or on a phone the count alone.
 * Closed it is one card; opening, its halves part by `part`.
 */
export function EscortCard(props: EscortCardProps) {
  const { name, seats, part = 0, ...paper } = props;
  const { width, height } = ESCORT_CARD;
  const half = height / 2;
  return (
    <Paper {...paper} className="escort-card">
      {part > 0 ? (
        <>
          <rect
            x={-width / 2}
            y={-half - part}
            width={width}
            height={half}
            className="scene-paper"
          />
          <rect x={-width / 2} y={part} width={width} height={half} className="scene-paper" />
        </>
      ) : (
        <rect x={-width / 2} y={-half} width={width} height={height} className="scene-paper" />
      )}
      <text className="escort-card-full" y={-part}>
        <tspan className="escort-card-name">{name}</tspan>
        <tspan className="escort-card-seats">{` · ${seats}`}</tspan>
      </text>
      <text className="escort-card-short" y={-part}>
        {seats}
      </text>
    </Paper>
  );
}

interface SealProps {
  at: ScenePoint;
  local: number;
  from: number;
  radius: number;
}

/** The hero's round gold seal marked with a lozenge, pressed on at `from` with a bloom and a ring. */
export function Seal({ at, local, from, radius }: SealProps) {
  const { bloom, halo } = sealAt(local, from, radius);
  if (bloom <= 0) return null;
  return (
    <>
      <g transform={`translate(${tenth(at.x)} ${tenth(at.y)}) scale(${bloom.toFixed(3)})`}>
        <circle r={radius} className="scene-seal" />
        <path d={lozengePath(radius * 0.45)} className="scene-seal-mark" />
      </g>
      <Halo at={at} halo={halo} />
    </>
  );
}

/** A number rising into place, `rise` of the way, as the hero's tool cards count. */
export function RisingNumber({ value, rise }: { value: number; rise: number }) {
  return (
    <span
      className="scene-count-rise"
      style={{ translate: `0 ${(1 - rise) * 0.5}em`, opacity: 0.25 + 0.75 * rise }}
    >
      {value}
    </span>
  );
}

interface SceneCountProps {
  count: number;
  total: number;
  rise: number;
  shown: number;
  caption: string;
}

/** "N / total" in serif at the picture's top right, its number rising, a caption beneath. */
export function SceneCount({ count, total, rise, shown, caption }: SceneCountProps) {
  return (
    <p className="scene-count" style={{ opacity: shown }}>
      <span className="scene-count-figure">
        <RisingNumber value={count} rise={rise} />
        <span className="scene-count-of">{` / ${total}`}</span>
      </span>
      <span className="scene-count-caption">{caption}</span>
    </p>
  );
}

/** The picture's legend at its top left, one phrase giving way to the next in the same place. */
export function SceneLegend({ phrases }: { phrases: Array<{ text: string; shown: number }> }) {
  return (
    <p className="scene-legend">
      {phrases.map(({ text, shown }) => (
        <span key={text} style={{ opacity: shown }}>
          {text}
        </span>
      ))}
    </p>
  );
}
