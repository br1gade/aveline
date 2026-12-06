import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { isApiError } from '@/api/errors';
import { problemFrom, type Problem } from '@/api/problems';
import { browserSession, logIn } from '@/api/session';
import { APP_PATHS, ROUTE_PATHS } from '@/route-paths';
import { Icon } from '@/ui';
import { AppForm, ProblemAlert, SubmitButton, TextInputField } from '@/ui/app-form';
import { Alert, AlertDescription } from '@/ui/kit/alert';

import { safeNext } from '../safe-next';
import { signInSchema, type SignInValues } from '../schemas';
import { isAddressRefused } from '../address-refused';
import { useFieldText } from '../use-field-text';
import { AccountLayout } from './account-layout';
import { AccountLink } from './account-link';

/** Ways on from signing in: a forgotten password, a new account, a data request, and help. */
function SignInLinks() {
  const { t } = useTranslation('account');
  const { t: common } = useTranslation('common');
  return (
    <>
      <AccountLink to={ROUTE_PATHS.resetPassword}>{t('links.forgotPassword')}</AccountLink>
      <AccountLink to={APP_PATHS.register}>{t('links.register')}</AccountLink>
      <AccountLink to={ROUTE_PATHS.privacyRequest}>{common('support.privacyRequest')}</AccountLink>
      <AccountLink to={APP_PATHS.help}>{common('support.link')}</AccountLink>
    </>
  );
}

/**
 * Too many failed sign-ins to this address in 15 minutes: it waits, even with the right password,
 * and a reset is offered beside the words (docs/API.md, "Rate limits"; audit F-29). Focused when it
 * appears, as every problem is.
 */
function TooManyAttempts() {
  const { t } = useTranslation('account');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <Alert ref={ref} variant="destructive" tabIndex={-1} className="outline-none">
      <Icon name="circle-alert" size={16} />
      <AlertDescription>
        {t('signIn.tooManyAttempts')}{' '}
        <Link to={ROUTE_PATHS.resetPassword} className="underline underline-offset-4">
          {t('signIn.resetInstead')}
        </Link>
      </AlertDescription>
    </Alert>
  );
}

/** Whether this refusal is the account's wait, not the general per-address limit. */
function isAccountWait(error: unknown): boolean {
  return isApiError(error) && error.code === 'LOGIN_TOO_MANY_ATTEMPTS';
}

/** A wrong password and an unknown address are the same 401, and say the same thing (API.md §2). */
export function SignIn() {
  const { t } = useTranslation('account');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fieldText = useFieldText();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [isWaiting, setIsWaiting] = useState(false);
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = async (values: SignInValues) => {
    setProblem(null);
    setIsWaiting(false);
    try {
      const session = browserSession();
      session.start(await logIn(session.publicApi, values));
      await navigate(safeNext(searchParams.get('next')));
    } catch (error) {
      if (isAddressRefused(error)) form.setError('email', { message: 'email' });
      else if (isAccountWait(error)) setIsWaiting(true);
      else setProblem(problemFrom(error));
    }
  };

  return (
    <AccountLayout title={t('signIn.title')} footer={<SignInLinks />}>
      {isWaiting ? <TooManyAttempts /> : null}
      {problem ? (
        <ProblemAlert
          problem={problem}
          refused={(status) => (status === 401 ? t('signIn.refused') : t('problems.check'))}
        />
      ) : null}
      <AppForm onSubmit={form.handleSubmit(onSubmit)}>
        <TextInputField
          label={t('fields.email')}
          type="email"
          autoComplete="email"
          error={fieldText(errors.email)}
          {...form.register('email')}
        />
        <TextInputField
          label={t('fields.password')}
          type="password"
          autoComplete="current-password"
          error={fieldText(errors.password)}
          {...form.register('password')}
        />
        <SubmitButton isSubmitting={isSubmitting}>
          {isSubmitting ? t('signIn.submitting') : t('signIn.submit')}
        </SubmitButton>
      </AppForm>
    </AccountLayout>
  );
}
