import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Card, CheckList, RecordRow, SectionTitle, ValueRow } from '@/components/lookup/check-parts';
import { Chevron } from '@/components/ui/chevron';
import { Fold } from '@/components/ui/fold';
import { Text } from '@/components/ui/text';
import type { SelectorState } from '@/hooks/use-dkim';
import { getErrorMessage } from '@/services/api';
import { formatDay } from '@/utils/calendar';
import { verdictOf, type DomainReport, type Fact, type SelectorCheck } from '@/utils/dkim';

function dayOf(value?: string): string {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? formatDay(date) : '';
}

/** The labels on a selector's card, from the Figma design. */
export const SELECTOR_ROWS = ['DNS query', 'Status', 'First seen', 'Last seen', 'Warnings'] as const;

type SelectorRow = Fact & { className?: string };

/** What a selector's card shows. Rows with nothing to say are left out. */
function rowsOf({ name, status, check, error, firstSeen, lastSeen }: SelectorState): SelectorRow[] {
  const failed = status === 'error';
  const verdict = check && verdictOf(check);
  // The server doesn't always say in words why a record isn't valid: its failed checks do.
  const warnings = check?.warnings.length
    ? check.warnings
    : (check?.checks ?? []).filter((item) => item.status !== 'ok').map(({ text }) => text);
  return [
    { label: 'DNS query', value: `${name}._domainkey` },
    {
      label: 'Status',
      value: failed ? 'Check failed' : (verdict?.label ?? (status === 'waiting' ? 'Waiting' : 'Checking')),
      className: failed ? 'text-danger' : !verdict || verdict.tone === 'none' ? 'text-content-muted' : verdict.tone === 'warning' ? 'text-fall' : undefined,
    },
    { label: 'First seen', value: dayOf(firstSeen) },
    { label: 'Last seen', value: dayOf(lastSeen) },
    failed
      ? { label: 'Problem', value: getErrorMessage(error) }
      : {
          label: 'Warnings',
          // A record that isn't there has nothing to warn about.
          value: !check ? '–' : !check.found ? '' : warnings.join('\n') || 'None',
          className: check ? undefined : 'text-content-muted',
        },
  ].filter(({ value }) => value);
}

/** The rest of a selector's record, folded under its card. */
function SelectorRecord({ check, startsOpen }: { check: SelectorCheck; startsOpen: boolean }) {
  const [open, setOpen] = useState(startsOpen);
  // Built when first opened: most never are.
  const [built, setBuilt] = useState(startsOpen);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          setBuilt(true);
          setOpen((value) => !value);
        }}
        className="mx-4 min-h-[47px] flex-row items-center gap-3 border-t border-border active:opacity-60">
        <Text className="flex-1 text-sm text-content-muted">Full record</Text>
        <Chevron open={open} />
      </Pressable>
      <Fold open={open}>
        {built ? (
          <>
            <View className="border-t border-border px-4">
              {check.facts.map((fact, index) => (
                <ValueRow key={fact.label} {...fact} first={index === 0} />
              ))}
            </View>
            {check.query ? <RecordRow label="DNS name" value={check.query} /> : null}
            {check.record ? <RecordRow label="DKIM record" value={check.record} /> : null}
          </>
        ) : null}
      </Fold>
    </>
  );
}

type SelectorCardProps = { selector: SelectorState; startsOpen: boolean; onRetry: () => void };

/** One selector, from the Figma design, with the rest of its record under it. */
function SelectorCard({ selector, startsOpen, onRetry }: SelectorCardProps) {
  const { name, check, status } = selector;
  return (
    <Card>
      <View className="px-4 py-1">
        {rowsOf(selector).map((row, index) => (
          <ValueRow key={row.label} {...row} first={index === 0} />
        ))}
      </View>
      {status === 'error' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Check ${name} again`}
          onPress={onRetry}
          className="mx-4 min-h-[47px] justify-center border-t border-border active:opacity-60">
          <Text className="text-sm font-semibold text-primary">Try again</Text>
        </Pressable>
      ) : null}
      {check?.found ? <SelectorRecord check={check} startsOpen={startsOpen} /> : null}
    </Card>
  );
}

function progressLabel(selectors: SelectorState[]): string | undefined {
  const left = selectors.filter(({ status }) => status === 'waiting' || status === 'checking').length;
  return left ? `Checked ${selectors.length - left} of ${selectors.length}` : undefined;
}

type DomainResultProps = {
  domain: string;
  report: DomainReport;
  selectors: SelectorState[];
  onRetry: (selector: string) => void;
};

/** A domain's protection against forged email: its DMARC and SPF records, then its DKIM selectors. */
export function DomainResult({ domain, report, selectors, onRetry }: DomainResultProps) {
  const { checks, dmarc, spf } = report;
  const count = selectors.length;
  return (
    <View className="gap-2.5">
      <Card>
        <Text accessibilityRole="header" selectable className="px-4 pt-4 text-[22px] font-bold leading-7 text-content">
          {domain}
        </Text>
        <CheckList checks={checks} />
        {dmarc ? <RecordRow label="DMARC record" value={dmarc} /> : null}
        {spf ? <RecordRow label="SPF record" value={spf} /> : null}
      </Card>
      {count ? (
        <>
          <SectionTitle title={count === 1 ? 'DKIM selector' : `${count} DKIM selectors`} hint={progressLabel(selectors)} />
          {selectors.map((selector) => (
            <SelectorCard
              key={selector.name}
              selector={selector}
              startsOpen={count === 1}
              onRetry={() => onRetry(selector.name)}
            />
          ))}
        </>
      ) : (
        <SectionTitle
          title="No DKIM selectors found"
          hint="They can’t be listed, only guessed. If you know one, add it above: it is the “s=” value in an email’s DKIM-Signature header."
        />
      )}
    </View>
  );
}
