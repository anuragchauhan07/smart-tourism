import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActionButton } from "./ActionButton";
import { AppIcon, BrandMark, colors, Eyebrow, Page } from "./Design";
import { registerLocalProfile, signInLocalProfile } from "../lib/local-auth";

type AuthMode = "login" | "register";

export function AuthScreen({ mode }: { mode: AuthMode }) {
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Enter a valid email address to continue.");
      return;
    }
    if (isRegister && name.trim().length < 2) {
      setError("Add your name so we know what to call you.");
      return;
    }

    setBusy(true);
    try {
      if (isRegister) {
        await registerLocalProfile(name, trimmedEmail);
      } else {
        await signInLocalProfile(trimmedEmail);
      }
      router.replace("/(tabs)/home");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.container}
      >
        <View style={styles.top}>
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
            <AppIcon name="back" color={colors.ink} size={20} />
          </Pressable>
          <BrandMark />
        </View>

        <View style={styles.intro}>
          <View style={styles.iconBadge}>
            <AppIcon name={isRegister ? "sparkles" : "leaf"} size={22} />
          </View>
          <Eyebrow>{isRegister ? "Your safer journey starts here" : "Welcome back"}</Eyebrow>
          <Text style={styles.title}>
            {isRegister ? "Let’s get you\ntravel-ready." : "Good to see\nyou again."}
          </Text>
          <Text style={styles.subtitle}>
            {isRegister
              ? "Create a local profile to keep your travel safety details close."
              : "Sign in with the email you used to create your profile on this device."}
          </Text>
        </View>

        <View style={styles.form}>
          {isRegister ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Your name</Text>
              <TextInput
                autoCapitalize="words"
                autoComplete="name"
                onChangeText={setName}
                placeholder="e.g. Alex Morgan"
                placeholderTextColor="#A0AAA5"
                returnKeyType="next"
                style={styles.input}
                value={name}
              />
            </View>
          ) : null}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email address</Text>
            <TextInput
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              onChangeText={setEmail}
              onSubmitEditing={submit}
              placeholder="you@example.com"
              placeholderTextColor="#A0AAA5"
              returnKeyType="done"
              style={styles.input}
              value={email}
            />
          </View>

          <View style={styles.note}>
            <AppIcon name="shield" size={17} />
            <Text style={styles.noteText}>Demo mode: your profile is saved only on this device.</Text>
          </View>

          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <ActionButton
            disabled={busy}
            onPress={submit}
            title={busy ? "One moment..." : isRegister ? "Create my profile" : "Continue"}
          />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            {isRegister ? "Already set up on this device?" : "New to Safar?"}
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.replace(isRegister ? "/login" : "/register")}
          >
            <Text style={styles.link}>{isRegister ? " Sign in" : " Create an account"}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Page>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 25, paddingTop: 16 },
  top: { flexDirection: "row", alignItems: "center", gap: 16 },
  back: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  intro: { marginTop: 38, marginBottom: 29 },
  iconBadge: {
    width: 48,
    height: 48,
    backgroundColor: colors.paleGreen,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 22,
  },
  title: { color: colors.ink, fontSize: 35, lineHeight: 39, fontWeight: "800", letterSpacing: -1.2, marginTop: 12 },
  subtitle: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: 12, maxWidth: 330 },
  form: { gap: 17 },
  fieldGroup: { gap: 9 },
  label: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  input: {
    minHeight: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    color: colors.ink,
    fontSize: 15,
  },
  note: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 2 },
  noteText: { flex: 1, color: colors.muted, fontSize: 12, lineHeight: 18 },
  error: { color: colors.red, fontSize: 13, lineHeight: 19 },
  footer: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 25, marginBottom: 18 },
  footerText: { color: colors.muted, fontSize: 13 },
  link: { color: colors.green, fontWeight: "700", fontSize: 13 },
});
