import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { router, useFocusEffect } from "expo-router";
import {
  AppIcon,
  BrandMark,
  colors,
  Eyebrow,
  Page,
  SectionHeading,
} from "./Design";
import {
  isSupabaseConfigured,
  getImageContentType,
  requireSupabase,
  supabase,
  type TravelerProfile,
  uploadPrivateFile,
} from "../lib/supabase";

type DashboardTab = "home" | "alerts" | "safety" | "discover";
type TripAnswer = { question: string; answer: string };
type TripPlace = { name: string; why: string };
type TripPlan = {
  title: string;
  summary: string;
  places: TripPlace[];
  checklist: string[];
  tips: string[];
};
type TripQuestion = { question: string; options: string[] };
type AlertItem = {
  id: string;
  title: string;
  body: string;
  severity: "info" | "warning" | "urgent";
  created_at: string;
};

const firstQuestion: TripQuestion = {
  question: "What kind of pace feels right for this trip?",
  options: ["Relaxed, with plenty of downtime", "A balanced mix", "See as much as possible"],
};

export function TravelDashboard({ tab }: { tab: DashboardTab }) {
  switch (tab) {
    case "home":
      return <ItineraryScreen />;
    case "alerts":
      return <AlertsScreen />;
    case "safety":
      return <SosScreen />;
    case "discover":
      return <ProfileScreen />;
  }
}

function useProfile() {
  const [profile, setProfile] = useState<TravelerProfile | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState(
    isSupabaseConfigured ? "" : "Set the Supabase environment variables to connect Safar.",
  );

  const refresh = useCallback(async () => {
    if (!supabase) return;
    try {
      const client = supabase;
      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError) throw userError;
      setError("");
      if (!user) {
        setProfile(null);
        router.replace("/login");
        return;
      }
      const { data, error: profileError } = await client
        .from("profiles")
        .select("id, full_name, email, role, verification_status, id_proof_path")
        .eq("id", user.id)
        .maybeSingle();
      if (profileError) throw profileError;
      setProfile(
        data
          ? (data as TravelerProfile)
          : {
              id: user.id,
              full_name: String(user.user_metadata.full_name ?? ""),
              email: user.email ?? "",
              role: "traveler",
              verification_status: "pending",
              id_proof_path: null,
            },
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (supabase) void refresh();
    }, [refresh]),
  );

  return { profile, loading, error, refresh };
}

function Header({ profile }: { profile: TravelerProfile | null }) {
  async function signOut() {
    try {
      const { error } = await requireSupabase().auth.signOut();
      if (error) throw error;
      router.replace("/");
    } catch (caught) {
      Alert.alert("Could not sign out", caught instanceof Error ? caught.message : "Please try again.");
    }
  }

  return (
    <View style={styles.header}>
      <BrandMark />
      <Pressable
        accessibilityLabel={`Sign out${profile ? ` ${profile.full_name}` : ""}`}
        accessibilityRole="button"
        onPress={signOut}
        style={styles.avatar}
      >
        <Text style={styles.avatarText}>{profile?.full_name.charAt(0).toUpperCase() ?? "S"}</Text>
      </Pressable>
    </View>
  );
}

