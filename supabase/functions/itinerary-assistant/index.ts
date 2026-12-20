import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) return json({ error: "Sign in to use itinerary assistance." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  let anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const publishableKeysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (publishableKeysJson) {
    try {
      const publishableKeys: unknown = JSON.parse(publishableKeysJson);
      if (
        typeof publishableKeys === "object" &&
        publishableKeys !== null &&
        "default" in publishableKeys &&
        typeof publishableKeys.default === "string"
      ) {
        anonKey = publishableKeys.default;
      } else {
        return json({ error: "The itinerary assistant is not configured on the server." }, 500);
      }
    } catch {
      return json({ error: "The itinerary assistant is not configured on the server." }, 500);
    }
  }
  const groqKey = Deno.env.get("GROQ_API_KEY");
  if (!supabaseUrl || !anonKey || !groqKey) {
    return json({ error: "The itinerary assistant is not configured on the server." }, 500);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) return json({ error: "Your session is invalid. Sign in again." }, 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return json({ error: "Invalid request body." }, 400);
  }
  const payload = body as Record<string, unknown>;
  const isAnswer = (value: unknown): value is { question: string; answer: string } =>
    typeof value === "object" &&
    value !== null &&
    "question" in value &&
    typeof value.question === "string" &&
    value.question.length <= 500 &&
    "answer" in value &&
    typeof value.answer === "string" &&
    value.answer.length <= 500;
  if (
    (payload.action !== "next_question" && payload.action !== "build_itinerary") ||
    typeof payload.start !== "string" ||
    !payload.start.trim() ||
    payload.start.length > 150 ||
    typeof payload.destination !== "string" ||
    !payload.destination.trim() ||
    payload.destination.length > 150 ||
    !Array.isArray(payload.answers) ||
    payload.answers.length > 3 ||
    !payload.answers.every(isAnswer)
  ) {
    return json({ error: "A start, destination, and questionnaire answers are required." }, 400);
  }

  const start = payload.start.trim();
  const destination = payload.destination.trim();
  const answers = payload.answers;
  const instruction =
    payload.action === "build_itinerary"
      ? `Create a practical travel itinerary. Return JSON only with keys title (string), summary (string), places (array of objects with name and why), checklist (array of strings), and tips (array of strings). Include 3-5 attractions, 4-6 actionable checklist items, and safety caveats. Never claim real-time availability, guaranteed safety, or emergency response.`
      : `Ask exactly one useful next trip-planning question that adapts to the answers already given. Return JSON only with keys question (string) and options (array of 3-5 short strings). Do not repeat previous questions.`;
  const prompt = JSON.stringify({
    start,
    destination,
    answers,
  });

  let response: Response;
  try {
    response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-20b",
        temperature: 0.6,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: instruction },
          { role: "user", content: prompt },
        ],
      }),
    });
  } catch (error) {
    console.error("Could not reach Groq:", error);
    return json({ error: "Could not reach Groq. Check the Edge Function network and secret configuration." }, 502);
  }
  if (!response.ok) {
    console.error("Groq itinerary request failed:", response.status);
    let providerMessage = "";
    try {
      const errorBody: unknown = await response.clone().json();
      if (
        typeof errorBody === "object" &&
        errorBody !== null &&
        "error" in errorBody &&
        typeof errorBody.error === "object" &&
        errorBody.error !== null &&
        "message" in errorBody.error &&
        typeof errorBody.error.message === "string"
      ) {
        providerMessage = errorBody.error.message;
      }
    } catch {
      providerMessage = "";
    }
    return json(
      { error: providerMessage || `Groq returned HTTP ${response.status}. Check the deployed model and API key.` },
      502,
    );
  }

  const result = await response.json();
  const content = result.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    return json({ error: "The trip assistant returned an invalid response." }, 502);
  }
  try {
    return json(JSON.parse(content));
  } catch {
    return json({ error: "The trip assistant returned an unreadable response." }, 502);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
