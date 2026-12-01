import { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  AppIcon,
  BrandMark,
  colors,
  Eyebrow,
  Page,
  SectionHeading,
} from "./Design";
import {
  getCurrentUser,
  signOutLocalProfile,
  type LocalProfile,
} from "../lib/local-auth";

type DashboardTab = "home" | "alerts" | "safety" | "discover";

export function TravelDashboard({ tab }: { tab: DashboardTab }) {
  switch (tab) {
    case "home":
      return <HomeDashboard />;
    case "alerts":
      return <AlertsDashboard />;
    case "safety":
      return <SafetyDashboard />;
    case "discover":
      return <DiscoverDashboard />;
  }
}

function useProfile() {
  const [profile, setProfile] = useState<LocalProfile | null>(null);

  useEffect(() => {
    getCurrentUser()
      .then(setProfile)
      .catch((error: unknown) => console.error("Could not load the saved Safar profile.", error));
  }, []);

  return profile;
}

function Header({ profile }: { profile: LocalProfile | null }) {
  async function signOut() {
    try {
      await signOutLocalProfile();
      router.replace("/");
    } catch (error) {
      console.error("Could not sign out of the local Safar profile.", error);
      Alert.alert("Could not sign out", "Please try again in a moment.");
    }
  }

  return (
    <View style={styles.header}>
      <BrandMark />
      <Pressable
        accessibilityLabel={`Sign out${profile ? ` ${profile.name}` : ""}`}
        accessibilityRole="button"
        onPress={signOut}
        style={styles.avatar}
      >
        <Text style={styles.avatarText}>{profile?.name.charAt(0).toUpperCase() ?? "S"}</Text>
      </Pressable>
    </View>
  );
}

function HomeDashboard() {
  const profile = useProfile();
  const firstName = profile?.name.split(" ")[0] ?? "traveler";

  return (
    <Page>
      <View style={styles.page}>
        <Header profile={profile} />
        <View style={styles.greeting}>
          <Text style={styles.greetingTitle}>Hey, {firstName} <Text style={styles.wave}>✦</Text></Text>
          <Text style={styles.subtitle}>Ready for the road ahead?</Text>
        </View>

        <View style={styles.statusCard}>
          <View style={styles.statusTop}>
            <View style={styles.liveLabel}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>LOCAL TRAVEL SNAPSHOT</Text>
            </View>
            <AppIcon name="sparkles" color={colors.lime} size={19} />
          </View>
          <Text style={styles.statusTitle}>Your surroundings{`\n`}look calm.</Text>
          <Text style={styles.statusDescription}>No sample advisories for your selected area.</Text>
          <View style={styles.statusBottom}>
            <View style={styles.location}>
              <AppIcon name="pin" color="#C8DFD2" size={15} />
              <Text style={styles.locationText}>Kathmandu, Nepal</Text>
            </View>
            <View style={styles.weather}>
              <AppIcon name="sun" color={colors.lime} size={17} />
              <Text style={styles.weatherText}>24°</Text>
            </View>
          </View>
        </View>

        <View style={styles.notice}>
          <View style={styles.noticeIcon}>
            <AppIcon name="sparkles" color={colors.green} size={18} />
          </View>
          <View style={styles.noticeCopy}>
            <Text style={styles.noticeTitle}>Your AI travel brief</Text>
            <Text style={styles.noticeText}>A little preparation goes a long way. Check local guidance before heading out.</Text>
          </View>
          <AppIcon name="chevron" color={colors.green} size={18} />
        </View>

        <SectionHeading title="Your safety kit" action="View all" />
        <View style={styles.safetyGrid}>
          <QuickCard icon="shield" title="Travel checklist" detail="3 simple steps" tint="#E4F2E9" />
          <QuickCard icon="bell" title="Local alerts" detail="Stay informed" tint="#FFF0E5" />
        </View>

        <View style={styles.demoNote}>
          <Text style={styles.demoNoteText}>Sample information for preview only · Always follow local authorities.</Text>
        </View>
      </View>
    </Page>
  );
}

function QuickCard({
  icon,
  title,
  detail,
  tint,
}: {
  icon: "shield" | "bell";
  title: string;
  detail: string;
  tint: string;
}) {
  return (
    <View style={styles.quickCard}>
      <View style={[styles.quickIcon, { backgroundColor: tint }]}>
        <AppIcon name={icon} size={19} />
      </View>
      <Text style={styles.quickTitle}>{title}</Text>
      <Text style={styles.quickDetail}>{detail}</Text>
    </View>
  );
}