function ItineraryScreen() {
  const { profile, error: profileError } = useProfile();
  const [start, setStart] = useState("");
  const [destination, setDestination] = useState("");
  const [question, setQuestion] = useState<TripQuestion>(firstQuestion);
  const [selected, setSelected] = useState("");
  const [answers, setAnswers] = useState<TripAnswer[]>([]);
  const [questionnaireStarted, setQuestionnaireStarted] = useState(false);
  const [plan, setPlan] = useState<TripPlan | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [checked, setChecked] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<{ id: string; destination: string; created_at: string }[]>([]);

  const loadHistory = useCallback(async () => {
    try {
      const client = requireSupabase();
      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError) throw userError;
      if (!user) return;
      const { data, error: queryError } = await client
        .from("itineraries")
        .select("id, destination, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(3);
      if (queryError) throw queryError;
      setHistory((data ?? []) as typeof history);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load saved trips.");
    }
  }, []);

  useEffect(() => {
    // Saved itineraries are loaded from Supabase when this screen mounts.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (supabase) void loadHistory();
  }, [loadHistory]);

  async function askAssistant(action: "next_question" | "build_itinerary", nextAnswers: TripAnswer[]) {
    const { data, error: functionError } = await requireSupabase().functions.invoke<TripQuestion | TripPlan>(
      "itinerary-assistant",
      { body: { action, start, destination, answers: nextAnswers } },
    );
    if (functionError) {
      let details = "";
      if (functionError.context instanceof Response) {
        try {
          const responseBody: unknown = await functionError.context.clone().json();
          if (
            typeof responseBody === "object" &&
            responseBody !== null &&
            "error" in responseBody &&
            typeof responseBody.error === "string"
          ) {
            details = responseBody.error;
          }
        } catch {
          details = "";
        }
      }
      throw new Error(details || functionError.message);
    }
    if (!data || typeof data !== "object") throw new Error("The itinerary assistant returned no response.");
    return data;
  }

  async function savePlan(result: TripPlan, savedAnswers: TripAnswer[]) {
    const client = requireSupabase();
    const { data: { user }, error: userError } = await client.auth.getUser();
    if (userError) throw userError;
    if (!user) throw new Error("Sign in again before saving this trip.");
    const { data, error: saveError } = await client
      .from("itineraries")
      .insert({
        user_id: user.id,
        start_location: start.trim(),
        destination: destination.trim(),
        answers: savedAnswers,
        plan: result,
      })
      .select("id")
      .single();
    if (saveError) throw saveError;
    setPlanId(data.id);
    setPlan(result);
    setChecked([]);
    await loadHistory();
  }

  function startQuestionnaire() {
    if (!start.trim() || !destination.trim()) {
      setError("Enter both a starting point and a destination.");
      return;
    }
    setError("");
    setAnswers([]);
    setPlan(null);
    setPlanId(null);
    setSelected("");
    setQuestion(firstQuestion);
    setQuestionnaireStarted(true);
  }

  async function submitAnswer() {
    if (!selected) {
      setError("Choose one option to continue.");
      return;
    }
    const nextAnswers = [...answers, { question: question.question, answer: selected }];
    setAnswers(nextAnswers);
    setSelected("");
    setBusy(true);
    setError("");
    try {
      if (nextAnswers.length < 3) {
        const next = await askAssistant("next_question", nextAnswers);
        if (!("question" in next) || !Array.isArray(next.options) || !next.options.length) {
          throw new Error("The itinerary assistant returned an invalid question.");
        }
        setQuestion(next);
      } else {
        const generated = await askAssistant("build_itinerary", nextAnswers);
        if (!("places" in generated) || !Array.isArray(generated.places) || !Array.isArray(generated.checklist)) {
          throw new Error("The itinerary assistant returned an incomplete trip plan.");
        }
        await savePlan(generated, nextAnswers);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not continue itinerary planning.");
      setAnswers(nextAnswers.slice(0, -1));
      setSelected(selected);
    } finally {
      setBusy(false);
    }
  }

  async function loadSavedTrip(id: string) {
    setError("");
    try {
      const { data, error: queryError } = await requireSupabase()
        .from("itineraries")
        .select("id, start_location, destination, answers, plan, checklist_state")
        .eq("id", id)
        .single();
      if (queryError) throw queryError;
      setStart(data.start_location);
      setDestination(data.destination);
      setAnswers(data.answers as TripAnswer[]);
      setPlan(data.plan as TripPlan);
      setPlanId(data.id);
      setChecked(Array.isArray(data.checklist_state) ? data.checklist_state as number[] : []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open this saved trip.");
    }
  }

  function resetTrip() {
    setPlan(null);
    setPlanId(null);
    setAnswers([]);
    setQuestionnaireStarted(false);
    setQuestion(firstQuestion);
    setSelected("");
    setError("");
  }

  async function toggleChecklistItem(index: number) {
    const next = checked.includes(index)
      ? checked.filter((item) => item !== index)
      : [...checked, index];
    setChecked(next);
    if (!planId) return;
    try {
      const { error: updateError } = await requireSupabase()
        .from("itineraries")
        .update({ checklist_state: next })
        .eq("id", planId);
      if (updateError) throw updateError;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save checklist progress.");
    }
  }

  return (
    <Page>
      <View style={styles.page}>
        <Header profile={profile} />
        <Eyebrow>Made for your kind of trip</Eyebrow>
        <Text style={styles.pageTitle}>Plan your itinerary</Text>
        <Text style={styles.subtitle}>Tell us where you’re going. Your choices shape every next question.</Text>
        {profileError ? <InlineError message={profileError} /> : null}

        {!plan && !questionnaireStarted ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Where will you go?</Text>
            <Text style={styles.label}>Starting location</Text>
            <TextInput value={start} onChangeText={setStart} placeholder="e.g. Delhi" placeholderTextColor="#A0AAA5" style={styles.input} />
            <Text style={styles.label}>Destination</Text>
            <TextInput value={destination} onChangeText={setDestination} placeholder="e.g. Jaipur" placeholderTextColor="#A0AAA5" style={styles.input} />
            <Text style={styles.smallNote}>Next, Safar asks three adaptive multiple-choice questions.</Text>
            <PrimaryButton title="Build my trip" onPress={startQuestionnaire} />
          </View>
        ) : null}

        {!plan && questionnaireStarted ? (
          <View style={styles.card}>
            <View style={styles.stepRow}>
              <Eyebrow>TRIP PREFERENCES</Eyebrow>
              <Text style={styles.stepText}>Question {answers.length + 1} of 3</Text>
            </View>
            <Text style={styles.question}>{question.question}</Text>
            <View style={styles.optionList}>
              {question.options.map((option) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected === option }}
                  key={option}
                  onPress={() => setSelected(option)}
                  style={[styles.option, selected === option && styles.optionSelected]}
                >
                  <View style={[styles.radio, selected === option && styles.radioSelected]} />
                  <Text style={styles.optionText}>{option}</Text>
                </Pressable>
              ))}
            </View>
            {error ? <InlineError message={error} /> : null}
            <PrimaryButton title={busy ? "Creating your plan..." : answers.length === 2 ? "Create itinerary" : "Next question"} onPress={submitAnswer} disabled={busy} />
          </View>
        ) : null}

        {plan ? (
          <View style={styles.card}>
            {error ? <InlineError message={error} /> : null}
            <View style={styles.planHeader}>
              <View style={styles.flex}>
                <Eyebrow>{start} TO {destination}</Eyebrow>
                <Text style={styles.sectionTitle}>{plan.title}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={resetTrip} style={styles.textButton}>
                <Text style={styles.textButtonLabel}>New trip</Text>
              </Pressable>
            </View>
            <Text style={styles.bodyText}>{plan.summary}</Text>
            <SectionHeading title="Places to visit" />
            {plan.places.map((place, index) => (
              <View key={`${place.name}-${index}`} style={styles.listItem}>
                <View style={styles.numberBadge}><Text style={styles.numberText}>{index + 1}</Text></View>
                <View style={styles.flex}>
                  <Text style={styles.listTitle}>{place.name}</Text>
                  <Text style={styles.bodyText}>{place.why}</Text>
                </View>
              </View>
            ))}
            <SectionHeading title="Trip checklist" />
            {plan.checklist.map((item, index) => {
              const isChecked = checked.includes(index);
              return (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isChecked }}
                  key={`${item}-${index}`}
                  onPress={() => void toggleChecklistItem(index)}
                  style={styles.checkRow}
                >
                  <View style={[styles.checkbox, isChecked && styles.checkboxDone]}>
                    {isChecked ? <AppIcon name="check" color="#FFFFFF" size={14} /> : null}
                  </View>
                  <Text style={[styles.bodyText, isChecked && styles.checkedText]}>{item}</Text>
                </Pressable>
              );
            })}
            {plan.tips?.length ? (
              <>
                <SectionHeading title="Helpful notes" />
                {plan.tips.map((tip, index) => <Text key={`${tip}-${index}`} style={styles.tipText}>• {tip}</Text>)}
              </>
            ) : null}
            <Text style={styles.smallNote}>AI-generated ideas can be outdated. Verify travel details and follow local authorities.</Text>
          </View>
        ) : null}

        {error && !answers.length && !plan ? <InlineError message={error} /> : null}
        {!plan && history.length > 0 ? (
          <View style={styles.history}>
            <SectionHeading title="Your saved trips" />
            {history.map((item) => (
              <Pressable key={item.id} onPress={() => void loadSavedTrip(item.id)} style={styles.historyRow}>
                <View style={styles.roundIcon}><AppIcon name="pin" size={17} /></View>
                <Text style={styles.historyText}>{item.destination}</Text>
                <AppIcon name="chevron" color={colors.muted} size={16} />
              </Pressable>
            ))}
          </View>
        ) : null}
        {planId ? <Text style={styles.smallNote}>Saved to your Safar account.</Text> : null}
      </View>
    </Page>
  );
}

