import { Text, View, StyleSheet } from "react-native";

import { LogoMark } from "@/components/logo-mark";

export default function Index() {
  return (
    <View style={styles.container}>
      <LogoMark size={96} />
      <Text>Edit src/app/index.tsx to edit this screen.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
});
