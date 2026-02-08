# Steps to Successfully Sign Up in the App

## Part 1: One-time setup (do this once before any signup)

### 1. Supabase: project and credentials
- Open [Supabase Dashboard](https://supabase.com/dashboard) → your project.
- **Settings** → **API**: copy **Project URL** and **anon public** key.
- In the project folder, open **`lib/supabase.ts`** and set `supabaseUrl` and `supabaseAnonKey` to those values.

### 2. Supabase: database and function
- In Supabase: **SQL Editor** → **New query**.
- Run the SQL that creates the **`profiles`** table and the **`check_reg_number_available`** function (e.g. your full SQL or **`supabase/profiles-rls.sql`** plus **`supabase/add-check-reg-function.sql`**).
- After creating/updating the function: wait **1–2 minutes** or **restart the project** (Settings → General → Restart) so the API can see the function.

### 3. Supabase: email (for development)
- **Authentication** → **Providers** → **Email**.
- Turn **OFF** “Confirm email” and save (avoids “Email rate limit exceeded” during testing).

### 4. Google Vision API (for ID card OCR)
- In [Google Cloud Console](https://console.cloud.google.com/apis/library/vision.googleapis.com): enable **Cloud Vision API**.
- **APIs & Services** → **Credentials** → create an **API key**.
- In the project root, create a **`.env`** file with:
  ```env
  EXPO_PUBLIC_GOOGLE_VISION_API_KEY=your_actual_api_key_here
  ```
- Restart the app after adding or changing `.env` (`npm start` again).

### 5. Install and run the app
```bash
npm install
npm start
```
- Then press **a** (Android), **i** (iOS), or scan the QR code with **Expo Go**.

---

## Part 2: Sign up in the app (each new user)

1. Open the app and go to the **Login** screen.
2. Tap **“Don’t have an account? Sign Up”** (or the Sign Up link).
3. Fill the form:
   - **Full Name** – Your full name.
   - **Registration Number (Reg No)** – Your official registration number (must match the one on your ID card).
   - **Upload ID card image** – Tap “Upload ID card image”, choose a **clear photo** of your ID card where the **registration number is visible and readable**. Crop if needed. This image is used to verify that the reg number on the ID matches what you typed.
   - **Email** – Your email address.
   - **Password** – At least 6 characters.
4. Tap **“Create Account”**.
5. The app will:
   - Check that the registration number is not already used by another user.
   - Use OCR on the ID card image and check that the reg number in the image matches what you entered.
   - If both pass, create your account and profile.
6. If you see **“Account created successfully!”**, tap **OK**. You’ll be on the Login screen.
7. **Sign in**: enter the same **Email** and **Password** and tap **Sign In**. You should be taken to the main app (Campus Grievances / tabs).

---

## Tips for a successful signup

| Issue | What to do |
|-------|------------|
| “Please fill in all fields” | Fill every field and upload an ID card image. |
| “Please upload your ID card image” | Tap “Upload ID card image” and select a photo; wait until the preview appears. |
| “Registration number already used” | That reg number is already registered. Use a different one or sign in if it’s yours. |
| “ID card verification failed” | The reg number on the ID photo doesn’t match what you typed. Re-upload a **clear** photo where the reg number is visible and type it **exactly** as on the ID (spaces, dashes, case don’t matter). |
| “Could not verify registration number” | Run **`supabase/add-check-reg-function.sql`** in Supabase SQL Editor, then wait 1–2 min or restart the project. |
| “Email rate limit exceeded” | In Supabase turn OFF “Confirm email” (see Part 1, step 3), or wait and try again later. |
| “Google Vision API key is missing” | Add `EXPO_PUBLIC_GOOGLE_VISION_API_KEY` to `.env`, then restart the app. |

---

## Quick checklist before trying signup

- [ ] `lib/supabase.ts` has correct Supabase URL and anon key.
- [ ] Supabase: `profiles` table and `check_reg_number_available` function exist; schema cache refreshed (wait or restart).
- [ ] Supabase: “Confirm email” is OFF (for dev).
- [ ] `.env` has `EXPO_PUBLIC_GOOGLE_VISION_API_KEY` and the app was restarted after adding it.
- [ ] ID card image is clear and the registration number is visible in the photo.
