import { memo, useEffect, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';

import { cx, Eyebrow } from '@/ui';

import { usePrefersReducedMotion } from '../motion';
import { CHAPTERS, currentAct, stepProgress, type Chapter } from '../scroll-story';
import { GOLD_RULE, PAGE_WIDTH } from './band';
import { TablesScene } from './hall-scene';
import { RepliesScene } from './replies-scene';
import { KitchenScene } from './kitchen-scene';
import { DayScene } from './day-scene';

/** Every act yet to begin: the pinned story's first frame, before it is measured. */
const UNBEGUN = CHAPTERS.map(() => 0);

/**
 * A thousand steps an act, about a pixel of scroll each: fine enough that a card walking the hall
 * moves smoothly (at two hundred it jumped some 38 of the hall's units a step).
 */
const quantize = (value: number) => Math.round(value * 1000) / 1000;

/** Each act's progress, from where the focus line (the sticky marker's top) crosses its step. */
function measure(focus: HTMLElement | null, steps: Array<HTMLElement | null>): number[] {
  if (!focus) return UNBEGUN;
  const line = focus.getBoundingClientRect().top;
  return steps.map((step) => {
    if (!step) return 0;
    const box = step.getBoundingClientRect();
    return quantize(stepProgress(box.top, box.height, line));
  });
}

/** Measured once an animation frame as the page scrolls or the window resizes. */
function useActProgress(
  focus: RefObject<HTMLElement | null>,
  steps: RefObject<Array<HTMLElement | null>>,
): number[] {
  const [progress, setProgress] = useState<number[]>(UNBEGUN);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const next = measure(focus.current, steps.current);
      setProgress((current) =>
        next.every((value, index) => value === current[index]) ? current : next,
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [focus, steps]);
  return progress;
}

/** An act's picture, drawn again only when its own progress changes, so only the playing act redraws. */
const Scene = memo(function Scene({ chapter, local }: { chapter: Chapter; local: number }) {
  switch (chapter.key) {
    case 'replies':
      return <RepliesScene local={local} />;
    case 'tables':
      return <TablesScene local={local} />;
    case 'kitchen':
      return <KitchenScene local={local} />;
    default:
      return <DayScene local={local} />;
  }
});

/** An act's words: its number on a gold rule, its label, then each tool it shows, named as in the list. */
function Captions({ chapter, index }: { chapter: Chapter; index: number }) {
  const { t } = useTranslation('landing');
  return (
    <div className="story-captions">
      <div className="flex items-center gap-4">
        <span className="story-numeral type-numeral-l text-heading">{index + 1}</span>
        <span aria-hidden="true" className={cx(GOLD_RULE, 'w-16')} />
      </div>
      <Eyebrow>{t(`story.chapters.${chapter.key}`)}</Eyebrow>
      {chapter.tools.map((tool) => (
        <div key={tool} className="flex flex-col gap-2">
          <h3 className="type-heading-2 text-heading m-0">{t(`operations.items.${tool}.title`)}</h3>
          <p className="m-0">{t(`operations.items.${tool}.body`)}</p>
        </div>
      ))}
    </div>
  );
}

/** The order of the evening at the stage's foot: a lozenge an act, the line drawn to the current one. */
function Rail({ act, local }: { act: number; local: number }) {
  const drawn = Math.min(1, (act + local) / (CHAPTERS.length - 1));
  return (
    <div className="story-rail">
      <span className="rail-line" style={{ scale: `${drawn} 1` }} />
      {CHAPTERS.map((chapter, index) => (
        <span
          key={chapter.key}
          className={cx('rail-stop', index < act && 'is-passed', index === act && 'is-current')}
        >
          <span className="rail-lozenge" />
          <span className="rail-number">{index + 1}</span>
        </span>
      ))}
    </div>
  );
}

/** One burgundy stage for the four acts: the current one plays, the others wait or are done. */
function Stage({ progress, act }: { progress: number[]; act: number }) {
  return (
    <div aria-hidden="true" data-theme="bordeaux" className="story-stage">
      <div className="story-frame">
        {CHAPTERS.map((chapter, index) => (
          <div
            key={chapter.key}
            className={cx(
              'story-scene stage-scene',
              index < act && 'is-passed',
              index === act && 'is-current',
            )}
          >
            <Scene chapter={chapter} local={progress[index] ?? 0} />
          </div>
        ))}
      </div>
      <Rail act={act} local={progress[act] ?? 0} />
    </div>
  );
}

/** Once hydrated and welcome to move: the stage pinned, the words passing beside or beneath it. */
function PinnedStory() {
  const focus = useRef<HTMLSpanElement>(null);
  const steps = useRef<Array<HTMLElement | null>>([]);
  const progress = useActProgress(focus, steps);
  const act = currentAct(progress);
  return (
    <div className="story is-pinned">
      <Stage progress={progress} act={act} />
      <span ref={focus} aria-hidden="true" className="story-focus" />
      <ol className={cx(PAGE_WIDTH, 'story-steps')}>
        {CHAPTERS.map((chapter, index) => (
          <li
            key={chapter.key}
            ref={(element) => {
              steps.current[index] = element;
            }}
            data-act={chapter.key}
            className={cx('story-step', index === act && 'is-current')}
          >
            <Captions chapter={chapter} index={index} />
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The server's, a page without script's and reduced motion's, and a visit's that wakes at or past
 * the story: each act finished beside its words.
 */
function StillStory({ region }: { region: RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={region} className={cx(PAGE_WIDTH, 'story-still pb-20 lg:pb-32')}>
      <ol className="story">
        {CHAPTERS.map((chapter, index) => (
          <li key={chapter.key} className="story-chapter">
            <div aria-hidden="true" data-theme="bordeaux" className="story-scene">
              <Scene chapter={chapter} local={1} />
            </div>
            <Captions chapter={chapter} index={index} />
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Whether the story still lay below the window in the page's first frame awake, with the page not
 * on its way to a place in it. The pinned story is not the still one's height, so it takes the still
 * one's place only then, where the change moves nothing the visitor can see; a visit that wakes at
 * or past the story (a restored scroll), or gliding down to one of the page's places (a link to the
 * contacts), keeps the still acts.
 */
function useWokeBelow(region: RefObject<HTMLElement | null>): boolean {
  const [isBelow, setBelow] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const top = region.current?.getBoundingClientRect().top;
      setBelow(!window.location.hash && top !== undefined && top >= window.innerHeight);
    });
    return () => cancelAnimationFrame(frame);
  }, [region]);
  return isBelow;
}

/**
 * What the replies set in motion, in four acts (design PD-218). Once the page has woken with the
 * story still below the window, and while motion is welcome, one stage, pinned the full height of
 * the window beside the words (on a phone, above them), plays each act as its words cross the focus
 * line, and hands it on to the next. Otherwise the acts stand one under another, each picture
 * finished. The pictures are decoration; every tool is named in the words.
 */
export function ScrollStory() {
  const still = useRef<HTMLDivElement>(null);
  const isBelow = useWokeBelow(still);
  const isReduced = usePrefersReducedMotion();
  return isBelow && !isReduced ? <PinnedStory /> : <StillStory region={still} />;
}
