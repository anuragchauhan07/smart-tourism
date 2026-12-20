import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { BrandMark, colors } from "./Design";
import { isSupabaseConfigured, requireSupabase, supabase } from "../lib/supabase";

type AdminTraveler = {
  id: string;
  full_name: string;
  email: string;
  verification_status: string;
  id_proof_path: string | null;
  proofUrl?: string | null;
};
type AdminSos = {
  id: string;
  user_id: string;
  location_text: string | null;
  audio_path: string | null;
  status: string;
  created_at: string;
  traveler?: string;
  email?: string;
  audioUrl?: string | null;
};
type AdminTrip = {
  id: string;
  user_id: string;
  start_location: string;
  destination: string;
  plan: { title?: string; summary?: string; places?: { name: string }[] };
  checklist_state: number[];
  created_at: string;
  traveler?: string;
};

export function AdminDashboard() {
  const [authorized, setAuthorized] = useState<boolean | null>(isSupabaseConfigured ? null : false);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(isSupabaseConfigured ? "" : "Set Supabase environment variables before using the dashboard.");
  const [travelers, setTravelers] = useState<AdminTraveler[]>([]);
  const [sosEvents, setSosEvents] = useState<AdminSos[]>([]);
  const [trips, setTrips] = useState<AdminTrip[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [severity, setSeverity] = useState<"info" | "warning" | "urgent">("info");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    try {
      const client = requireSupabase();
      const { data: { user }, error: authError } = await client.auth.getUser();
      if (authError) throw authError;
      if (!user) {
        setAuthorized(false);
        return;
      }
      const { data: ownProfile, error: roleError } = await client
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();
      if (roleError) throw roleError;
      if (ownProfile.role !== "admin") {
        setAuthorized(false);
        return;
      }
      setAuthorized(true);

      const [profilesResult, sosResult, tripsResult] = await Promise.all([
        client.from("profiles")
          .select("id, full_name, email, verification_status, id_proof_path")
          .eq("role", "traveler")
          .order("created_at", { ascending: false }),
        client.from("sos_events")
          .select("id, user_id, location_text, audio_path, status, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
        client.from("itineraries")
          .select("id, user_id, start_location, destination, plan, checklist_state, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);
      if (profilesResult.error) throw profilesResult.error;
      if (sosResult.error) throw sosResult.error;
      if (tripsResult.error) throw tripsResult.error;

      const rows = (profilesResult.data ?? []) as AdminTraveler[];
      const profileMap = new Map(rows.map((item) => [item.id, item]));
      const withProofs = await Promise.all(rows.map(async (traveler) => {
        if (!traveler.id_proof_path) return { ...traveler, proofUrl: null };
        const { data, error: urlError } = await client.storage
          .from("id-proofs")
          .createSignedUrl(traveler.id_proof_path, 120);
        if (urlError) throw urlError;
        return { ...traveler, proofUrl: data.signedUrl };
      }));
      const sos = await Promise.all(((sosResult.data ?? []) as AdminSos[]).map(async (item) => {
        let audioUrl: string | null = null;
        if (item.audio_path) {
          const { data, error: urlError } = await client.storage
            .from("sos-audio")
            .createSignedUrl(item.audio_path, 120);
          if (urlError) throw urlError;
          audioUrl = data.signedUrl;
        }
        const traveler = profileMap.get(item.user_id);
        return { ...item, traveler: traveler?.full_name || "Traveler", email: traveler?.email ?? "", audioUrl };
      }));
      const tripRows = ((tripsResult.data ?? []) as AdminTrip[]).map((trip) => ({
        ...trip,
        traveler: profileMap.get(trip.user_id)?.full_name ?? "Traveler",
      }));
      setTravelers(withProofs);
      setSosEvents(sos);
      setTrips(tripRows);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load the IT dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Load protected dashboard data after the component mounts.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (supabase) void load();
  }, [load]);

  async function setVerification(travelerId: string, nextStatus: "verified" | "rejected") {
    setBusy(true);
    setError("");
    try {
      const { error: rpcError } = await requireSupabase().rpc("set_traveler_verification", {
        target_user: travelerId,
        next_status: nextStatus,
      });
      if (rpcError) throw rpcError;
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update verification.");
    } finally {
      setBusy(false);
    }
  }

  async function sendAlert() {
    setError("");
    setSuccess("");
    if (title.trim().length < 3 || body.trim().length < 8) {
      setError("Enter an alert title and a message with at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      const client = requireSupabase();
      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Sign in again before sending an alert.");
      const { error: insertError } = await client.from("alerts").insert({
        title: title.trim(),
        body: body.trim(),
        severity,
        recipient_id: null,
        created_by: user.id,
      });
      if (insertError) throw insertError;
      setTitle("");
      setBody("");
      setSuccess("Alert sent to all Safar travelers.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not send alert.");
    } finally {
      setBusy(false);
    }
  }

  if (Platform.OS !== "web") {
    return <View style={styles.center}><Text style={styles.title}>Open this dashboard on the web.</Text></View>;
  }
  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={colors.green} /><Text style={styles.muted}>Loading IT dashboard…</Text></View>;
  }
  if (!authorized) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Admin access required</Text>
        <Text style={styles.muted}>Sign in with an administrator account to continue.</Text>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Action title="Back to Safar" onPress={() => router.replace("/(tabs)/home")} />
      </View>
    );
  }

  const pendingCount = travelers.filter((traveler) => traveler.verification_status === "pending").length;
  const openSos = sosEvents.filter((item) => item.status === "open").length;
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <BrandMark />
        <Pressable onPress={() => router.replace("/(tabs)/home")} style={styles.navButton}>
          <Text style={styles.navText}>Traveler app</Text>
        </Pressable>
      </View>
      <Text style={styles.eyebrow}>SAFAR OPERATIONS</Text>
      <Text style={styles.title}>IT dashboard</Text>
      <Text style={styles.muted}>Traveler verification, SOS reports, trips, and outbound alerts.</Text>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <View style={styles.stats}>
        <Stat label="Travelers" value={travelers.length} />
        <Stat label="Pending ID reviews" value={pendingCount} />
        <Stat label="Open SOS reports" value={openSos} />
        <Stat label="Saved itineraries" value={trips.length} />
      </View>

      <View style={styles.panel}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Send traveler alert</Text>
          <Pressable onPress={() => void load()}><Text style={styles.action}>Refresh data</Text></Pressable>
        </View>
        <TextInput value={title} onChangeText={setTitle} placeholder="Alert title" style={styles.input} />
        <TextInput value={body} onChangeText={setBody} placeholder="Write an actionable message for travelers" multiline style={[styles.input, styles.multiline]} />
        <View style={styles.severityRow}>
          {(["info", "warning", "urgent"] as const).map((value) => (
            <Pressable key={value} onPress={() => setSeverity(value)} style={[styles.severityOption, severity === value && styles.severitySelected]}>
              <Text style={[styles.severityText, severity === value && styles.severityTextSelected]}>{value}</Text>
            </Pressable>
          ))}
        </View>
        <Action title={busy ? "Working…" : "Send alert to everyone"} disabled={busy} onPress={() => void sendAlert()} />
        {success ? <Text style={styles.success}>{success}</Text> : null}
      </View>

      <View style={styles.panel}>
        <Text style={styles.sectionTitle}>Traveler verification</Text>
        {!travelers.length ? <Text style={styles.muted}>No traveler profiles yet.</Text> : null}
        {travelers.map((traveler) => (
          <View key={traveler.id} style={styles.row}>
            <View style={styles.rowMain}>
              <Text style={styles.rowTitle}>{traveler.full_name || "Traveler"}</Text>
              <Text style={styles.muted}>{traveler.email}</Text>
              <Text style={styles.status}>ID status: {traveler.verification_status}</Text>
              {traveler.proofUrl ? (
                <View style={styles.proofPreviewContainer}>
                  <Text style={styles.muted}>Submitted ID proof</Text>
                  <Pressable
                    accessibilityLabel={`Open ${traveler.full_name || "traveler"}'s ID proof`}
                    accessibilityRole="button"
                    onPress={() => void Linking.openURL(traveler.proofUrl!)}
                    style={styles.proofImageButton}
                  >
                    <Image
                      accessibilityLabel="Traveler's submitted ID proof"
                      resizeMode="contain"
                      source={{ uri: traveler.proofUrl }}
                      style={styles.proofImage}
                    />
                  </Pressable>
                  <Pressable onPress={() => void Linking.openURL(traveler.proofUrl!)}>
                    <Text style={styles.action}>Open full size (private link expires in 2 min)</Text>
                  </Pressable>
                </View>
              ) : <Text style={styles.muted}>No ID image submitted.</Text>}
            </View>
            <View style={styles.rowActions}>
              <SmallAction label="Verify" onPress={() => void setVerification(traveler.id, "verified")} disabled={busy || !traveler.id_proof_path} />
              <SmallAction label="Reject" danger onPress={() => void setVerification(traveler.id, "rejected")} disabled={busy} />
            </View>
          </View>
        ))}
      </View>

      <View style={styles.panel}>
        <Text style={styles.sectionTitle}>SOS reports</Text>
        {!sosEvents.length ? <Text style={styles.muted}>No SOS reports recorded.</Text> : null}
        {sosEvents.map((item) => (
          <View key={item.id} style={styles.row}>
            <View style={styles.rowMain}>
              <Text style={styles.rowTitle}>{item.traveler} · {item.status}</Text>
              <Text style={styles.muted}>{item.email}{item.location_text ? ` · ${item.location_text}` : ""}</Text>
              <Text style={styles.muted}>{new Date(item.created_at).toLocaleString()}</Text>
              {item.audioUrl ? (
                <Pressable onPress={() => void Linking.openURL(item.audioUrl!)}>
                  <Text style={styles.action}>Play/download private SOS audio</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ))}
      </View>

      <View style={styles.panel}>
        <Text style={styles.sectionTitle}>Traveler itineraries</Text>
        {!trips.length ? <Text style={styles.muted}>No saved itineraries.</Text> : null}
        {trips.map((trip) => (
          <View key={trip.id} style={styles.row}>
            <View style={styles.rowMain}>
              <Text style={styles.rowTitle}>{trip.start_location} → {trip.destination}</Text>
              <Text style={styles.muted}>{trip.traveler} · {new Date(trip.created_at).toLocaleDateString()}</Text>
              <Text style={styles.muted}>{trip.plan.title ?? trip.plan.summary ?? "Trip details saved"}</Text>
              {trip.plan.places?.length ? <Text style={styles.muted}>Places: {trip.plan.places.map((place) => place.name).join(", ")}</Text> : null}
              <Text style={styles.muted}>Checklist complete: {trip.checklist_state?.length ?? 0} items</Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <View style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>;
}

function Action({ label, title, onPress, disabled }: { label?: string; title?: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.actionButton, disabled && styles.disabled]}>
      <Text style={styles.actionButtonText}>{title ?? label}</Text>
    </Pressable>
  );
}

function SmallAction({ label, onPress, danger = false, disabled = false }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.smallAction, danger && styles.dangerAction, disabled && styles.disabled]}>
      <Text style={[styles.smallActionText, danger && styles.dangerText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 24, paddingTop: 22, paddingBottom: 60, maxWidth: 1050, width: "100%", alignSelf: "center", gap: 14, backgroundColor: "#F5F7F4", minHeight: "100%" },
  center: { flex: 1, minHeight: "100%", alignItems: "center", justifyContent: "center", padding: 24, gap: 12, backgroundColor: "#F5F7F4" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  navButton: { backgroundColor: "#FFFFFF", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  navText: { color: colors.green, fontWeight: "700" },
  eyebrow: { color: colors.green, fontSize: 11, letterSpacing: 1.5, fontWeight: "800" },
  title: { color: colors.ink, fontSize: 34, fontWeight: "900", letterSpacing: -1 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginVertical: 7 },
  stat: { backgroundColor: "#FFFFFF", borderColor: colors.line, borderWidth: 1, borderRadius: 16, minWidth: 160, padding: 16, flexGrow: 1 },
  statValue: { color: colors.ink, fontSize: 26, fontWeight: "900" },
  statLabel: { color: colors.muted, fontSize: 12, marginTop: 3 },
  panel: { backgroundColor: "#FFFFFF", borderColor: colors.line, borderWidth: 1, borderRadius: 18, padding: 18, gap: 12, marginTop: 4 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 12, fontSize: 14, color: colors.ink },
  multiline: { minHeight: 92, textAlignVertical: "top" },
  severityRow: { flexDirection: "row", gap: 8 },
  severityOption: { borderColor: colors.line, borderWidth: 1, borderRadius: 20, paddingHorizontal: 13, paddingVertical: 8 },
  severitySelected: { backgroundColor: colors.paleGreen, borderColor: colors.green },
  severityText: { textTransform: "capitalize", color: colors.muted, fontSize: 12, fontWeight: "700" },
  severityTextSelected: { color: colors.green },
  actionButton: { backgroundColor: colors.green, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, alignItems: "center", alignSelf: "flex-start" },
  actionButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  row: { borderTopColor: colors.line, borderTopWidth: 1, paddingTop: 14, flexDirection: "row", gap: 14, alignItems: "center" },
  rowMain: { flex: 1, gap: 3 },
  rowTitle: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  proofPreviewContainer: { alignItems: "flex-start", gap: 6, marginTop: 6 },
  proofImageButton: { width: 220, height: 150, overflow: "hidden", borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: "#F5F7F4", alignItems: "center", justifyContent: "center" },
  proofImage: { width: "100%", height: "100%" },
  rowActions: { flexDirection: "row", gap: 7 },
  smallAction: { paddingHorizontal: 11, paddingVertical: 9, backgroundColor: colors.paleGreen, borderRadius: 10 },
  smallActionText: { color: colors.green, fontSize: 11, fontWeight: "800" },
  dangerAction: { backgroundColor: "#FFF0EE" },
  dangerText: { color: colors.red },
  action: { color: colors.green, fontSize: 12, fontWeight: "800", marginTop: 4 },
  status: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  error: { color: colors.red, backgroundColor: "#FFF0EE", padding: 12, borderRadius: 10 },
  success: { color: colors.green, fontSize: 13, fontWeight: "700" },
  disabled: { opacity: 0.5 },
});
