# Safar

Safar is an Expo / React Native travel companion with Supabase authentication and storage, adaptive Groq-assisted itinerary planning, traveler SOS reporting, and a web-based operations dashboard.

## Configure Supabase

1. Create a Supabase project and open its SQL Editor.
2. Run [`supabase/schema.sql`](./supabase/schema.sql). This creates the tables, row-level security policies, and two **private** storage buckets (`id-proofs` and `sos-audio`).
3. Copy `.env.example` to `.env` and set the project URL and publishable/anon key. Never put a Supabase service-role key or Groq key in the app environment.
4. In Supabase Authentication, configure email confirmation and allowed redirect URLs for your app.
5. Link the Supabase CLI to your project. Add `GROQ_API_KEY` under **Supabase Dashboard → Edge Functions → Secrets** (or with `supabase secrets set GROQ_API_KEY=...`), then deploy the itinerary assistant. The app's root `.env` only configures the Expo client; it does not configure remote Edge Function secrets.

   ```sh
   supabase link --project-ref your-project-ref
   supabase functions deploy itinerary-assistant
   ```

6. To grant dashboard access, create a normal user account, then use the Supabase SQL Editor (privileged access) to promote that account:

   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'admin@example.com';
   ```

   Never expose database-owner credentials to the app. Verification status can only be changed through the admin-only database function.

## Run

```sh
npm install
npx expo start
```

For the browser app and IT dashboard:

```sh
npm run web
```

The admin dashboard is available at `/admin` after signing in with an account whose `profiles.role` is `admin`.

## Features

- Email/password sign-up and sign-in; sign-up asks for a government ID image.
- ID documents are uploaded to private storage. When email confirmation is enabled, sign in after confirming and upload the ID from Profile.
- A route-planning questionnaire asks adaptive multiple-choice questions through the authenticated `itinerary-assistant` Edge Function. Groq credentials stay server-side; saved plans and checklist responses are stored in Supabase.
- Tap SOS to record an alert. Press and hold to record an audio message and attach it to the alert.
- The web dashboard can review travelers and private ID images, mark IDs verified/rejected, view SOS reports/audio and saved itineraries, and publish alerts to the app.

ID documents and SOS audio are sensitive data. Limit administrator access, establish an appropriate retention/deletion policy for your deployment, and use only accounts and documents you are authorized to process. SOS alerts are recorded in Safar; the app does not contact emergency services.
