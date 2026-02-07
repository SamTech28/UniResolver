# Campus Grievance Portal

A production-ready React Native application built with Expo Router, Supabase, and TypeScript for managing campus grievances.

## Features

- 🔐 Authentication (Login/Signup) with Supabase
- 📱 Tab-based navigation
- 📝 Create and view grievances
- 👤 User profile management
- 🎨 Modern UI with consistent theming

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure Supabase:
   - Open `lib/supabase.ts`
   - Replace `YOUR_SUPABASE_URL` and `YOUR_SUPABASE_KEY` with your Supabase project credentials

3. Set up your Supabase database:
   - Create a `profiles` table with columns: `id` (uuid, primary key), `full_name` (text), `reg_number` (text)
   - Create a `grievances` table with columns: `id` (uuid, primary key), `category` (text), `description` (text), `status` (text), `created_at` (timestamp), `user_id` (uuid, foreign key to auth.users)

4. Run the app:
```bash
npm start
```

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
