import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { ThreatScansState } from '@/hooks/use-threat-scans';
import type { DomainScanResult, LiveFinding, ScanKind } from '@/services/threat-scans';
import { toast } from '@/services/toast';

type Report = Extract<ThreatScansState, { plan: unknown }>;

const KIND_LABELS: Record<ScanKind, string> = { basic: 'Basic', seo: 'SEO', repo: 'Repo', liveapi: 'Live API' };

/** The web's scan colour (#26B961), for the live dot and the progress bar. */
const SCAN_GREEN = 'bg-[#26B961]';

/** The report's numbers, as the web works them out. */
function summarize(report: Report) {
  const total = report.plan.kinds.length;
  const running = report.plan.kinds.filter((kind) => !report.finished.includes(kind));
  const sum = report.plan.kinds.reduce(
    (acc, kind) => acc + (report.finished.includes(kind) ? 100 : (report.progress[kind] ?? 0)),
    0,
  );
  return { total, running, completed: total - running.length, progress: total ? Math.round(sum / total) : 0 };
}

/** A dot that breathes while the scans run (the web's `consolidated-scan-pulse`: 1.2 s, .45 to 1). */
function LiveDot() {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    opacity.set(withRepeat(withTiming(0.45, { duration: 600, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [opacity, reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={style} className={`size-2 rounded-full ${SCAN_GREEN}`} />;
}

/** The share of the scans done, as a bar that fills from the left (a transform, not a width). */
function ProgressBar({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(0);
  useEffect(() => {
    // Never empty while running, as on the web (6%), so the bar reads as started.
    scale.set(
      withTiming(Math.max(value, 6) / 100, { duration: reduceMotion ? 0 : 500, easing: Easing.out(Easing.cubic) }),
    );
  }, [scale, value, reduceMotion]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: scale.get() }] }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: value }}
      className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
      <Animated.View
        style={[{ transformOrigin: 'left' }, style]}
        className={`h-full w-full rounded-full ${SCAN_GREEN}`}
      />
    </View>
  );
}

/** The web's grade badge: D in red, C and F in amber, the rest plain. */
function GradeBadge({ grade }: { grade: string }) {
  const letter = grade.toUpperCase();
  const tone =
    letter === 'D'
      ? 'border-red-300 bg-red-50 dark:border-red-400/45 dark:bg-red-950/60'
      : letter === 'C' || letter === 'F'
        ? 'border-amber-300 bg-amber-50 dark:border-amber-400/40 dark:bg-amber-950/50'
        : 'border-border';
  const text =
    letter === 'D'
      ? 'text-red-700 dark:text-red-100'
      : letter === 'C' || letter === 'F'
        ? 'text-amber-800 dark:text-amber-200'
        : 'text-content';
  return (
    <View className={`rounded-full border px-2.5 py-1 ${tone}`}>
      <Text className={`text-xs ${text}`}>{letter === '—' ? 'No grade' : `${letter} grade`}</Text>
    </View>
  );
}

function SubCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3 rounded-xl border border-border bg-page p-3">
      <Text className="text-sm font-medium text-content">{title}</Text>
      {children}
    </View>
  );
}

function DomainRow({ result }: { result: DomainScanResult }) {
  return (
    <View className="flex-row items-center gap-3 border-t border-border pt-2">
      <View className="flex-1 gap-0.5">
        <Text className="text-[13px] text-content">{KIND_LABELS[result.kind]} scan</Text>
        <Text numberOfLines={1} className="text-xs text-content-muted">
          {result.error ?? result.target}
        </Text>
      </View>
      {result.error ? <Text className="text-xs text-field-error">Failed</Text> : <GradeBadge grade={result.grade} />}
    </View>
  );
}

