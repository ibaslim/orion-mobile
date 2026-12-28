import { Image } from 'expo-image';
import { useState } from 'react';

import { useBranding } from '@/hooks/use-branding';

type LogoMarkProps = {
  size?: number;
  /** Whose mark: the server in use, unless another is named. */
  serverUrl?: string;
};

/**
 * The tenant's square logo, or Orion's: generated from assets/brand/logo.* by `npm run brand-assets`.
 * An uploaded one can be any picture, so its corners are rounded like those of Orion's.
 */
export function LogoMark({ size = 56, serverUrl }: LogoMarkProps) {
  const { logo } = useBranding(serverUrl);
  const [broken, setBroken] = useState<string>();
  const custom = logo && logo !== broken ? logo : null;

  return (
    <Image
      source={custom ? { uri: custom } : require('@/assets/images/logo-mark.png')}
      style={{ width: size, height: size, borderRadius: custom ? size * 0.22 : 0 }}
      contentFit="contain"
      onError={() => setBroken(logo)}
      accessible={false}
    />
  );
}
