import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AccessNotice } from '@/components/access/access-notice';
import { SubScreen } from '@/components/navigation/sub-screen';
import { ChatReportView } from '@/components/report/chat-report-view';
import { GeneralReportView } from '@/components/report/general-report-view';
import { Appear } from '@/components/ui/appear';
import { Pulse } from '@/components/ui/pulse';
import { Text } from '@/components/ui/text';
import { useAccessUser } from '@/hooks/use-access';
import { useTransitionDone } from '@/hooks/use-transition-done';
import { getErrorMessage, isApiError } from '@/services/api';
import { getReport, hasReport, REPORT_LAYOUTS } from '@/services/report';
import { subscriptionAccess } from '@/utils/access';
import { toChatReport, toCompromiseReport, toGeneralReport, type ChatReport, type GeneralReport } from '@/utils/report';
import type { ReportSource } from '@/utils/report-export';

type State =
  | { status: 'loading' }
  | {
      status: 'done';
      source: ReportSource;
      report: { layout: 'chat'; data: ChatReport } | { layout: 'general'; data: GeneralReport };
    }
  | { status: 'failed'; message: string; missing: boolean };

/** Grey blocks the shape of a report, while it loads. */
function ReportPlaceholder() {
  return (
    <Pulse accessible accessibilityLabel="Loading the report" className="gap-8">
      <View className="gap-3">
        <View className="flex-row gap-1.5">
          <View className="h-6 w-16 rounded-full bg-surface-muted" />
          <View className="h-6 w-20 rounded-full bg-surface-muted" />
        </View>
        <View className="h-7 w-3/4 rounded bg-surface-muted" />
        <View className="h-4 w-1/2 rounded bg-surface-muted" />
        <View className="mt-1 flex-row gap-2">
          <View className="h-14 flex-1 rounded-xl bg-surface-muted" />
          <View className="h-14 flex-1 rounded-xl bg-surface-muted" />
          <View className="h-14 flex-1 rounded-xl bg-surface-muted" />
          <View className="h-14 flex-1 rounded-xl bg-surface-muted" />
        </View>
      </View>
      <View className="gap-2">
        <View className="h-4 w-full rounded bg-surface-muted" />
        <View className="h-4 w-full rounded bg-surface-muted" />
        <View className="h-4 w-2/3 rounded bg-surface-muted" />
      </View>
      <View className="h-48 rounded-2xl bg-surface-muted" />
    </Pulse>
  );
}

/** A report needs a running subscription; a locked one says why and asks the server nothing. */
export default function ReportRoute() {
  const access = subscriptionAccess(useAccessUser());
  if (access.allowed) return <ReportScreen />;
  return (
    <SubScreen title="Report">
      <AccessNotice name="This report" denial={access} />
    </SubScreen>
  );
}

/**
 * A search result's full report, opened from its card: `/report/<type>/<id>`. The record is
 * fetched fresh (GET /api/search/<type>/<id>), as the web's report pages do, and drawn in the web's
 * layout for its type: the chat report (social, chat) or the general report (APT, malware).
 */
function ReportScreen() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  const supported = hasReport(type) && !!id;

  useEffect(() => {
    if (!hasReport(type) || !id) return;
    const controller = new AbortController();
    const layout = REPORT_LAYOUTS[type];
    getReport(type, id, { signal: controller.signal })
      .then((raw) =>
        setState({
          status: 'done',
          source: { type, id, raw },
          report:
            layout === 'chat'
              ? { layout, data: toChatReport(raw) }
              : { layout, data: type === 'defacement' ? toCompromiseReport(raw) : toGeneralReport(raw, type) },
        }),
      )
      .catch((error: unknown) => {
        if (controller.signal.aborted || (isApiError(error) && error.kind === 'aborted')) return;
        const missing = isApiError(error) && error.kind === 'http' && error.status === 404;
        setState({
          status: 'failed',
          message: missing ? 'This report is no longer available' : getErrorMessage(error),
          missing,
        });
      });
    return () => controller.abort();
  }, [type, id, attempt]);

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  };
  // A report that arrives while the screen is still sliding in waits for it: drawing it then would stutter.
  const settled = useTransitionDone();
  const shown: State = supported
    ? settled
      ? state
      : { status: 'loading' }
    : { status: 'failed', message: 'This kind of result has no report yet', missing: true };

  return (
    <SubScreen title="Report">
      {shown.status === 'loading' ? <ReportPlaceholder /> : null}
      {shown.status === 'done' ? (
        <Appear>
          {shown.report.layout === 'chat' ? (
            <ChatReportView report={shown.report.data} source={shown.source} />
          ) : (
            <GeneralReportView report={shown.report.data} source={shown.source} />
          )}
        </Appear>
      ) : null}
      {shown.status === 'failed' ? (
        <Appear className="items-start gap-3 pt-6">
          <Text className="text-[15px] font-semibold text-content">Couldn’t load the report</Text>
          <Text className="text-sm leading-5 text-content-muted">{shown.message}</Text>
          {shown.missing ? null : (
            <Pressable
              accessibilityRole="button"
              onPress={retry}
              className="mt-1 h-10 justify-center rounded-xl border border-border bg-surface px-4 active:bg-surface-muted">
              <Text className="text-[13px] font-medium text-content">Try again</Text>
            </Pressable>
          )}
        </Appear>
      ) : null}
    </SubScreen>
  );
}
