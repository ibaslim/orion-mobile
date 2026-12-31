import { Text } from '@/components/ui/text';

/** A screen's name in its header, from the Figma design: 16 semibold on a 26 line. */
export function ScreenTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" numberOfLines={1} className="flex-1 text-base font-semibold leading-[26px] text-content">
      {children}
    </Text>
  );
}
