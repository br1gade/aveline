import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { isOfferedLanguage, type Language } from '@/lib/i18n';
import { capsSafe } from '@/lib/text';
import { cx, Eyebrow } from '@/ui';

import { motionClass, MotionToggle, useAmbientMotion } from '../motion';
import { LANDING_PHOTOS } from '../photos';
import { HOUSEHOLDS, storyAt, type Household, type StoryFrame } from '../story';
import { Deck, useRiffle } from './deck';
import { Photo } from './photo';
import { DoorRing, TableSeats } from './story-visuals';
import { useLitSuite, useOpened } from './use-lit-suite';

interface ToolCardProps {
  label: string;
  value: string;
  detail: string;
  /** A small drawing beside the detail: the door's ring, the table's seats. */
  visual?: ReactNode;
  /** Where it rests on the picture, and its turn as the suite unfolds (`tool-1` to `tool-3`). */
  className: string;
  /** Its value changed since the first paint, so it rises 4 px into place. */
  isTicking?: boolean;
  /** A phone has room beside the invitation for one tool only. */
  isHiddenOnPhone?: boolean;
}

/**
 * One of the hosts' tools, drawn small as it reads on the day: porcelain, square, a hairline,
 * resting at a slight angle above the deck, its shadow falling away from the light.
 */
function ToolCard(props: ToolCardProps) {
  const { label, value, detail, visual, className, isTicking = false } = props;
  return (
    <div
      className={cx(
        'hero-tool absolute w-[46%] max-w-[12rem] sm:w-[40%]',
        props.isHiddenOnPhone ? 'hidden sm:block' : 'block',
        className,
      )}
    >
      <div
        data-theme="ivory"
        className="lit-shadow bg-surface-raised text-text border-hairline flex flex-col gap-1 border p-4 text-left shadow-(--shadow-card) sm:p-5"
      >
        <Eyebrow>{label}</Eyebrow>
        <p className="type-heading-3 sm:type-heading-2 text-heading m-0">
          <span key={value} className={cx(isTicking && 'tick-rise')}>
            {value}
          </span>
        </p>
        {/* The drawing sits by the detail, which leaves it room on the narrowest card. */}
        <div className="flex items-center justify-between gap-3">
          <p className="type-small text-text-muted m-0 min-w-0">{detail}</p>
          {visual}
        </div>
      </div>
    </div>
  );
}

interface StoryCardsProps {
  frame: StoryFrame;
  /** The household whose invitation is in front of the deck. */
  household: Household;
  language: Language;
}

/**
 * The three tools at the picture's right, following the deck: the replies count on with each
 * invitation that goes to the back, the table is the front household's with its seats, and the
 * door counts one more in with its ring.
 */
function StoryCards({ frame, household, language }: StoryCardsProps) {
  const { t } = useTranslation('landing');
  const { coming, waiting, arrived, hasTicked } = frame;
  const own = isOfferedLanguage(language) ? language : 'en';
  return (
    <>
      <ToolCard
        label={t('tools.replies.label')}
        value={t('tools.replies.coming', { count: coming })}
        detail={t('tools.replies.waiting', { count: waiting })}
        isTicking={hasTicked}
        className="tool-1 top-[6%] right-0"
      />
      <ToolCard
        label={t('tools.seating.label', { number: household.table })}
        value={t(`samples.${own}.households.${household.key}.name`)}
        detail={t('tools.seating.seats', { count: household.seats })}
        visual={<TableSeats seats={household.seats} />}
        isTicking={hasTicked}
        className="tool-2 top-[42%] right-0"
        isHiddenOnPhone
      />
      <ToolCard
        label={t('tools.door.label')}
        value={`${arrived} / ${coming}`}
        detail={t('tools.door.arrived')}
        visual={<DoorRing arrived={arrived} coming={coming} />}
        isTicking={hasTicked}
        className="tool-3 right-0 bottom-[6%]"
        isHiddenOnPhone
      />
    </>
  );
}

/**
 * The invitation and what follows it (design PD-218). As the page opens, the Unsealing: the seal
 * parts, the flap lifts, the deck of invitations rises out of the envelope as one stack and the
 * three tools unfold (CSS, once). Then the suite settles into depth, the deck fanning out behind
 * its front invitation, and is paper at depth, lit by the visitor: the pointer leans it and moves
 * the light across its gold foil, or the light drifts (`useLitSuite`); and every few seconds the
 * deck parts, the front invitation drawn aside, the next household's comes forward with the tools
 * changing as it is uncovered, and the others close over the first as it slides in at the back
 * (`useRiffle`, one step of `storyAt` each). All of it holds when the motion may not run. One
 * picture to a screen reader, named as a sample, whose words therefore never announce a change.
 */
export function HeroPicture({ language }: { language: Language }) {
  const { t } = useTranslation('landing');
  const picture = useRef<HTMLDivElement>(null);
  const isRunning = useAmbientMotion(picture);
  const isOpen = useOpened(picture);
  const { order, step, dealing, onLifted, onSettled } = useRiffle(isRunning && isOpen);
  useLitSuite(picture, isRunning && isOpen);
  const front = HOUSEHOLDS[order[0] ?? 0] ?? HOUSEHOLDS[0];
  return (
    <div className="mx-auto flex w-full max-w-[28rem] flex-col items-center gap-1 lg:col-span-5 lg:col-start-8 lg:max-w-none">
      <figure className="hero-figure m-0 flex w-full flex-col items-center gap-5">
        <div
          ref={picture}
          role="img"
          aria-label={t('sample.label')}
          className={cx('hero-stage relative w-full', isOpen && 'is-open', motionClass(isRunning))}
        >
          <div className="hero-suite">
            <Photo
              photo={LANDING_PHOTOS.hero}
              isEager
              sizes="(min-width: 1024px) 400px, (min-width: 488px) 376px, 84vw"
              className="hero-photo ml-auto aspect-[4/5] w-[84%]"
            />
            <Deck
              language={language}
              order={order}
              dealing={dealing}
              onLifted={onLifted}
              onSettled={onSettled}
            />
            <StoryCards frame={storyAt(step)} household={front} language={language} />
          </div>
        </div>
        <figcaption className="type-eyebrow text-label uppercase">
          {capsSafe(t('sample.caption'))}
        </figcaption>
      </figure>
      <MotionToggle />
    </div>
  );
}
