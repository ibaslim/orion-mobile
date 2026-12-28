import { useEffect, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { beating, SignalRing } from '@/components/auth/signal-ring';
import { LogoMark } from '@/components/logo-mark';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { APPEAR_MS, EASE_PANEL } from '@/constants/motion';
import { env } from '@/config/env';
import { useBranding } from '@/hooks/use-branding';
import { ORION_HOST, tenantUrl } from '@/lib/tenant-domain';

export type Server = 'orion' | 'company';

const ROW = 76;
const GAP = 12;
const SLIDE_MS = 320;

export type ServerChoiceProps = {
  chosen: Server;
  /** The one in use, marked green. */
  connected: Server;
  companyHost: string | null;
  onChoose: (server: Server) => void;
};

/** Orion's own server or the company's. The outline slides to the one chosen; the one in use has the green tick. */
export function ServerChoice({ chosen, connected, companyHost, onChoose }: ServerChoiceProps) {
  const companyUrl = companyHost ? tenantUrl(companyHost) : undefined;
  const hasLogo = !!useBranding(companyUrl).logo;
  const reduceMotion = useReducedMotion();
  const at = useSharedValue(chosen === 'company' ? 1 : 0);
  useEffect(() => {
    const to = chosen === 'company' ? 1 : 0;
    at.set(reduceMotion ? to : withTiming(to, { duration: SLIDE_MS, easing: EASE_PANEL }));
  }, [at, chosen, reduceMotion]);
  const outline = useAnimatedStyle(() => ({ transform: [{ translateY: at.get() * (ROW + GAP) }] }));

  return (
    <View accessibilityRole="radiogroup" style={{ gap: GAP }}>
      <Row
        name="Orion"
        host={ORION_HOST}
        picture={<LogoMark size={40} serverUrl={env.apiUrl} />}
        chosen={chosen === 'orion'}
        connected={connected === 'orion'}
        onPress={() => onChoose('orion')}
      />
      <Row
        name="My company"
        host={companyHost}
        picture={
          companyUrl && hasLogo ? (
            <LogoMark size={40} serverUrl={companyUrl} />
          ) : (
            <View className="size-10 items-center justify-center rounded-[10px] bg-surface-muted">
              <Icon icon={ICONS.company} size={20} tone="muted" />
            </View>
          )
        }
        chosen={chosen === 'company'}
        connected={connected === 'company'}
        onPress={() => onChoose('company')}
      />
      <Animated.View
        pointerEvents="none"
        className="absolute inset-x-0 top-0 rounded-2xl border-2 border-primary"
        style={[{ height: ROW }, outline]}
      />
    </View>
  );
}

type RowProps = {
  name: string;
  host: string | null;
  picture: ReactNode;
  chosen: boolean;
  connected: boolean;
  onPress: () => void;
};

function Row({ name, host, picture, chosen, connected, onPress }: RowProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${name}${host ? `, ${host}` : ''}${connected ? ', connected' : ''}`}
      accessibilityState={{ checked: chosen }}
      onPress={onPress}
      className="flex-row items-center gap-3.5 rounded-2xl border border-border bg-surface px-4 active:bg-surface-muted"
      style={{ height: ROW }}>
      {picture}
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-content">{name}</Text>
        {host ? (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            className="text-sm text-sky-700 dark:text-sky-400">
            {host}
          </Text>
        ) : null}
      </View>
      {connected ? <ConnectedTick /> : <View className="size-[22px] rounded-full border-2 border-border" />}
    </Pressable>
  );
}

function ConnectedTick() {
  const reduceMotion = useReducedMotion();
  const beat = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    beat.set(withDelay(APPEAR_MS, beating()));
    return () => cancelAnimation(beat);
  }, [beat, reduceMotion]);

  return (
    <View className="size-[22px]">
      <SignalRing beat={beat} reach={0.8} />
      <View className="size-[22px] items-center justify-center rounded-full bg-success">
        <Icon icon={ICONS.tick} size={14} tone="onSuccess" />
      </View>
    </View>
  );
}
