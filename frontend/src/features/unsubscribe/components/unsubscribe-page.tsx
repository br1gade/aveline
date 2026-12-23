import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { createPublicApi } from '@/api/client';
import { problemFrom, type Problem } from '@/api/problems';
import { readPublicEnv } from '@/config/env';
import { PublicFrame } from '@/features/public-event';
import { Button, useIsHydrated } from '@/ui';
import { ProblemAlert } from '@/ui/app-form';

import { unsubscribe, type UnsubscribeLink } from '../api';

const TITLE = 'text-heading m-0 font-serif text-[36px] leading-[42px] font-light outline-none';

function useUnsubscribe(link: UnsubscribeLink) {
  const { i18n } = useTranslation();
  const api = useMemo(
    () => createPublicApi(readPublicEnv().VITE_API_BASE_URL, { getLanguage: () => i18n.language }),
    [i18n],
  );
  const [isSending, setIsSending] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const send = async () => {
    setProblem(null);
    setIsSending(true);
    try {
      await unsubscribe(api, link);
      setIsDone(true);
    } catch (error) {
      setProblem(problemFrom(error));
    } finally {
      setIsSending(false);
    }
  };
  return { isSending, isDone, problem, send };
}

/** What the press did, in the question's place, with the focus: the button pressed is gone. */
function Done() {
  const { t } = useTranslation('unsubscribe');
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="flex flex-col gap-3">
      <h1 ref={ref} tabIndex={-1} className={TITLE}>
        {t('done.title')}
      </h1>
      <p className="m-0">{t('done.body')}</p>
    </div>
  );
}

/**
 * Stopping a host's mail (design PD-210). **Opening it stops nothing**, as mail scanners open every
 * link; only the press does. It says what stops with it, as tickets and confirmations do too.
 */
export function UnsubscribePage(link: UnsubscribeLink) {
  const { t } = useTranslation('unsubscribe');
  const isHydrated = useIsHydrated();
  const { isSending, isDone, problem, send } = useUnsubscribe(link);
  return (
    <PublicFrame>
      {isDone ? (
        <Done />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <h1 className={TITLE}>{t('title')}</h1>
            <p className="m-0">{t('lead')}</p>
            <p className="m-0">{t('linkStays')}</p>
          </div>
          {problem ? <ProblemAlert problem={problem} refused={() => t('notValid')} /> : null}
          {problem?.code === 'refused' ? null : (
            <Button
              className="self-start"
              disabled={!isHydrated || isSending}
              aria-busy={isSending || undefined}
              onClick={() => void send()}
            >
              {isSending ? t('sending') : t('stop')}
            </Button>
          )}
        </>
      )}
    </PublicFrame>
  );
}
