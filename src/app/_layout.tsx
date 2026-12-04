import '@/global.css';

import { Stack } from "expo-router";
import { useEffect } from "react";

import { restoreSession } from "@/services/api";

export default function RootLayout() {
  useEffect(() => {
    void restoreSession();
  }, []);

  return <Stack />;
}