const shortUrl = (url: string) => url.replace(/^https?:\/\//, '').replace(/^www\./, '');

function FindingRow({ finding }: { finding: LiveFinding }) {
  const open = () => Linking.openURL(finding.url).catch(() => toast.failure('That link can’t be opened.'));
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${shortUrl(finding.url)}, found for ${finding.profile}`}
      onPress={() => void open()}
      className="flex-row items-center gap-3 border-t border-border pt-2 active:opacity-70">
      <View className="flex-1 gap-0.5">
        <Text numberOfLines={1} className="text-[13px] text-content">
          {shortUrl(finding.url)}
        </Text>
        <Text numberOfLines={1} className="text-xs text-content-muted">
          {finding.profile}
        </Text>
      </View>
      <Icon icon={ICONS.link} size={16} tone="muted" />
    </Pressable>
  );
}

/**
 * The web's "Threats Scans Report" (consolidated-scan.component), above Deep Search's results: the
 * title with the search text, a live status line ("Collecting intelligence… 1/3 scans completed",
 * then "Completed" with the counts), and, unless hidden, the finished web scans with their grades,
 * the live findings (tap to open), and the scans still running with a progress bar. Hidden, it keeps
 * only the progress bar while the scans run.
 */
export function ThreatScansPanel({ report }: { report: Report }) {
  const [collapsed, setCollapsed] = useState(false);
  const { total, running, completed, progress } = summarize(report);
  const busy = report.status === 'running' || running.length > 0;

  return (
    <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-1.5">
          <Text accessibilityRole="header" className="text-base font-semibold text-content">
            Threats Scans Report: {report.plan.target}
          </Text>
          {busy ? (
            <View accessibilityLiveRegion="polite" className="flex-row items-center gap-2">
              <LiveDot />
              <Text className="flex-1 text-[13px] text-content-muted">
                Collecting intelligence… {completed}/{total} scans completed
              </Text>
            </View>
          ) : (
            <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
              <View className="flex-row items-center gap-1.5 rounded-full border border-border px-2 py-1">
                <View className="size-2 rounded-full bg-content-muted" />
                <Text className="text-xs text-content">Completed</Text>
              </View>
              <Text className="text-[13px] text-content-muted">
                {report.domainResults.length} web {report.domainResults.length === 1 ? 'scan' : 'scans'}
              </Text>
              <Text className="text-[13px] text-content-muted">
                {report.liveFindings.length} live {report.liveFindings.length === 1 ? 'finding' : 'findings'}
              </Text>
            </View>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: !collapsed }}
          hitSlop={8}
          onPress={() => setCollapsed((value) => !value)}
          className="flex-row items-center gap-1 rounded-lg py-1 pl-2 active:opacity-70">
          <Text className="text-xs font-medium text-content-muted">{collapsed ? 'Show details' : 'Hide details'}</Text>
          <View style={collapsed ? undefined : { transform: [{ rotate: '180deg' }] }}>
            <Icon icon={ICONS.chevronDown} size={18} tone="muted" />
          </View>
        </Pressable>
      </View>

      {collapsed ? (
        busy ? (
          <ProgressBar value={progress} />
        ) : null
      ) : (
        <>
          {report.domainResults.length > 0 ? (
            <SubCard title="Open Web Presence Scan">
              {report.domainResults.map((result) => (
                <DomainRow key={`${result.kind}|${result.target}`} result={result} />
              ))}
            </SubCard>
          ) : null}

          {report.liveFindings.length > 0 ? (
            <SubCard title="Active Threat Discovery">
              {report.liveFindings.map((finding, index) => (
                <FindingRow key={`${finding.profile}|${finding.url}|${index}`} finding={finding} />
              ))}
            </SubCard>
          ) : null}

          {busy ? (
            <SubCard title="Threats scans">
              <View className="flex-row flex-wrap gap-2">
                {running.map((kind) => (
                  <View key={kind} className="rounded-full border border-border px-2.5 py-1">
                    <Text className="text-xs font-medium text-content-muted">{KIND_LABELS[kind]}</Text>
                  </View>
                ))}
              </View>
              <ProgressBar value={progress} />
              <Text className="text-[13px] text-content-muted">
                {completed}/{total} scans completed
              </Text>
            </SubCard>
          ) : null}
        </>
      )}
    </View>
  );
}
