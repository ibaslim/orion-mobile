import { Pressable, View } from 'react-native';

import { Badge, Card, SectionTitle, ValueRow, type BadgeTone } from '@/components/lookup/check-parts';
import { copy } from '@/components/report/report-parts';
import { Text } from '@/components/ui/text';
import { timeLabel } from '@/utils/calendar';
import type { EmailCheck, EmailHop, EmailReport } from '@/utils/dkim';

function toneOf(status?: string): BadgeTone {
  if (!status) return 'none';
  if (/^pass/i.test(status)) return 'good';
  if (/soft|neutral|temp/i.test(status)) return 'warning';
  return /fail|invalid|error/i.test(status) ? 'bad' : 'none';
}

const NOTHING: Record<EmailCheck['name'], string> = {
  DKIM: 'The headers have no signature.',
  SPF: 'The headers have no SPF result.',
  DMARC: 'The headers have no DMARC result.',
};

function Check({ check, first }: { check: EmailCheck; first: boolean }) {
  const { name, status, facts } = check;
  // "present": signed, but no server on the way wrote down whether the signature was right.
  const signedOnly = status?.toLowerCase() === 'present';
  const label = !status ? 'Not found' : signedOnly ? 'Signed' : status.charAt(0).toUpperCase() + status.slice(1);
  const about = status ? (signedOnly ? 'The headers don’t say whether the signature was right.' : '') : NOTHING[name];
  return (
    <View className={first ? '' : 'border-t border-border'}>
      <View className="flex-row items-center gap-3 px-4 pb-2 pt-3.5">
        <Text className="flex-1 text-[15px] font-semibold text-content">{name}</Text>
        <Badge label={label} tone={toneOf(status)} />
      </View>
      {about ? <Text className="px-4 pb-3 text-[13px] leading-[18px] text-content-muted">{about}</Text> : null}
      {facts.length ? (
        <View className="px-4">
          {facts.map((fact, index) => (
            <ValueRow key={fact.label} {...fact} first={index === 0} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Hop({ hop, step, last }: { hop: EmailHop; step: number; last: boolean }) {
  const { from, to, details } = hop;
  const time = hop.time && (timeLabel(hop.time) ?? hop.time);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Step ${step}: ${details}`}
      accessibilityHint="Copies the header"
      onPress={() => void copy(details, 'Header')}
      className="flex-row gap-3 px-4 active:bg-surface-muted">
      <View className="items-center pt-3.5">
        <View className="size-6 items-center justify-center rounded-full bg-surface-muted">
          <Text className="text-xs font-semibold text-content-muted">{step}</Text>
        </View>
        {last ? null : <View className="mt-1.5 w-px flex-1 bg-border" />}
      </View>
      <View className="flex-1 gap-0.5 py-3.5">
        {from || to ? (
          <>
            {from ? <Text className="text-sm font-semibold leading-5 text-content">{from}</Text> : null}
            {to ? <Text className="text-sm leading-5 text-content">{from ? `to ${to}` : `Received by ${to}`}</Text> : null}
          </>
        ) : (
          <Text className="text-sm leading-5 text-content">{details}</Text>
        )}
        {time ? <Text className="text-[13px] text-content-muted">{time}</Text> : null}
      </View>
    </Pressable>
  );
}

/** What an email's headers say: its checks, and the servers it went through. */
export function EmailResult({ report: { checks, hops } }: { report: EmailReport }) {
  return (
    <View className="gap-2.5">
      <SectionTitle
        title="Authentication"
        hint="As the receiving mail server recorded it in the headers. The signature isn’t checked again here."
      />
      <Card>
        {checks.map((check, index) => (
          <Check key={check.name} check={check} first={index === 0} />
        ))}
      </Card>
      {hops.length ? (
        <>
          <SectionTitle title="Route" hint="The servers it went through, from the sender’s to yours." />
          <Card>
            {hops.map((hop, index) => (
              <Hop key={index} hop={hop} step={index + 1} last={index === hops.length - 1} />
            ))}
          </Card>
        </>
      ) : null}
    </View>
  );
}
