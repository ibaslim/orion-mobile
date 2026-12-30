import { FacilityDot } from '@/components/geo/facility-dot';
import { MapCard } from '@/components/geo/map-card';
import { facilityLabel, type Facility } from '@/utils/facilities';

export function FacilityCard({ facility, onClose }: { facility: Facility; onClose: () => void }) {
  const { name, type, kind, capacityMw, country, lat, lon } = facility;
  const facts = [{ label: 'Coordinates', value: `${lat.toFixed(5)}, ${lon.toFixed(5)}` }];
  if (country) facts.unshift({ label: 'Country', value: country });
  if (capacityMw !== undefined) {
    facts.unshift({
      label: 'Capacity',
      value: `${capacityMw.toLocaleString('en-US', { maximumFractionDigits: 2 })} MW`,
    });
  }
  return (
    <MapCard
      title={name}
      subtitle={kind ? `${facilityLabel(type)}, ${kind}` : facilityLabel(type)}
      dot={<FacilityDot type={type} />}
      facts={facts}
      onClose={onClose}
    />
  );
}
