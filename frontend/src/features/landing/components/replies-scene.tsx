import { useTranslation } from 'react-i18next';

import { isOfferedLanguage } from '@/lib/i18n';

import {
  ARCH_PATH,
  archAt,
  cardsAt,
  comingAt,
  COUNT_BOX,
  INVITED,
  KEYSTONE,
  leavesAt,
  outlinesAt,
  stemsAt,
  type BranchPoint,
  type ReplyingHousehold,
} from '../act-replies';
import {
  drawn,
  EscortCard,
  Halo,
  lozengePath,
  RisingNumber,
  SceneDefs,
  sceneIds,
  SceneLegend,
  tenth,
} from './scene-drawing';

const IDS = sceneIds('replies');

type NameOf = (key: ReplyingHousehold['key']) => string;

/** A laurel leaf `length` long, pointing along its stem's direction from its base. */
function leafPath(length: number): string {
  const a = tenth(length * 0.3);
  const b = tenth(length * 0.75);
  const c = tenth(length * 0.24);
  return `M0 0 C${a} ${-a} ${b} ${-c} ${length} 0 C${b} ${c} ${a} ${a} 0 0 Z`;
}

interface LeafPairProps {
  at: BranchPoint;
  length: number;
  scale: number;
  className: string;
}

/** Two leaves from one point of a branch, angled up either side of it. */
function LeafPair({ at, length, scale, className }: LeafPairProps) {
  return [-0.42, 0.42].map((turn) => (
    <path
      key={turn}
      d={leafPath(length)}
      className={className}
      transform={`translate(${tenth(at.x)} ${tenth(at.y)}) rotate(${(((at.angle + turn) * 180) / Math.PI).toFixed(1)}) scale(${scale.toFixed(3)})`}
    />
  ));
}

/** The arch drawing itself, and once the wreath closes, traced in gold with its keystone in bloom. */
function Arch({ local }: { local: number }) {
  const arch = archAt(local);
  return (
    <>
      {arch.glow > 0 && (
        <ellipse
          cx="350"
          cy="300"
          rx="190"
          ry="170"
          fill={`url(#${IDS.glow})`}
          opacity={0.9 * arch.glow}
        />
      )}
      <path d={ARCH_PATH} className="scene-line" {...drawn(arch.drawn)} />
      {arch.traced > 0 && <path d={ARCH_PATH} className="scene-traced" {...drawn(arch.traced)} />}
      <g transform={`translate(${KEYSTONE.x} ${KEYSTONE.y})`}>
        <path d={lozengePath(9)} className="replies-keystone" opacity={arch.keystoneOutline} />
        {arch.keystone > 0 && (
          <path
            d={lozengePath(14)}
            className="scene-lozenge"
            transform={`scale(${arch.keystone.toFixed(3)})`}
          />
        )}
      </g>
    </>
  );
}

/** The two stems, the outlined leaves still to answer, and the gold leaves of every reply in. */
function Wreath({ local }: { local: number }) {
  return (
    <>
      {stemsAt(local).map((stem) => (
        <g key={stem.path}>
          <path d={stem.path} className="scene-line" strokeOpacity="0.25" {...drawn(stem.track)} />
          {stem.reach > 0 && <path d={stem.path} className="replies-stem" {...drawn(stem.reach)} />}
        </g>
      ))}
      {outlinesAt(local).map((outline) => (
        <g key={`${outline.at.x}-${outline.at.y}`} opacity={outline.shown}>
          <LeafPair
            at={outline.at}
            length={outline.length}
            scale={1}
            className="replies-leaf-open"
          />
        </g>
      ))}
      {leavesAt(local).map((leaf) => (
        <g key={leaf.key}>
          <LeafPair at={leaf.at} length={leaf.length} scale={leaf.bloom} className="replies-leaf" />
          <Halo at={leaf.at} halo={leaf.halo} />
        </g>
      ))}
    </>
  );
}

/** The reply cards in the air, each flying in from its own side. */
function Cards({ local, nameOf }: { local: number; nameOf: NameOf }) {
  return cardsAt(local).map((card) => (
    <EscortCard
      key={card.key}
      shadow={IDS.shadow}
      at={card.at}
      name={nameOf(card.key)}
      seats={card.seats}
      opacity={card.opacity}
      rotate={card.rotate}
      scale={card.scale}
    />
  ));
}

/** "86 coming" in the dome, its number rising as each reply lands, and those still to answer. */
function ComingCount({ local }: { local: number }) {
  const { t } = useTranslation('landing');
  const { count, rise, shown } = comingAt(local);
  const words = t('tools.replies.coming', { count });
  const at = words.indexOf(String(count));
  return (
    <p className="replies-count" style={{ opacity: shown, top: `${(COUNT_BOX.top / 600) * 100}%` }}>
      <span className="replies-count-figure">
        {at < 0 ? (
          words
        ) : (
          <>
            {words.slice(0, at)}
            <RisingNumber value={count} rise={rise} />
            {words.slice(at + String(count).length)}
          </>
        )}
      </span>
      <span className="replies-count-detail">
        {t('tools.replies.waiting', { count: INVITED - count })}
      </span>
    </p>
  );
}

/**
 * Replies: the invitation's arch draws itself, and each household's reply flies in from its side
 * and becomes a pair of gold laurel leaves, the branches climbing to the keystone as the count of
 * those coming rises; those still to answer wait in outline. The volley closes a little after half
 * the act, then holds. The names are the sample's, in its own language, as the hero's are.
 */
export function RepliesScene({ local }: { local: number }) {
  const { t, i18n } = useTranslation('landing');
  const own = isOfferedLanguage(i18n.language) ? i18n.language : 'en';
  const nameOf: NameOf = (key) => t(`samples.${own}.families.${key}`);
  return (
    <>
      <svg viewBox="0 0 700 600" lang={own} className="scene-picture">
        <SceneDefs scene="replies" />
        <Arch local={local} />
        <Wreath local={local} />
        <Cards local={local} nameOf={nameOf} />
      </svg>
      <SceneLegend phrases={[{ text: t('story.invited', { count: INVITED }), shown: 1 }]} />
      <ComingCount local={local} />
    </>
  );
}
