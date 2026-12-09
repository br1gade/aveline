import { useTranslation } from 'react-i18next';

import {
  briefsAt,
  columnAt,
  LINES,
  perforationAt,
  SHEET,
  sheetAt,
  SLIP,
  slipAt,
  TAB,
  type SheetLine,
} from '../act-kitchen';
import { haloAt } from '../scene-motion';
import { SAMPLE_START } from '../story';
import { drawn, Halo, Paper, SceneDefs, sceneIds, SceneLegend, Seal, tenth } from './scene-drawing';

const IDS = sceneIds('kitchen');

/** Each line's gold mark, drawn in the app's line style on a 24-unit square: a leaf, a glass, a note. */
const MARKS: Record<SheetLine['key'], string[]> = {
  vegetarian: ['M5 19C5 11 10 5 20 4C20 13 14 19 5 19Z', 'M5 19L13 11'],
  noAlcohol: ['M8 3H16C16 8 15 11 12 11C9 11 8 8 8 3Z', 'M12 11V20', 'M8.5 20H15.5', 'M4 4L20 20'],
  songs: [
    'M9 17V5L19 3V15',
    'M9 17A2.5 2.5 0 1 1 4 17A2.5 2.5 0 1 1 9 17',
    'M19 15A2.5 2.5 0 1 1 14 15A2.5 2.5 0 1 1 19 15',
  ],
};

/** A column of the sheet: its mark drawing itself, its figure counting up, its words. */
function Column({ local, index, line }: { local: number; index: number; line: SheetLine }) {
  const { t } = useTranslation('landing');
  const column = columnAt(local, index);
  return (
    <>
      <g transform={`translate(-17 ${-SLIP.height / 2 + 18}) scale(1.4)`} className="kitchen-mark">
        {MARKS[line.key].map((path) => (
          <path key={path} d={path} {...drawn(column.mark)} />
        ))}
      </g>
      <text y={SLIP.height / 2 - 66} className="kitchen-figure" opacity={column.figureShown}>
        {column.figure}
      </text>
      <text y={SLIP.height / 2 - 28} className="kitchen-words" opacity={column.wordsShown}>
        {t(`story.sheet.${line.key}`, { count: line.count })}
      </text>
    </>
  );
}

/** A slip: one column of the sheet, its vendor's tab slid up behind it and its seal once pressed. */
function Slip({ local, index, shadow }: { local: number; index: number; shadow?: string }) {
  const { t } = useTranslation('landing');
  const slip = slipAt(local, index);
  return (
    <Paper at={slip.at} rotate={slip.rotate} {...(shadow ? { shadow } : {})}>
      {slip.tab > 0 && (
        <g transform={`translate(0 ${tenth(-SLIP.height / 2 - 12 + (1 - slip.tab) * 24)})`}>
          <rect
            x={-TAB.width / 2}
            y={-12}
            width={TAB.width}
            height={TAB.height}
            className="scene-paper"
          />
          <text className="kitchen-tab">{t(`story.vendor.${slip.line.vendor}`)}</text>
        </g>
      )}
      <rect
        x={tenth(-SLIP.width / 2)}
        y={-SLIP.height / 2}
        width={tenth(SLIP.width)}
        height={SLIP.height}
        className="scene-paper"
      />
      <Column local={local} index={index} line={slip.line} />
      <Seal at={{ x: 0, y: SLIP.height / 2 }} local={local} from={slip.sealFrom} radius={14} />
    </Paper>
  );
}

/** The strip across the sheet's top: the headcount and running order, said once. */
function HeadStrip({ local, shadow }: { local: number; shadow?: string }) {
  const { t } = useTranslation('landing');
  const sheet = sheetAt(local);
  return (
    <Paper at={{ x: 350, y: sheet.headY }} {...(shadow ? { shadow } : {})}>
      <rect
        x={-SHEET.width / 2}
        y={-SHEET.head / 2}
        width={SHEET.width}
        height={SHEET.head}
        className="scene-paper"
      />
      <text className="kitchen-head" opacity={sheet.headWords}>
        {t('story.sheet.guests', { count: SAMPLE_START.coming })}
      </text>
    </Paper>
  );
}

