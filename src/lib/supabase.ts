import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const browserStorage = {
  getItem: async (key: string) =>
    typeof window === "undefined" ? null : window.localStorage.getItem(key),
  setItem: async (key: string, value: string) => {
    if (typeof window !== "undefined") window.localStorage.setItem(key, value);
  },
  removeItem: async (key: string) => {
    if (typeof window !== "undefined") window.localStorage.removeItem(key);
  },
};

export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          storage: Platform.OS === "web" ? browserStorage : AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      "Safar is not connected yet. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart the app.",
    );
  }
  return supabase;
}

export type TravelerProfile = {
  id: string;
  full_name: string;
  email: string;
  role: "traveler" | "admin";
  verification_status: "pending" | "verified" | "rejected";
  id_proof_path: string | null;
};

export type PrivateMediaContentType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "audio/mp4"
  | "audio/webm";

export function getImageContentType(mimeType?: string, fileName?: string | null) {
  const suppliedMimeType = mimeType?.split(";")[0].trim().toLowerCase();
  const extension = fileName?.split(".").pop()?.toLowerCase();
  const normalizedMimeType = suppliedMimeType === "image/jpg" ? "image/jpeg" : suppliedMimeType;
  if (
    normalizedMimeType === "image/jpeg" ||
    normalizedMimeType === "image/png" ||
    normalizedMimeType === "image/webp"
  ) return normalizedMimeType;
  if (extension === "png") return "image/png";
  if (extension === "webp") return "image/webp";
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (suppliedMimeType && suppliedMimeType !== "text/plain" && suppliedMimeType !== "application/octet-stream") {
    throw new Error("Choose a JPEG, PNG, or WebP image for ID verification.");
  }
  return "image/jpeg";
}

function decodeBase64(value: string) {
  const encoded = value.replace(/^data:[^,]*;base64,/, "").replace(/\s/g, "");
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  if (!encoded || encoded.length % 4 === 1) {
    throw new Error("The selected media could not be decoded. Please choose or record it again.");
  }

  const output = new Uint8Array(Math.floor((encoded.length * 3) / 4));
  let accumulator = 0;
  let bitCount = 0;
  let outputIndex = 0;

  for (const character of encoded) {
    if (character === "=") break;
    const digit = alphabet.indexOf(character);
    if (digit === -1) throw new Error("The selected media has invalid data. Please choose or record it again.");
    accumulator = (accumulator << 6) | digit;
    bitCount += 6;
    if (bitCount >= 8) {
      bitCount -= 8;
      output[outputIndex] = (accumulator >> bitCount) & 0xff;
      outputIndex += 1;
    }
  }

  return output.buffer.slice(0, outputIndex);
}

function assertImageMatchesType(buffer: ArrayBuffer, contentType: PrivateMediaContentType) {
  const bytes = new Uint8Array(buffer);
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isWebp =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  if (
    (contentType === "image/jpeg" && !isJpeg) ||
    (contentType === "image/png" && !isPng) ||
    (contentType === "image/webp" && !isWebp)
  ) {
    throw new Error("The selected file is not a readable image. Please choose a JPEG, PNG, or WebP image.");
  }
}

function assertAudioMatchesType(buffer: ArrayBuffer, contentType: PrivateMediaContentType) {
  const bytes = new Uint8Array(buffer);
  const isMp4 =
    bytes.length >= 12 &&
    bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
  const isWebm =
    bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  if (
    (contentType === "audio/mp4" && !isMp4) ||
    (contentType === "audio/webm" && !isWebm)
  ) {
    throw new Error("The audio recording is incomplete or in an unsupported format. Please record it again.");
  }
}

export async function uploadPrivateFile(
  bucket: "id-proofs" | "sos-audio",
  userId: string,
  uri: string,
  extension: string,
  contentType: PrivateMediaContentType,
  base64Data?: string | null,
) {
  const client = requireSupabase();
  let fileBytes: ArrayBuffer;
  if (base64Data) {
    fileBytes = decodeBase64(base64Data);
  } else if (Platform.OS !== "web") {
    const recordingBase64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" });
    fileBytes = decodeBase64(recordingBase64);
  } else {
    const fileResponse = await fetch(uri);
    if (!fileResponse.ok) {
      throw new Error(`Could not read the selected media (HTTP ${fileResponse.status}). Please try selecting or recording it again.`);
    }
    fileBytes = await fileResponse.arrayBuffer();
  }
  if (fileBytes.byteLength < 64) {
    throw new Error("The selected media data is incomplete. Please choose or record it again.");
  }
  const path = `${userId}/${Date.now()}.${extension}`;
  const allowedTypes =
    bucket === "id-proofs"
      ? ["image/jpeg", "image/png", "image/webp"]
      : ["audio/mp4", "audio/webm"];
  if (!allowedTypes.includes(contentType)) {
    throw new Error(`Unsupported content type for private ${bucket} storage.`);
  }
  if (bucket === "id-proofs") assertImageMatchesType(fileBytes, contentType);
  if (bucket === "sos-audio") assertAudioMatchesType(fileBytes, contentType);
  const { error } = await client.storage.from(bucket).upload(path, fileBytes, {
    contentType,
    upsert: false,
  });
  if (error) throw error;
  return path;
}
