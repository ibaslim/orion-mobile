import '@/global.css';

import { Stack } from "expo-router";
import { useEffect } from "react";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { restoreSession } from "@/services/api";

export default function RootLayout() {
  useEffect(() => {
    void restoreSession();
  }, []);

  return (
    // KeyboardProvider tracks the keyboard for FormScrollView (keeps focused fields above it).
    <KeyboardProvider>
      <Stack />
    </KeyboardProvider>
  );
}
