import { Tabs } from "expo-router";
import { AppIcon, colors } from "../../components/Design";

const tabIcons = {
  home: "home",
  alerts: "bell",
  safety: "shield",
  discover: "compass",
} as const;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: "#9AA59F",
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700", marginBottom: 3 },
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopColor: colors.line,
          paddingTop: 7,
          height: 62,
          elevation: 0,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{ title: "Home", tabBarIcon: ({ color }) => <AppIcon name={tabIcons.home} color={String(color)} size={21} /> }}
      />
      <Tabs.Screen
        name="alerts"
        options={{ title: "Alerts", tabBarIcon: ({ color }) => <AppIcon name={tabIcons.alerts} color={String(color)} size={21} /> }}
      />
      <Tabs.Screen
        name="safety"
        options={{ title: "Safety", tabBarIcon: ({ color }) => <AppIcon name={tabIcons.safety} color={String(color)} size={21} /> }}
      />
      <Tabs.Screen
        name="discover"
        options={{ title: "Discover", tabBarIcon: ({ color }) => <AppIcon name={tabIcons.discover} color={String(color)} size={21} /> }}
      />
    </Tabs>
  );
}