function SosScreen() {
  const { profile, error: profileError } = useProfile();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recordingRef = useRef(false);
  const longPressRef = useRef(false);
  const eventIdRef = useRef<string | null>(null);
  const eventUserIdRef = useRef<string | null>(null);
  const startTaskRef = useRef<Promise<void> | null>(null);
  const [location, setLocation] = useState("");
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function createSos() {
    const client = requireSupabase();
    const { data: { user }, error: userError } = await client.auth.getUser();
    if (userError) throw userError;
    if (!user) throw new Error("Sign in again to send an SOS.");
    const { error: insertError } = await client.from("sos_events").insert({
      user_id: user.id,
      location_text: location.trim() || null,
    });
    if (insertError) throw insertError;
  }

  async function sendSos() {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await createSos();
      setMessage("Your SOS has been recorded. Contact local emergency services if you are in immediate danger.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not record your SOS.");
    } finally {
      setBusy(false);
    }
  }

  async function beginRecording() {
    longPressRef.current = true;
    recordingRef.current = false;
    setError("");
    setMessage("");
    const task = (async () => {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error("Microphone permission is required to record an SOS audio note.");
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      recordingRef.current = true;
      setRecording(true);
      const client = requireSupabase();
      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Sign in again to send an SOS.");
      eventUserIdRef.current = user.id;
      const { data, error: insertError } = await client
        .from("sos_events")
        .insert({ user_id: user.id, location_text: location.trim() || null })
        .select("id")
        .single();
      if (insertError) throw insertError;
      eventIdRef.current = data.id;
    })();
    startTaskRef.current = task;
    try {
      await task;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start SOS recording.");
      if (recordingRef.current) {
        await recorder.stop();
        recordingRef.current = false;
        setRecording(false);
      }
    }
  }

  async function finishRecording() {
    if (!longPressRef.current) return;
    try {
      await startTaskRef.current;
      if (!recordingRef.current) return;
      await recorder.stop();
      recordingRef.current = false;
      setRecording(false);
      const uri = recorder.uri;
      const eventId = eventIdRef.current;
      const userId = eventUserIdRef.current;
      if (!uri || !eventId || !userId) throw new Error("The SOS recording could not be saved.");
      setBusy(true);
      const path = await uploadPrivateFile(
        "sos-audio",
        userId,
        uri,
        Platform.OS === "web" ? "webm" : "m4a",
        Platform.OS === "web" ? "audio/webm" : "audio/mp4",
      );
      const { error: attachError } = await requireSupabase().rpc("attach_sos_audio", {
        target_event: eventId,
        target_path: path,
      });
      if (attachError) throw attachError;
      setMessage("SOS and audio recording saved for the response team.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your SOS audio.");
    } finally {
      setBusy(false);
      eventIdRef.current = null;
      eventUserIdRef.current = null;
      startTaskRef.current = null;
      longPressRef.current = false;
    }
  }

  return (
    <Page>
      <View style={styles.page}>
        <Header profile={profile} />
        <Eyebrow>Help is one tap away</Eyebrow>
        <Text style={styles.pageTitle}>Emergency SOS</Text>
        <Text style={styles.subtitle}>Send an alert to the Safar response dashboard. This does not call emergency services.</Text>
        {profileError ? <InlineError message={profileError} /> : null}
        <View style={styles.sosPanel}>
          <Text style={styles.sosHint}>Optional: add a landmark or your current location</Text>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="e.g. near Central Station"
            placeholderTextColor="#A0AAA5"
            style={styles.input}
          />
          <Pressable
            accessibilityLabel="Send SOS; press and hold to record audio"
            accessibilityRole="button"
            delayLongPress={450}
            onLongPress={() => void beginRecording()}
            onPress={() => {
              if (!longPressRef.current) void sendSos();
            }}
            onPressOut={() => {
              if (longPressRef.current) void finishRecording();
            }}
            style={[styles.sosButton, recording && styles.sosButtonRecording]}
          >
            <AppIcon name="shield" color="#FFFFFF" size={30} />
            <Text style={styles.sosButtonTitle}>{recording ? "RECORDING SOS" : "SOS"}</Text>
            <Text style={styles.sosButtonSub}>{recording ? "Release to send audio" : "Tap to alert · Hold to record"}</Text>
          </Pressable>
          {busy ? <Text style={styles.smallNote}>Saving your alert securely…</Text> : null}
          {message ? <Text style={styles.successText}>{message}</Text> : null}
          {error ? <InlineError message={error} /> : null}
        </View>
        <View style={styles.infoCard}>
          <AppIcon name="shield" size={21} />
          <Text style={styles.bodyText}>If there is immediate danger, call your local emergency number. Safar cannot dispatch emergency responders.</Text>
        </View>
      </View>
    </Page>
  );
}

