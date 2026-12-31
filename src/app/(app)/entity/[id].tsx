import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleGate } from '@/components/access/module-gate';
import { EntityView } from '@/components/entity/entity-view';
import { ModuleHeader } from '@/components/navigation/menu-header';
import { ExportSheet } from '@/components/report/export-sheet';
import { shareLink } from '@/components/report/report-parts';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';
import { LOOKUPS, type Lookup } from '@/constants/lookups';
import { heldEntity } from '@/services/lookup';
import { isLookupKey } from '@/types/lookup';
import type { AppIcon } from '@/types/ui';

/** Entity Lookup > a module > one record, opened from its card. */
export default function EntityRoute() {
  const { id, lookup: key } = useLocalSearchParams<{ id: string; lookup?: string }>();
  const lookup = LOOKUPS[isLookupKey(key) ? key : 'wanted'];
  return (
    <ModuleGate module={lookup.module}>
      <EntityScreen id={id} lookup={lookup} />
    </ModuleGate>
  );
}

function HeaderButton({ icon, label, onPress }: { icon: AppIcon; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="size-10 items-center justify-center rounded-full active:bg-surface-muted">
      <Icon icon={icon} size={20} />
    </Pressable>
  );
}

function EntityScreen({ id, lookup }: { id: string; lookup: Lookup }) {
  const { module, noun, linkWarning } = lookup;
  // Read once: the record stays while this screen is open, whatever happens to the list under it.
  const [entity] = useState(() => heldEntity(lookup.key, id));
  const [exporting, setExporting] = useState(false);
  const insets = useSafeAreaInsets();
  const link = entity?.link;

  return (
    <View className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="bg-surface">
        <ModuleHeader
          title={noun.one.charAt(0).toUpperCase() + noun.one.slice(1)}
          actions={
            entity ? (
              <>
                <HeaderButton icon={ICONS.download} label="Export" onPress={() => setExporting(true)} />
                {link ? <HeaderButton icon={ICONS.share} label="Share" onPress={() => void shareLink(link)} /> : null}
              </>
            ) : null
          }
        />
      </View>
      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 24 }}>
        {entity ? (
          <EntityView entity={entity} noun={noun.one} linkWarning={linkWarning} />
        ) : (
          // Opened from a link, or the app was reloaded here: the server can't fetch one record by its id.
          <EmptyState
            icon={module.icon}
            title={`Search for this ${noun.one} again`}
            description="Its details are only kept while the search is open."
          >
            {module.href ? (
              <Button label={`Go to ${module.title}`} onPress={() => module.href && router.replace(module.href)} />
            ) : null}
          </EmptyState>
        )}
      </ScrollView>
      {entity ? (
        <ExportSheet
          visible={exporting}
          onClose={() => setExporting(false)}
          source={{ type: lookup.key, id: entity.id, raw: entity.raw }}
          title={entity.name}
        />
      ) : null}
    </View>
  );
}
