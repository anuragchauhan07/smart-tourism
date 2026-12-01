import { SymbolView } from "expo-symbols";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import type { ReactNode } from "react";

export const colors = {
  background: "#F5F7F4",
  surface: "#FFFFFF",
  ink: "#18342D",
  muted: "#74817B",
  green: "#16745C",
  darkGreen: "#103D32",
  paleGreen: "#E5F3EC",
  lime: "#C9E9A6",
  orange: "#F2A46F",
  line: "#E6EBE7",
  red: "#D85F53",
};

const symbols = {
  leaf: { ios: "leaf.fill", android: "eco", web: "eco" },
  home: { ios: "house.fill", android: "home", web: "home" },
  bell: { ios: "bell.fill", android: "notifications", web: "notifications" },
  shield: { ios: "shield.lefthalf.filled", android: "shield", web: "shield" },
  compass: { ios: "safari.fill", android: "explore", web: "explore" },
  pin: { ios: "mappin.and.ellipse", android: "location_on", web: "location_on" },
  arrow: { ios: "arrow.right", android: "arrow_forward", web: "arrow_forward" },
  chevron: { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  check: { ios: "checkmark", android: "check", web: "check" },
  sparkles: { ios: "sparkles", android: "auto_awesome", web: "auto_awesome" },
  sun: { ios: "sun.max.fill", android: "wb_sunny", web: "wb_sunny" },
  wind: { ios: "wind", android: "air", web: "air" },
  close: { ios: "xmark", android: "close", web: "close" },
  back: { ios: "arrow.left", android: "arrow_back", web: "arrow_back" },
} as const;

export type AppSymbol = keyof typeof symbols;

export function AppIcon({
  name,
  color = colors.green,
  size = 20,
}: {
  name: AppSymbol;
  color?: string;
  size?: number;
}) {
  return <SymbolView name={symbols[name]} tintColor={color} size={size} />;
}

export function BrandMark({ inverse = false }: { inverse?: boolean }) {
  return (
    <View style={styles.brand}>
      <View style={[styles.brandIcon, inverse && styles.brandIconInverse]}>
        <AppIcon name="leaf" color={inverse ? colors.darkGreen : "#FFFFFF"} size={19} />
      </View>
      <Text style={[styles.brandName, inverse && styles.brandNameInverse]}>safar</Text>
    </View>
  );
}

export function Page({
  children,
  scroll = true,
  backgroundColor = colors.background,
}: {
  children: ReactNode;
  scroll?: boolean;
  backgroundColor?: string;
}) {
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor }]} edges={["top", "left", "right"]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </SafeAreaView>
  );
}

export function Eyebrow({ children, color = colors.green }: { children: ReactNode; color?: string }) {
  return <Text style={[styles.eyebrow, { color }]}>{children}</Text>;
}

export function SectionHeading({
  title,
  action,
}: {
  title: string;
  action?: string;
}) {
  return (
    <View style={styles.sectionHeading}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? <Text style={styles.sectionAction}>{action}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 28 },
  brand: { flexDirection: "row", alignItems: "center", gap: 9 },
  brandIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  brandIconInverse: { backgroundColor: colors.lime },
  brandName: { color: colors.ink, fontSize: 23, fontWeight: "800", letterSpacing: -1 },
  brandNameInverse: { color: "#FFFFFF" },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase" },
  sectionHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: "700" },
  sectionAction: { color: colors.green, fontSize: 13, fontWeight: "700" },
});