function AlertsScreen() {
  const { profile, error: profileError } = useProfile();
  const [items, setItems] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const { data, error: queryError } = await requireSupabase()
        .from("alerts")
        .select("id, title, body, severity, created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      if (queryError) throw queryError;
      setItems((data ?? []) as AlertItem[]);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load alerts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Alerts are synchronized from Supabase on mount and through realtime.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (supabase) void load();
    const client = supabase;
    if (!client) return;
    const channel = client
      .channel("safar-alerts-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "alerts" }, () => void load())
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, [load]);

  return (
    <Page>
      <View style={styles.page}>
        <Header profile={profile} />
        <Eyebrow>Updates from your travel team</Eyebrow>
        <Text style={styles.pageTitle}>Travel alerts</Text>
        <Text style={styles.subtitle}>Safety notices and updates sent by Safar administrators.</Text>
        {profileError ? <InlineError message={profileError} /> : null}
        {loading ? <Text style={styles.smallNote}>Loading alerts…</Text> : null}
        {error ? <InlineError message={error} /> : null}
        {!loading && !error && !items.length ? (
          <View style={styles.emptyState}>
            <View style={styles.roundIcon}><AppIcon name="bell" size={21} /></View>
            <Text style={styles.sectionTitle}>No alerts right now</Text>
            <Text style={styles.bodyText}>New updates from your trip team will show here.</Text>
          </View>
        ) : null}
        {items.map((item) => (
          <View key={item.id} style={styles.alertCard}>
            <View style={[styles.severityDot, item.severity === "urgent" ? styles.severityUrgent : item.severity === "warning" ? styles.severityWarning : styles.severityInfo]} />
            <View style={styles.flex}>
              <Text style={styles.alertMeta}>{item.severity.toUpperCase()} · {new Date(item.created_at).toLocaleString()}</Text>
              <Text style={styles.listTitle}>{item.title}</Text>
              <Text style={styles.bodyText}>{item.body}</Text>
            </View>
          </View>
        ))}
      </View>
    </Page>
  );
}

function ProfileScreen() {
  const { profile, loading, error, refresh } = useProfile();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");

  async function submitProof() {
    setUploadError("");
    setUploadMessage("");
    if (!profile) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.8,
        base64: true,
      });
      if (result.canceled) return;
      setUploading(true);
      const image = result.assets[0];
      const contentType = getImageContentType(image.mimeType, image.fileName);
      const path = await uploadPrivateFile(
        "id-proofs",
        profile.id,
        image.uri,
        "jpg",
        contentType,
        image.base64,
      );
      const { error: updateError } = await requireSupabase()
        .from("profiles")
        .update({ id_proof_path: path })
        .eq("id", profile.id);
      if (updateError) throw updateError;
      setUploadMessage("Your ID image was submitted securely for review.");
      await refresh();
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : "Could not upload your ID image.");
    } finally {
      setUploading(false);
    }
  }

  const statusLabel = profile?.verification_status ?? "pending";
  return (
    <Page>
      <View style={styles.page}>
        <Header profile={profile} />
        <Eyebrow>Your travel account</Eyebrow>
        <Text style={styles.pageTitle}>Profile</Text>
        {loading ? <Text style={styles.smallNote}>Loading profile…</Text> : null}
        {error ? <InlineError message={error} /> : null}
        {profile ? (
          <>
            <View style={styles.profileCard}>
              <View style={styles.profileAvatar}><Text style={styles.profileAvatarText}>{profile.full_name.charAt(0).toUpperCase() || "S"}</Text></View>
              <Text style={styles.profileName}>{profile.full_name || "Safar traveler"}</Text>
              <Text style={styles.bodyText}>{profile.email}</Text>
              <View style={styles.verificationBadge}>
                <View style={[styles.verificationDot, statusLabel === "verified" && styles.dotVerified, statusLabel === "rejected" && styles.dotRejected]} />
                <Text style={styles.verificationText}>ID {statusLabel === "pending" ? "pending review" : statusLabel}</Text>
              </View>
              <Text style={styles.bodyText}>
                {statusLabel === "verified"
                  ? "Your ID has been reviewed and verified."
                  : statusLabel === "rejected"
                    ? "Your ID needs to be reviewed again. Upload a clearer valid photo ID."
                    : profile.id_proof_path
                      ? "Your ID was submitted successfully. An administrator must review it before this changes to verified."
                      : "Upload a valid photo ID to submit it for administrator review."}
              </Text>
            </View>
            {!profile.id_proof_path || statusLabel === "rejected" ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Identity verification</Text>
                <Text style={styles.bodyText}>Submit a clear image of a valid photo ID. Only authorized administrators can review it.</Text>
                <PrimaryButton title={uploading ? "Uploading securely..." : "Upload ID proof"} onPress={() => void submitProof()} disabled={uploading} />
                {uploadMessage ? <Text style={styles.successText}>{uploadMessage}</Text> : null}
                {uploadError ? <InlineError message={uploadError} /> : null}
              </View>
            ) : null}
            {profile.role === "admin" && Platform.OS === "web" ? (
              <PrimaryButton title="Open IT dashboard" onPress={() => router.push("/admin")} />
            ) : null}
          </>
        ) : null}
      </View>
    </Page>
  );
}

