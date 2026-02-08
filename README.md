# Campus Grievance Portal

A production-ready React Native application built with Expo Router, Supabase, and TypeScript for managing campus grievances.

## Features

- 🔐 Authentication (Login/Signup) with Supabase
- 📱 Tab-based navigation
- 📝 Create and view grievances
- 👤 User profile management
- 🎨 Modern UI with consistent theming

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Supabase (one time)

- Open **Supabase Dashboard** → [supabase.com/dashboard](https://supabase.com/dashboard) → your project.
- Get your **Project URL** and **anon public key**: **Settings** → **API**.
- In this repo, open `lib/supabase.ts` and ensure `supabaseUrl` and `supabaseAnonKey` are set to those values.

### 3. Create the `profiles` table (one time)

- In Supabase: **SQL Editor** → **New query**.
- Copy the entire contents of **`supabase/profiles-rls.sql`** and paste into the editor.
- Click **Run**. This creates the `profiles` table and RLS policies so signup works.

### 4. Avoid "Email rate limit exceeded" (one time, for dev)

- In Supabase: **Authentication** → **Providers** → **Email**.
- Turn **OFF** "Confirm email" and save.  
  Then signup won’t send emails and won’t hit the rate limit; users can sign in right after signing up.

### 5. Run the app

```bash
npm start
```

- Press **`a`** for Android emulator, **`i`** for iOS simulator, or scan the QR code with **Expo Go** on your phone.

### 6. ID card verification (signup)

Signup requires an **ID card image** so the app can verify the registration number via OCR.

- **Google Cloud Vision API key** (for OCR):  
  - Enable [Cloud Vision API](https://console.cloud.google.com/apis/library/vision.googleapis.com) and create an API key (APIs & Services → Credentials).  
  - In the project root create a **`.env`** file with:  
    `EXPO_PUBLIC_GOOGLE_VISION_API_KEY=your_api_key_here`  
  - Or set the same variable in **`app.config.js`** (see [Expo env vars](https://docs.expo.dev/guides/environment-variables/)).

- **Supabase**: Re-run **`supabase/profiles-rls.sql`** in the SQL Editor so the `profiles` table has a **unique** `reg_number` and the **`check_reg_number_available`** RPC (used to block duplicate registration numbers).

### 7. Test signup and login

1. App opens on the **Login** screen (or redirects there if not signed in).
2. Tap **"Don't have an account? Sign Up"** to go to signup.
3. On **Signup**: enter Full Name, Reg No, **upload ID card image** (photo where Reg No is visible), Email, Password (6+ chars) → **Create Account**.
4. The app checks: Reg No not already used, and Reg No on the ID card (OCR) matches the one entered. If either fails, an error is shown.
5. After success, tap **OK** → you’re on Login. Sign in with the same **Email** and **Password**.
6. After login you should be taken to the main app (Campus Grievances / tabs).

---

## How registration number is stored and checked

### Storing the registration number

1. **On signup** the user enters: Full Name, **Registration number**, Email, Password, and uploads an ID card image.
2. The app checks the reg number is **not already used** (see below), then verifies it matches the ID card via **OCR**, then calls Supabase Auth **signUp** and inserts/updates a row in the **`profiles`** table.
3. **Where it’s stored:** In Supabase, table **`public.profiles`**, column **`reg_number`** (text). Each row is one user; **`id`** is the auth user id, **`full_name`** and **`reg_number`** are from the signup form.
4. The database has a **UNIQUE constraint** on **`reg_number`**, so the same number cannot be stored for two different users.

### Checking “is this reg number already used?”

- During **signup**, before creating the account, the app calls a **Supabase RPC** (remote function): **`check_reg_number_available`**.
- **What it does:** The function runs in Supabase and checks: “Is there any row in `profiles` with this `reg_number`?”  
  - If **no** → returns **true** (available, signup can continue).  
  - If **yes** → returns **false** (already used, show “Registration number already used”).
- **Why RPC?** The app is not logged in yet, so it can’t read `profiles` directly (RLS would block it). The RPC runs with **SECURITY DEFINER** so it can read `profiles` and only return true/false, without exposing other data.

### If you see “Could not verify registration number”

That message means the **RPC call failed** (e.g. function missing or permission issue). Fix it by running the **full** SQL in Supabase so the function and permissions exist (see **Supabase: manual steps** below).

---

## Supabase: manual steps (fix “Could not verify registration number”)

Do this **once** in your Supabase project so signup can check reg numbers:

1. Open **[Supabase Dashboard](https://supabase.com/dashboard)** → your project.
2. Go to **SQL Editor** → **New query**.
3. Open the file **`supabase/profiles-rls.sql`** in this repo and copy **all** of its contents (from top to bottom).
4. Paste into the SQL Editor and click **Run**.

That script:

- Creates **`public.profiles`** (if not exists) with **`id`**, **`full_name`**, **`reg_number`**.
- Enables RLS and policies so users can only read/update their own profile.
- Adds a **UNIQUE** constraint on **`reg_number`** (no duplicate reg numbers).
- **Creates the function** **`public.check_reg_number_available(reg text)`** that returns true when no profile has that reg number.
- **Grants** **EXECUTE** on that function to **`anon`** and **`authenticated`** so the app can call it during signup (and elsewhere if needed).

If you already ran an older version of the script that didn’t include the function, run the **full** script again; it’s safe to re-run (it uses `CREATE OR REPLACE` and `DROP POLICY IF EXISTS` where needed).

---

### Troubleshooting: "Email rate limit exceeded" on signup

Supabase limits how many auth emails (e.g. signup confirmation) can be sent. To fix:

- **Option A (recommended for development):** In [Supabase Dashboard](https://supabase.com/dashboard) → **Authentication** → **Providers** → **Email**, turn **OFF** "Confirm email". Signups will work without sending an email, and users can sign in immediately.
- **Option B:** Wait a few minutes and try again (the rate limit resets after a short period).

## Project Structure

```
app/
  (auth)/
    login.tsx
    signup.tsx
    _layout.tsx
  (tabs)/
    index.tsx
    profile.tsx
    _layout.tsx
  create-grievance.tsx
  _layout.tsx
lib/
  supabase.ts
constants/
  Colors.ts
```

## Tech Stack

- React Native (Expo SDK 54)
- Expo Router (File-based routing)
- Supabase (Authentication & Database)
- TypeScript
- React Native Safe Area Context
