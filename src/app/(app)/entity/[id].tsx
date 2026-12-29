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
import { WANTED_LIST } from '@/constants/modules';
import { heldEntity } from '@/services/wanted-list';
import type { AppIcon } from '@/types/ui';

/** Entity Lookup > Wanted List > one record, opened from its card. */
export default function EntityRoute() {
  return (
    <ModuleGate module={WANTED_LIST}>
      <EntityScreen />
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

function EntityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Read once: the record stays while this screen is open, whatever happens to the list under it.
  const [entity] = useState(() => heldEntity(id));
  const [exporting, setExporting] = useState(false);
  const insets = useSafeAreaInsets();
  const link = entity?.link;

  return (
    <View className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="bg-surface">
        <ModuleHeader
          title="Entity"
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
          <EntityView entity={entity} />
        ) : (
          // Opened from a link, or the app was reloaded here: the server can't fetch one record by its id.
          <EmptyState
            icon={WANTED_LIST.icon}
            title="Search for this entity again"
            description="Its details are only kept while the search is open."
          >
            <Button label="Go to Wanted List" onPress={() => router.replace('/module/wanted-list')} />
          </EmptyState>
        )}
      </ScrollView>
      {entity ? (
        <ExportSheet
          visible={exporting}
          onClose={() => setExporting(false)}
          source={{ type: 'wanted', id: entity.id, raw: entity.raw }}
          title={entity.name}
        />
      ) : null}
    </View>
  );
}