function AlertsDashboard() {
  return (
    <Page>
      <View style={styles.page}>
        <Header profile={useProfile()} />
        <Eyebrow>Stay in the know</Eyebrow>
        <Text style={styles.pageTitle}>Travel alerts</Text>
        <Text style={styles.subtitle}>Helpful updates for a more prepared journey.</Text>

        <View style={styles.alertSummary}>
          <View style={styles.alertSummaryIcon}>
            <AppIcon name="check" color="#FFFFFF" size={21} />
          </View>
          <View style={styles.alertSummaryCopy}>
            <Text style={styles.alertSummaryTitle}>No active alerts</Text>
            <Text style={styles.alertSummaryText}>You’re all caught up around Kathmandu.</Text>
          </View>
        </View>

        <SectionHeading title="Recent updates" />
        <AlertCard
          icon="sun"
          title="A bright day to explore"
          description="Clear skies are in the forecast. Carry water and sun protection on longer walks."
          category="WEATHER"
          time="Today · 8:30 AM"
          tint="#FFF0E5"
        />
        <AlertCard
          icon="pin"
          title="Plan ahead for busy streets"
          description="Expect extra traffic around popular city landmarks during peak visiting hours."
          category="LOCAL TIP"
          time="Yesterday · 4:15 PM"
          tint="#E8F0FB"
        />
        <View style={styles.demoNote}>
          <Text style={styles.demoNoteText}>These are sample updates — Safar is not connected to a live alert feed yet.</Text>
        </View>
      </View>
    </Page>
  );
}

function AlertCard({
  icon,
  title,
  description,
  category,
  time,
  tint,
}: {
  icon: "sun" | "pin";
  title: string;
  description: string;
  category: string;
  time: string;
  tint: string;
}) {
  return (
    <View style={styles.alertCard}>
      <View style={[styles.alertIcon, { backgroundColor: tint }]}>
        <AppIcon name={icon} size={19} />
      </View>
      <View style={styles.alertBody}>
        <Text style={styles.alertCategory}>{category}</Text>
        <Text style={styles.alertTitle}>{title}</Text>
        <Text style={styles.alertDescription}>{description}</Text>
        <Text style={styles.alertTime}>{time}</Text>
      </View>
    </View>
  );
}

function SafetyDashboard() {
  const [checked, setChecked] = useState([true, false, false]);
  const checklist = [
    "Share your itinerary with someone you trust",
    "Keep emergency contacts easy to find",
    "Check local guidance before you set off",
  ];

  function toggleStep(index: number) {
    setChecked((items) => items.map((done, itemIndex) => (itemIndex === index ? !done : done)));
  }

  return (
    <Page>
      <View style={styles.page}>
        <Header profile={useProfile()} />
        <Eyebrow>A little prep, a lot more peace</Eyebrow>
        <Text style={styles.pageTitle}>Your safety kit</Text>
        <Text style={styles.subtitle}>Small steps to help make every trip feel more considered.</Text>

        <View style={styles.checklistCard}>
          <View style={styles.checklistHeading}>
            <View>
              <Text style={styles.checklistTitle}>Before you go</Text>
              <Text style={styles.checklistSubtitle}>{checked.filter(Boolean).length} of {checklist.length} complete</Text>
            </View>
            <View style={styles.progressRing}>
              <Text style={styles.progressText}>{Math.round((checked.filter(Boolean).length / checklist.length) * 100)}%</Text>
            </View>
          </View>
          {checklist.map((item, index) => (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: checked[index] }}
              key={item}
              onPress={() => toggleStep(index)}
              style={styles.checklistItem}
            >
              <View style={[styles.checkbox, checked[index] && styles.checkboxChecked]}>
                {checked[index] ? <AppIcon name="check" color="#FFFFFF" size={13} /> : null}
              </View>
              <Text style={[styles.checklistText, checked[index] && styles.checklistDone]}>{item}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.emergencyCard}>
          <View style={styles.emergencyIcon}>
            <AppIcon name="shield" color="#FFFFFF" size={22} />
          </View>
          <Text style={styles.emergencyTitle}>Need help in an emergency?</Text>
          <Text style={styles.emergencyText}>Find official local support and emergency contacts before your trip.</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              Alert.alert(
                "Emergency contacts",
                "This demo is not connected to emergency services. Check official local resources for current contact details.",
                [{ text: "Got it" }],
              )
            }
            style={styles.emergencyButton}
          >
            <Text style={styles.emergencyButtonText}>View safety info</Text>
            <AppIcon name="arrow" color="#FFFFFF" size={17} />
          </Pressable>
        </View>

        <Text style={styles.demoNoteText}>For urgent help, contact local emergency services directly.</Text>
      </View>
    </Page>
  );
}

