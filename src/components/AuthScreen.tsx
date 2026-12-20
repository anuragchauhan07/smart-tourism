import { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActionButton } from "./ActionButton";
import { AppIcon, BrandMark, colors, Eyebrow, Page } from "./Design";
import {
  getImageContentType,
  requireSupabase,
  uploadPrivateFile,
} from "../lib/supabase";

type AuthMode = "login" | "register";

export function AuthScreen({ mode }: { mode: AuthMode }) {
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [proofImage, setProofImage] = useState<{
    uri: string;
    mimeType?: string;
    fileName?: string | null;
    base64?: string | null;
  } | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function chooseProof() {
    setError("");
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      setProofImage({
        uri: asset.uri,
        mimeType: asset.mimeType,
        fileName: asset.fileName,
        base64: asset.base64,
      });
    }
  }

  async function submit() {
    setError("");
    setMessage("");
    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid email address to continue.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    if (isRegister && name.trim().length < 2) {
      setError("Add your name so we know what to call you.");
      return;
    }
    if (isRegister && !proofImage) {
      setError("Select an image of a government-issued ID to submit for verification.");
      return;
    }

    setBusy(true);
    try {
      const client = requireSupabase();
      if (isRegister) {
        const { data, error: signUpError } = await client.auth.signUp({
          email: trimmedEmail,
          password,
          options: { data: { full_name: name.trim() } },
        });
        if (signUpError) throw signUpError;
        if (!data.user) throw new Error("Account creation did not return a user. Please try again.");
        if (!data.session) {
          setMessage(
            "Check your email to confirm your account. Then sign in and upload your ID from Profile to finish verification.",
          );
          return;
        }
        const proofContentType = getImageContentType(proofImage!.mimeType, proofImage!.fileName);
        const proofPath = await uploadPrivateFile(
          "id-proofs",
          data.user.id,
          proofImage!.uri,
          "jpg",
          proofContentType,
          proofImage!.base64,
        );
        const { error: updateError } = await client
          .from("profiles")
          .update({ id_proof_path: proofPath })
          .eq("id", data.user.id);
        if (updateError) throw updateError;
      } else {
        const { error: signInError } = await client.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInError) throw signInError;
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
              ? "Create your account and submit an ID image for manual verification."
              : "Sign in with the email and password linked to your Safar account."}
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
              placeholder="you@example.com"
              placeholderTextColor="#A0AAA5"
              returnKeyType="next"
              style={styles.input}
              value={email}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              autoCapitalize="none"
              autoComplete={isRegister ? "new-password" : "current-password"}
              onChangeText={setPassword}
              onSubmitEditing={submit}
              placeholder={isRegister ? "At least 8 characters" : "Your password"}
              placeholderTextColor="#A0AAA5"
              returnKeyType="done"
              secureTextEntry
              style={styles.input}
              value={password}
            />
          </View>
          {isRegister ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Government ID image</Text>
              <Text style={styles.helpText}>Driving licence, passport, or other valid photo ID.</Text>
              <Pressable accessibilityRole="button" onPress={chooseProof} style={styles.proofButton}>
                {proofImage ? (
                  <Image source={{ uri: proofImage.uri }} style={styles.proofPreview} />
                ) : (
                  <AppIcon name="pin" color={colors.green} size={20} />
                )}
                <Text style={styles.proofText}>{proofImage ? "ID image selected" : "Choose ID image"}</Text>
                <AppIcon name="chevron" color={colors.green} size={18} />
              </Pressable>
              <Text style={styles.helpText}>Stored privately. Only authorized administrators can view it.</Text>
            </View>
          ) : null}

          {message ? <Text accessibilityRole="alert" style={styles.success}>{message}</Text> : null}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <ActionButton
            disabled={busy}
            onPress={submit}
            title={busy ? "One moment..." : isRegister ? "Create my account" : "Sign in"}
          />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            {isRegister ? "Already have an account?" : "New to Safar?"}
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
  intro: { marginTop: 34, marginBottom: 26 },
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
  form: { gap: 16 },
  fieldGroup: { gap: 8 },
  label: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  helpText: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  input: {
    minHeight: 54,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    color: colors.ink,
    fontSize: 15,
  },
  proofButton: {
    minHeight: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  proofPreview: { width: 42, height: 42, borderRadius: 9 },
  proofText: { flex: 1, color: colors.ink, fontSize: 14, fontWeight: "600" },
  success: { color: colors.green, fontSize: 13, lineHeight: 19 },
  error: { color: colors.red, fontSize: 13, lineHeight: 19 },
  footer: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 22, marginBottom: 18 },
  footerText: { color: colors.muted, fontSize: 13 },
  link: { color: colors.green, fontWeight: "700", fontSize: 13 },
});
