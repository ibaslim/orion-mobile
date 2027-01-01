import { Pressable, View } from 'react-native';

import { Badge, Card, SectionTitle, ValueRow } from '@/components/lookup/check-parts';
import { copy } from '@/components/report/report-parts';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { linkLabel, textVerdict, unsafeCount, type LinkCheck, type TextReport } from '@/utils/text-analysis';

/** The card's rows, for its placeholder too. */
export const RESULT_ROWS = ['Verdict', 'Confidence', 'Total URLs', 'Unsafe URLs'] as const;

/** A link in the message. It is copied, never opened. */
function LinkRow({ link, first }: { link: LinkCheck; first: boolean }) {
  const { url, safe, certainty } = link;
  const label = linkLabel(link);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${url}`}
      accessibilityHint="Copies the URL"
      onPress={() => void copy(url, 'URL')}
      className="px-4 active:bg-surface-muted">
      <View className={`gap-2 py-3.5 ${first ? '' : 'border-t border-border'}`}>
        <View className="flex-row items-center gap-2.5">
          <Badge label={label} tone={safe === undefined ? 'none' : safe ? 'good' : 'bad'} />
          <Text className="flex-1 text-[13px] text-content-muted">{certainty ? `${certainty} confidence` : ''}</Text>
          <Icon icon={ICONS.copy} size={16} tone="muted" />
        </View>
        <Text className="text-sm leading-5 text-content">{url}</Text>
      </View>
    </Pressable>
  );
}

/** What was found in a message, as in the Figma design, then each of its links. */
export function TextResult({ report }: { report: TextReport }) {
  const { spam, links, cut } = report;
  const { verdict, certainty } = textVerdict(report);
  const values = [verdict, certainty ?? 'Unknown', `${links.length}`, `${unsafeCount(report)}`];
  const notes = [
    // Tested in January 2027: harmless Spanish, French, German and Urdu messages all came back as spam.
    spam ? 'The spam check only works in English. It marks most other messages, and very short ones, as spam.' : '',
    cut ? 'The text is long, so only its start was checked for spam.' : '',
  ].filter(Boolean);
  return (
    <View className="gap-2.5">
      <Card>
        <View accessibilityLiveRegion="polite" className="px-4 py-1">
          {RESULT_ROWS.map((label, index) => (
            <ValueRow key={label} label={label} value={values[index]} first={index === 0} />
          ))}
        </View>
      </Card>
      {notes.map((note) => (
        <Text key={note} className="text-sm leading-5 text-content-muted">
          {note}
        </Text>
      ))}
      {links.length ? (
        <>
          <SectionTitle title="URLs" hint="Tap one to copy it. They don’t open from here." />
          <Card>
            {links.map((link, index) => (
              <LinkRow key={`${index}-${link.url}`} link={link} first={index === 0} />
            ))}
          </Card>
        </>
      ) : null}
    </View>
  );
}
