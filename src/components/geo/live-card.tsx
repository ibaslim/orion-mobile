import { ColorDot } from '@/components/geo/facility-dot';
import { MapCard } from '@/components/geo/map-card';
import { describeLive, liveColor, type LiveItem, type LiveKind } from '@/utils/live-tracking';

type LiveCardProps = {
  kind: LiveKind;
  item: LiveItem;
  /** More about it, once loaded. */
  details: Readonly<Record<string, unknown>> | null;
  loading: boolean;
  onClose: () => void;
};

/** The tapped plane or ship. Its figures follow each new answer. */
export function LiveCard({ kind, item, details, loading, onClose }: LiveCardProps) {
  // The details were read once, so whatever the live list says is newer.
  const live = Object.fromEntries(Object.entries(item.raw).filter(([, value]) => value !== null && value !== ''));
  const { title, subtitle, facts } = describeLive(kind, { ...details, ...live }, item);
  return (
    <MapCard
      title={title}
      subtitle={subtitle}
      dot={<ColorDot color={liveColor(kind, item.raw)} />}
      facts={facts}
      loading={loading}
      onClose={onClose}
    />
  );
}
