import { SchibstedGrotesk_400Regular } from '@expo-google-fonts/schibsted-grotesk/400Regular';
import { SchibstedGrotesk_400Regular_Italic } from '@expo-google-fonts/schibsted-grotesk/400Regular_Italic';
import { SchibstedGrotesk_500Medium } from '@expo-google-fonts/schibsted-grotesk/500Medium';
import { SchibstedGrotesk_600SemiBold } from '@expo-google-fonts/schibsted-grotesk/600SemiBold';
import { SchibstedGrotesk_700Bold } from '@expo-google-fonts/schibsted-grotesk/700Bold';
import type { FontFamilyDefinition } from 'expo-font';

/** The design's font, one family with a file per weight. The name must match `--font-sans` in src/global.css. */
export const APP_FONTS: FontFamilyDefinition[] = [
  {
    fontFamily: 'Schibsted Grotesk',
    fontDefinitions: [
      { path: SchibstedGrotesk_400Regular, weight: 400 },
      // Emphasis in markdown (components/ui/markdown.tsx).
      { path: SchibstedGrotesk_400Regular_Italic, weight: 400, style: 'italic' },
      { path: SchibstedGrotesk_500Medium, weight: 500 },
      { path: SchibstedGrotesk_600SemiBold, weight: 600 },
      { path: SchibstedGrotesk_700Bold, weight: 700 },
    ],
  },
];
