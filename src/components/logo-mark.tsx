import { Image } from 'expo-image';

type LogoMarkProps = { size?: number };

/** The app's logo mark, generated from assets/brand/logo.* by `npm run brand-assets`. */
export function LogoMark({ size = 56 }: LogoMarkProps) {
  return (
    <Image
      source={require('@/assets/images/logo-mark.png')}
      style={{ width: size, height: size }}
      contentFit="contain"
      accessible={false}
    />
  );
}