function PrimaryButton({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.primaryButton, disabled && styles.buttonDisabled]}>
      <Text style={styles.primaryButtonText}>{title}</Text>
      <AppIcon name="arrow" color="#FFFFFF" size={17} />
    </Pressable>
  );
}

function InlineError({ message }: { message: string }) {
  return <Text accessibilityRole="alert" style={styles.errorText}>{message}</Text>;
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 26, gap: 12 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  avatar: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.paleGreen, justifyContent: "center", alignItems: "center" },
  avatarText: { color: colors.green, fontWeight: "800", fontSize: 16 },
  pageTitle: { color: colors.ink, fontSize: 31, lineHeight: 36, fontWeight: "800", letterSpacing: -1 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: -7, marginBottom: 5 },
  card: { backgroundColor: "#FFFFFF", borderColor: colors.line, borderWidth: 1, borderRadius: 22, padding: 18, gap: 12, marginTop: 7 },
  sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: "800" },
  label: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  input: { borderWidth: 1, borderColor: colors.line, backgroundColor: "#FFFFFF", minHeight: 52, borderRadius: 14, paddingHorizontal: 14, color: colors.ink, fontSize: 14 },
  smallNote: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  primaryButton: { backgroundColor: colors.green, minHeight: 52, borderRadius: 16, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  primaryButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  buttonDisabled: { opacity: 0.55 },
  errorText: { color: colors.red, fontSize: 13, lineHeight: 19 },
  successText: { color: colors.green, fontSize: 13, lineHeight: 19, marginTop: 4 },
  stepRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  stepText: { fontSize: 11, color: colors.muted, fontWeight: "700" },
  question: { fontSize: 22, lineHeight: 28, color: colors.ink, fontWeight: "800", marginTop: 3 },
  optionList: { gap: 9, marginVertical: 5 },
  option: { minHeight: 50, borderWidth: 1, borderColor: colors.line, borderRadius: 14, flexDirection: "row", alignItems: "center", paddingHorizontal: 13, gap: 11 },
  optionSelected: { borderColor: colors.green, backgroundColor: "#F1F8F4" },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: "#9AA59F" },
  radioSelected: { borderColor: colors.green, backgroundColor: colors.green, borderWidth: 5 },
  optionText: { flex: 1, color: colors.ink, fontSize: 13, lineHeight: 18 },
  planHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  flex: { flex: 1 },
  textButton: { paddingVertical: 5, paddingHorizontal: 8 },
  textButtonLabel: { color: colors.green, fontWeight: "700", fontSize: 12 },
  bodyText: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  listItem: { flexDirection: "row", gap: 11, alignItems: "flex-start", marginBottom: 6 },
  numberBadge: { width: 28, height: 28, borderRadius: 10, backgroundColor: colors.paleGreen, justifyContent: "center", alignItems: "center" },
  numberText: { color: colors.green, fontSize: 12, fontWeight: "800" },
  listTitle: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: "700" },
  checkRow: { flexDirection: "row", gap: 10, alignItems: "center", minHeight: 38 },
  checkbox: { width: 21, height: 21, borderRadius: 7, borderWidth: 1.5, borderColor: "#AEB8B1", alignItems: "center", justifyContent: "center" },
  checkboxDone: { backgroundColor: colors.green, borderColor: colors.green },
  checkedText: { textDecorationLine: "line-through", opacity: 0.65 },
  tipText: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  history: { marginTop: 8, gap: 4 },
  historyRow: { backgroundColor: "#FFFFFF", borderRadius: 15, padding: 12, flexDirection: "row", alignItems: "center", gap: 11 },
  historyText: { flex: 1, color: colors.ink, fontSize: 14, fontWeight: "700" },
  roundIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: colors.paleGreen, justifyContent: "center", alignItems: "center" },
  sosPanel: { marginTop: 10, borderRadius: 24, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: colors.line, padding: 18, gap: 12 },
  sosHint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  sosButton: { backgroundColor: "#C9473F", minHeight: 186, borderRadius: 26, alignItems: "center", justifyContent: "center", gap: 7, marginTop: 7 },
  sosButtonRecording: { backgroundColor: "#992D28" },
  sosButtonTitle: { color: "#FFFFFF", fontSize: 29, fontWeight: "900", letterSpacing: 2 },
  sosButtonSub: { color: "#FFE9E6", fontSize: 12, fontWeight: "600" },
  infoCard: { flexDirection: "row", gap: 11, alignItems: "center", backgroundColor: colors.paleGreen, borderRadius: 17, padding: 14, marginTop: 3 },
  emptyState: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 22, alignItems: "center", gap: 9, marginTop: 8 },
  alertCard: { backgroundColor: "#FFFFFF", borderColor: colors.line, borderWidth: 1, borderRadius: 18, padding: 15, flexDirection: "row", gap: 12, marginTop: 3 },
  severityDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  severityInfo: { backgroundColor: colors.green },
  severityWarning: { backgroundColor: "#E6A044" },
  severityUrgent: { backgroundColor: colors.red },
  alertMeta: { fontSize: 9, letterSpacing: 0.8, fontWeight: "800", color: colors.green, marginBottom: 5 },
  profileCard: { backgroundColor: "#FFFFFF", borderColor: colors.line, borderWidth: 1, borderRadius: 22, alignItems: "center", padding: 22, gap: 7, marginTop: 6 },
  profileAvatar: { width: 68, height: 68, borderRadius: 23, backgroundColor: colors.paleGreen, alignItems: "center", justifyContent: "center", marginBottom: 5 },
  profileAvatarText: { color: colors.green, fontWeight: "900", fontSize: 26 },
  profileName: { color: colors.ink, fontWeight: "800", fontSize: 19 },
  verificationBadge: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#F3F6F4", borderRadius: 20, paddingHorizontal: 11, paddingVertical: 7, marginTop: 5 },
  verificationDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#E6A044" },
  dotVerified: { backgroundColor: colors.green },
  dotRejected: { backgroundColor: colors.red },
  verificationText: { color: colors.ink, textTransform: "capitalize", fontSize: 11, fontWeight: "700" },
});