function DiscoverDashboard() {
  const [savedPlaces, setSavedPlaces] = useState<string[]>([]);
  const destinations = [
    { name: "Pokhara", detail: "Lakeside calm & mountain views", tag: "NATURE", color: "#DCEFEA", icon: "sun" as const },
    { name: "Bhaktapur", detail: "Heritage streets & local craft", tag: "CULTURE", color: "#F8E8D8", icon: "pin" as const },
    { name: "Nagarkot", detail: "A peaceful sunrise escape", tag: "GETAWAY", color: "#E9E8F6", icon: "compass" as const },
  ];

  function toggleSaved(name: string) {
    setSavedPlaces((places) => places.includes(name) ? places.filter((place) => place !== name) : [...places, name]);
  }

  return (
    <Page>
      <View style={styles.page}>
        <Header profile={useProfile()} />
        <Eyebrow>Find your next favorite</Eyebrow>
        <Text style={styles.pageTitle}>Explore mindfully</Text>
        <Text style={styles.subtitle}>Thoughtful ideas for your next Nepal adventure.</Text>

        <View style={styles.exploreBanner}>
          <View style={styles.exploreBannerText}>
            <Text style={styles.exploreKicker}>A GOOD PLACE TO START</Text>
            <Text style={styles.exploreTitle}>Take the scenic route.</Text>
            <Text style={styles.exploreSubtitle}>Slow down, look around, and make room for the unexpected.</Text>
          </View>
          <View style={styles.compassArt}>
            <AppIcon name="compass" color="#FFFFFF" size={31} />
          </View>
        </View>

        <SectionHeading title="Made for your kind of trip" action="See all" />
        {destinations.map((destination) => {
          const isSaved = savedPlaces.includes(destination.name);
          return (
            <View key={destination.name} style={styles.destinationCard}>
              <View style={[styles.destinationArt, { backgroundColor: destination.color }]}>
                <AppIcon name={destination.icon} color={colors.green} size={26} />
              </View>
              <View style={styles.destinationCopy}>
                <Text style={styles.destinationTag}>{destination.tag}</Text>
                <Text style={styles.destinationName}>{destination.name}</Text>
                <Text style={styles.destinationDetail}>{destination.detail}</Text>
              </View>
              <Pressable
                accessibilityLabel={`${isSaved ? "Remove" : "Save"} ${destination.name}`}
                accessibilityRole="button"
                onPress={() => toggleSaved(destination.name)}
                style={[styles.saveButton, isSaved && styles.saveButtonActive]}
              >
                <AppIcon name={isSaved ? "check" : "arrow"} color={isSaved ? "#FFFFFF" : colors.green} size={17} />
              </Pressable>
            </View>
          );
        })}
        <Text style={styles.demoNoteText}>Inspiration only. Check current travel guidance before visiting.</Text>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 8 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 26 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paleGreen,
  },
  avatarText: { color: colors.green, fontWeight: "800", fontSize: 16 },
  greeting: { marginBottom: 18 },
  greetingTitle: { color: colors.ink, fontSize: 25, fontWeight: "800", letterSpacing: -0.5 },
  wave: { color: colors.orange, fontSize: 22 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 5, marginBottom: 19 },
  statusCard: {
    backgroundColor: colors.darkGreen,
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    overflow: "hidden",
  },
  statusTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  liveLabel: { flexDirection: "row", alignItems: "center", gap: 7 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lime },
  liveText: { color: "#B9D2C5", fontSize: 9, fontWeight: "800", letterSpacing: 0.9 },
  statusTitle: { color: "#FFFFFF", fontSize: 25, lineHeight: 29, fontWeight: "800", marginTop: 17, letterSpacing: -0.5 },
  statusDescription: { color: "#CADBD2", fontSize: 12, marginTop: 6 },
  statusBottom: { marginTop: 19, paddingTop: 13, borderTopWidth: 1, borderTopColor: "#FFFFFF28", flexDirection: "row", justifyContent: "space-between" },
  location: { flexDirection: "row", alignItems: "center", gap: 6 },
  locationText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  weather: { flexDirection: "row", alignItems: "center", gap: 5 },
  weatherText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  notice: {
    backgroundColor: colors.paleGreen,
    borderRadius: 19,
    padding: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    marginBottom: 24,
  },
  noticeIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: "#FFFFFF", justifyContent: "center", alignItems: "center" },
  noticeCopy: { flex: 1 },
  noticeTitle: { color: colors.ink, fontSize: 13, fontWeight: "700", marginBottom: 3 },
  noticeText: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  safetyGrid: { flexDirection: "row", gap: 12 },
  quickCard: { flex: 1, borderRadius: 20, backgroundColor: "#FFFFFF", borderColor: colors.line, borderWidth: 1, padding: 14 },
  quickIcon: { width: 36, height: 36, borderRadius: 12, justifyContent: "center", alignItems: "center", marginBottom: 12 },
  quickTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  quickDetail: { color: colors.muted, fontSize: 11, marginTop: 4 },
  demoNote: { backgroundColor: "#EDF0ED", borderRadius: 12, padding: 10, marginTop: 16 },
  demoNoteText: { color: colors.muted, fontSize: 10, lineHeight: 15, textAlign: "center", marginTop: 15 },
  pageTitle: { color: colors.ink, fontSize: 31, fontWeight: "800", letterSpacing: -1, marginTop: 9 },
  alertSummary: {
    padding: 17,
    borderRadius: 19,
    backgroundColor: colors.darkGreen,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    marginBottom: 27,
  },
  alertSummaryIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: "#3F806A", justifyContent: "center", alignItems: "center" },
  alertSummaryCopy: { flex: 1 },
  alertSummaryTitle: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  alertSummaryText: { color: "#D0DED7", fontSize: 11, marginTop: 4 },
  alertCard: { backgroundColor: "#FFFFFF", borderRadius: 19, borderWidth: 1, borderColor: colors.line, padding: 15, flexDirection: "row", gap: 13, marginBottom: 12 },
  alertIcon: { width: 40, height: 40, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  alertBody: { flex: 1 },
  alertCategory: { color: colors.green, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  alertTitle: { color: colors.ink, fontSize: 15, fontWeight: "700", marginTop: 5 },
  alertDescription: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 5 },
  alertTime: { color: "#9AA59F", fontSize: 10, marginTop: 10 },
  checklistCard: { backgroundColor: "#FFFFFF", padding: 18, borderRadius: 21, borderWidth: 1, borderColor: colors.line, marginTop: 2 },
  checklistHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  checklistTitle: { color: colors.ink, fontSize: 17, fontWeight: "700" },
  checklistSubtitle: { color: colors.muted, fontSize: 11, marginTop: 4 },
  progressRing: { height: 44, width: 44, borderRadius: 22, backgroundColor: colors.paleGreen, justifyContent: "center", alignItems: "center" },
  progressText: { color: colors.green, fontSize: 11, fontWeight: "800" },
  checklistItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: "#F0F2F0" },
  checkbox: { width: 21, height: 21, borderRadius: 7, borderColor: "#CBD4CE", borderWidth: 1.5, justifyContent: "center", alignItems: "center" },
  checkboxChecked: { backgroundColor: colors.green, borderColor: colors.green },
  checklistText: { flex: 1, color: colors.ink, fontSize: 12, lineHeight: 18 },
  checklistDone: { color: colors.muted, textDecorationLine: "line-through" },
  emergencyCard: { backgroundColor: "#FFF2ED", borderRadius: 21, padding: 18, marginTop: 18 },
  emergencyIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: colors.red, justifyContent: "center", alignItems: "center" },
  emergencyTitle: { color: colors.ink, fontSize: 16, fontWeight: "700", marginTop: 14 },
  emergencyText: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 6 },
  emergencyButton: { backgroundColor: colors.red, minHeight: 45, borderRadius: 14, paddingHorizontal: 14, marginTop: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  emergencyButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  exploreBanner: { backgroundColor: colors.darkGreen, minHeight: 164, borderRadius: 23, padding: 18, marginBottom: 25, flexDirection: "row", alignItems: "center", overflow: "hidden" },
  exploreBannerText: { flex: 1, paddingRight: 6 },
  exploreKicker: { color: colors.lime, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  exploreTitle: { color: "#FFFFFF", fontSize: 21, lineHeight: 26, fontWeight: "800", marginTop: 10 },
  exploreSubtitle: { color: "#D0DED7", fontSize: 11, lineHeight: 16, marginTop: 6 },
  compassArt: { backgroundColor: "#FFFFFF20", width: 54, height: 54, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  destinationCard: { backgroundColor: "#FFFFFF", borderRadius: 18, borderColor: colors.line, borderWidth: 1, padding: 11, marginBottom: 11, flexDirection: "row", alignItems: "center", gap: 12 },
  destinationArt: { width: 57, height: 62, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  destinationCopy: { flex: 1 },
  destinationTag: { color: colors.green, fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  destinationName: { color: colors.ink, fontSize: 15, fontWeight: "700", marginTop: 3 },
  destinationDetail: { color: colors.muted, fontSize: 10, marginTop: 3 },
  saveButton: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.paleGreen, justifyContent: "center", alignItems: "center" },
  saveButtonActive: { backgroundColor: colors.green },
});
