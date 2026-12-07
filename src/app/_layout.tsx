import '@/global.css';

import { Stack } from "expo-router";
import { useEffect } from "react";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { ToastHost } from "@/components/ui/toast-host";
import { restoreSession } from "@/services/api";

export default function RootLayout() {
  useEffect(() => {
    void restoreSession();
  }, []);

  return (
    // KeyboardProvider tracks the keyboard for FormScrollView (keeps focused fields above it).
    // ToastHost sits above the stack so toasts show on every screen (toast from @/services/toast).
    <KeyboardProvider>
      {/* No native headers: each screen draws its own. */}
      <Stack screenOptions={{ headerShown: false }} />
      <ToastHost />
    </KeyboardProvider>
  );
}
