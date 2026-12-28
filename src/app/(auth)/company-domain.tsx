import { useEffect, useState } from 'react';
import { AccessibilityInfo, Keyboard } from 'react-native';
import { useWatch } from 'react-hook-form';

import { AuthScreen, goBackOrToLogin } from '@/components/auth/auth-screen';
import { ServerChoice, type Server } from '@/components/auth/server-choice';
import { FormTextField } from '@/components/form/form-fields';
import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { ICONS } from '@/constants/icons';
import { useApiForm } from '@/hooks/use-api-form';
import { useTenantDomain } from '@/hooks/use-server';
import { companyDomainSchema } from '@/schemas/auth';
import { isApiError } from '@/services/api';
import { connectCompanyServer, connectOrionServer } from '@/services/tenant-domain';
import { normalizeDomain } from '@/utils/domain';

/** Long enough to see the green tick move before the screen goes back to sign-in. */
const LEAVE_MS = 700;

/** The check in progress: starting one, or stopping, cancels the one before. */
function createCheck() {
  let controller: AbortController | null = null;
  const stop = () => controller?.abort();
  const start = () => {
    stop();
    controller = new AbortController();
    return controller.signal;
  };
  return { start, stop };
}

/** Where to sign in: at Orion's own address or the company's. Goes back to sign-in once connected. */
export default function SignInAddressScreen() {
  const { host, inUse } = useTenantDomain();
  const connected: Server = inUse ? 'company' : 'orion';
  const [chosen, setChosen] = useState<Server>(connected);
  const [leaving, setLeaving] = useState(false);

  const form = useApiForm({ schema: companyDomainSchema, defaultValues: { domain: host ?? '' } });
  const typed = useWatch({ control: form.control, name: 'domain' });
  // Nothing to change: the button only closes the screen.
  const unchanged = chosen === connected && (chosen === 'orion' || normalizeDomain(typed) === host);

  // Leaving the screen drops a check still running, so it can't switch the server behind sign-in.
  const [check] = useState(createCheck);
  useEffect(() => check.stop, [check]);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(goBackOrToLogin, LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  const finish = (name: string) => {
    setLeaving(true);
    AccessibilityInfo.announceForAccessibility(`Connected to ${name}`);
  };

  const connectCompany = form.submit(async ({ domain }) => {
    Keyboard.dismiss();
    try {
      await connectCompanyServer(domain, check.start());
      finish(domain);
    } catch (error) {
      if (isApiError(error) && error.kind === 'aborted') return;
      // Shown under the field only: the usual toast would say the same thing twice.
      if (!isApiError(error) || !error.fieldErrors) throw error;
      form.setError('domain', { type: 'server', message: error.fieldErrors.domain });
    }
  });

  const handleConnect = () => {
    if (unchanged) goBackOrToLogin();
    else if (chosen === 'company') void connectCompany();
    else void connectOrionServer().then(() => finish('Orion'));
  };

  const handleChoose = (server: Server) => {
    if (leaving || server === chosen) return;
    check.stop();
    form.clearErrors();
    Keyboard.dismiss();
    setChosen(server);
  };

  return (
    <AuthScreen title="Sign-In Address" onBack={goBackOrToLogin}>
      <ServerChoice chosen={chosen} connected={connected} companyHost={host} onChoose={handleChoose} />

      {chosen === 'company' ? (
        <Appear from={-8}>
          <FormTextField
            control={form.control}
            name="domain"
            label="Company address"
            hideLabel
            placeholder="app.company.com"
            icon={ICONS.domain}
            // Tapped to be typed in, unless the address is already known.
            autoFocus={!host}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="URL"
            returnKeyType="go"
            onSubmitEditing={handleConnect}
          />
        </Appear>
      ) : null}

      <Button
        label={leaving ? 'Connected' : form.isSubmitting ? 'Connecting' : unchanged ? 'Done' : 'Connect'}
        icon={leaving ? ICONS.tick : undefined}
        onPress={handleConnect}
        loading={form.isSubmitting && !leaving}
        disabled={leaving}
      />
    </AuthScreen>
  );
}
