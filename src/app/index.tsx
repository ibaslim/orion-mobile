import { Text, View } from "react-native";

import { LogoMark } from "@/components/logo-mark";

export default function Index() {
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-slate-50 dark:bg-slate-950">
      <LogoMark size={96} />
      <Text className="text-slate-700 dark:text-slate-300">
        Edit <Text className="font-semibold text-sky-600">src/app/index.tsx</Text> to edit this screen.
      </Text>
    </View>
  );
}
