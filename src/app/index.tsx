import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppIcon, BrandMark, colors, Eyebrow, Page } from "../components/Design";
import { ActionButton } from "../components/ActionButton";
import { supabase } from "../lib/supabase";

export default function WelcomeScreen() {
  useEffect(() => {
    let active = true;
    supabase?.auth.getSession()
      .then(({ data, error }) => {
        if (error) console.error("Could not restore the Safar session.", error);
        if (active && data.session) router.replace("/(tabs)/home");
      })
      .catch((error: unknown) => {
        console.error("Could not load the saved Safar profile.", error);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <Page backgroundColor={colors.darkGreen}>
      <StatusBar style="light" />
      <View style={styles.container}>
        <View style={styles.top}>
          <BrandMark inverse />
          <View style={styles.aiPill}>
            <AppIcon name="sparkles" color={colors.lime} size={13} />
            <Text style={styles.aiText}>AI FOR SAFER TRAVEL</Text>
          </View>
        </View>

        <View style={styles.art}>
          <View style={styles.orbit} />
          <View style={styles.sun} />
          <View style={styles.mountainBack} />
          <View style={styles.mountainFront} />
          <View style={styles.path} />
          <View style={styles.artBadge}>
            <AppIcon name="shield" color="#FFFFFF" size={19} />
            <Text style={styles.artBadgeText}>You’re in the know</Text>
          </View>
          <View style={styles.artCaption}>
            <AppIcon name="pin" color="#FFFFFF" size={15} />
            <Text style={styles.artCaptionText}>ADVENTURE, WITH A SAFETY NET</Text>
          </View>
        </View>

        <View style={styles.copy}>
          <Eyebrow color={colors.lime}>Explore with confidence</Eyebrow>
          <Text style={styles.title}>Travel freely.{`\n`}Stay one step ahead.</Text>
          <Text style={styles.description}>
            Smart, timely travel guidance to help you feel prepared wherever the road takes you.
          </Text>
        </View>

        <View style={styles.actions}>
          <ActionButton title="Get started" onPress={() => router.push("/register")} variant="light" />
          <Pressable accessibilityRole="link" onPress={() => router.push("/login")} style={styles.signIn}>
            <Text style={styles.signInText}>I already have an account</Text>
            <AppIcon name="arrow" color={colors.lime} size={17} />
          </Pressable>
        </View>
        <Text style={styles.disclaimer}>SAFAR • TRAVEL SMARTER, FEEL SAFER</Text>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 25, paddingTop: 15, paddingBottom: 18 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  aiPill: {
    borderWidth: 1,
    borderColor: "#41685B",
    borderRadius: 30,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  aiText: { color: "#D6E4DB", fontSize: 9, fontWeight: "800", letterSpacing: 0.7 },
  art: {
    height: 228,
    marginTop: 23,
    marginBottom: 27,
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: "#215B48",
  },
  orbit: { position: "absolute", width: 230, height: 230, borderRadius: 115, borderWidth: 1, borderColor: "#73A07D", top: -80, left: 87 },
  sun: { position: "absolute", backgroundColor: colors.lime, width: 61, height: 61, borderRadius: 31, top: 28, right: 51 },
  mountainBack: {
    position: "absolute",
    width: 250,
    height: 160,
    backgroundColor: "#689978",
    borderRadius: 30,
    transform: [{ rotate: "42deg" }],
    left: -38,
    bottom: -96,
  },
  mountainFront: {
    position: "absolute",
    width: 230,
    height: 170,
    backgroundColor: "#A6C998",
    borderRadius: 31,
    transform: [{ rotate: "-38deg" }],
    right: -48,
    bottom: -125,
  },
  path: {
    position: "absolute",
    height: 120,
    width: 65,
    borderRadius: 50,
    borderWidth: 15,
    borderColor: "#F6E8C7",
    borderBottomColor: "transparent",
    borderLeftColor: "transparent",
    transform: [{ rotate: "38deg" }],
    bottom: -61,
    left: 145,
  },
  artBadge: {
    position: "absolute",
    left: 16,
    top: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF24",
    borderRadius: 15,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  artBadgeText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  artCaption: { position: "absolute", left: 17, bottom: 17, flexDirection: "row", alignItems: "center", gap: 7 },
  artCaptionText: { color: "#FFFFFF", fontSize: 9, fontWeight: "800", letterSpacing: 1.1 },
  copy: { gap: 11 },
  title: { color: "#FFFFFF", fontSize: 38, lineHeight: 43, fontWeight: "800", letterSpacing: -1.4 },
  description: { color: "#D3E1D9", fontSize: 14, lineHeight: 22, maxWidth: 340 },
  actions: { gap: 8, marginTop: "auto", paddingTop: 22 },
  signIn: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  signInText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  disclaimer: { textAlign: "center", color: "#86A498", fontSize: 9, letterSpacing: 1.3, marginTop: 10 },
});