/** The gold perforation along the seams, a spark running down each before the tear. */
function Perforation({ local }: { local: number }) {
  const perforation = perforationAt(local);
  if (perforation.shown <= 0) return null;
  const seam = SHEET.top + SHEET.head;
  const bottom = SHEET.top + SHEET.height;
  const first = SHEET.x + SLIP.width;
  const second = SHEET.x + 2 * SLIP.width;
  const sparks =
    perforation.run > 0 && perforation.run < 1
      ? [
          { x: first, y: seam + perforation.run * SLIP.height },
          { x: second, y: seam + perforation.run * SLIP.height },
          { x: SHEET.x + perforation.run * SHEET.width, y: seam },
        ]
      : [];
  return (
    <>
      <path
        d={`M${SHEET.x + 8} ${seam} H${SHEET.x + SHEET.width - 8} M${tenth(first)} ${seam} V${bottom} M${tenth(second)} ${seam} V${bottom}`}
        className="kitchen-perforation"
        opacity={perforation.shown}
      />
      {sparks.map((spark) => (
        <g key={`${tenth(spark.x)}-${tenth(spark.y)}`}>
          <circle cx={tenth(spark.x)} cy={tenth(spark.y)} r="9" fill={`url(#${IDS.glow})`} />
          <circle cx={tenth(spark.x)} cy={tenth(spark.y)} r="3" className="kitchen-spark" />
        </g>
      ))}
    </>
  );
}

/** The fine gold threads joining each slip to the headcount once they have parted. */
function Threads({ local }: { local: number }) {
  return LINES.map((line, index) => {
    const slip = slipAt(local, index);
    if (slip.thread <= 0) return null;
    const to = { x: slip.at.x, y: slip.at.y - SLIP.height / 2 - TAB.height };
    return (
      <path
        key={line.vendor}
        d={`M${tenth(slip.threadFrom.x)} ${slip.threadFrom.y} L${tenth(to.x)} ${tenth(to.y)}`}
        className="kitchen-thread"
        {...drawn(slip.thread)}
      />
    );
  });
}

/** The sheet whole, rising as one piece of paper; or torn, the strip and the slips each on their own. */
function Sheet({ local }: { local: number }) {
  const sheet = sheetAt(local);
  if (sheet.tear <= 0) {
    return (
      <g
        data-theme="ivory"
        filter={`url(#${IDS.shadow})`}
        opacity={sheet.rise}
        transform={`translate(0 ${tenth((1 - sheet.rise) * 14)})`}
      >
        <HeadStrip local={local} />
        {LINES.map((line, index) => (
          <Slip key={line.vendor} local={local} index={index} />
        ))}
      </g>
    );
  }
  return (
    <>
      <HeadStrip local={local} shadow={IDS.shadow} />
      <Threads local={local} />
      {LINES.map((line, index) => (
        <Slip key={line.vendor} local={local} index={index} shadow={IDS.shadow} />
      ))}
    </>
  );
}

/** The seals glinting in turn at the end. */
function Glints({ local }: { local: number }) {
  return LINES.map((line, index) => {
    const slip = slipAt(local, index);
    const at = { x: slip.at.x, y: slip.at.y + SLIP.height / 2 };
    return <Halo key={line.vendor} at={at} halo={haloAt(local, slip.glintFrom, 14, 16)} />;
  });
}

/**
 * Kitchen and vendors: one catering sheet rises, its three lines counted up; a gold perforation runs
 * along its seams and it tears, each column drifting away as a slip for its own vendor, named on a
 * tab and sealed in gold. The headcount and running order are said once, on the strip at the top:
 * each vendor gets what it needs, and nothing more.
 */
export function KitchenScene({ local }: { local: number }) {
  const { t } = useTranslation('landing');
  const briefs = briefsAt(local);
  return (
    <>
      <svg viewBox="0 0 700 600" className="scene-picture">
        <SceneDefs scene="kitchen" />
        <Sheet local={local} />
        <Perforation local={local} />
        <Glints local={local} />
      </svg>
      <SceneLegend
        phrases={[
          { text: t('story.sheet.label'), shown: 1 - briefs },
          { text: t('story.sheet.briefs'), shown: briefs },
        ]}
      />
    </>
  );
}
