import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "safar.local-auth.v1";

export type LocalProfile = {
  name: string;
  email: string;
};

type AuthData = {
  profiles: Record<string, LocalProfile>;
  currentUser: LocalProfile | null;
};

function isAuthData(value: unknown): value is AuthData {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  if (!("profiles" in value) || !("currentUser" in value)) return false;

  const profiles = value.profiles;
  if (typeof profiles !== "object" || profiles === null || Array.isArray(profiles)) return false;
  if (!Object.values(profiles).every(isProfile)) return false;

  return value.currentUser === null || isProfile(value.currentUser);
}

function isProfile(value: unknown): value is LocalProfile {
  return (
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    typeof value.name === "string" &&
    "email" in value &&
    typeof value.email === "string"
  );
}

async function readAuthData(): Promise<AuthData> {
  const saved = await AsyncStorage.getItem(STORAGE_KEY);
  if (!saved) return { profiles: {}, currentUser: null };

  const parsed: unknown = JSON.parse(saved);
  if (!isAuthData(parsed)) {
    throw new Error("Your saved profile data could not be read. Please clear the app data and try again.");
  }

  return parsed;
}

async function writeAuthData(data: AuthData) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export async function getCurrentUser() {
  return (await readAuthData()).currentUser;
}

export async function registerLocalProfile(name: string, email: string) {
  const data = await readAuthData();
  const normalizedEmail = email.trim().toLowerCase();

  if (data.profiles[normalizedEmail]) {
    throw new Error("An account with this email already exists on this device. Try signing in instead.");
  }

  const profile = { name: name.trim(), email: normalizedEmail };
  await writeAuthData({
    profiles: { ...data.profiles, [normalizedEmail]: profile },
    currentUser: profile,
  });
  return profile;
}

export async function signInLocalProfile(email: string) {
  const data = await readAuthData();
  const normalizedEmail = email.trim().toLowerCase();
  const profile = data.profiles[normalizedEmail];

  if (!profile) {
    throw new Error("No local profile found for this email. Create an account on this device first.");
  }

  await writeAuthData({ ...data, currentUser: profile });
  return profile;
}

export async function signOutLocalProfile() {
  const data = await readAuthData();
  await writeAuthData({ ...data, currentUser: null });
}
