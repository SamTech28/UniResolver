-- Run this entire script in Supabase Dashboard → SQL Editor (one time).
-- It creates the profiles table and RLS policies so signup works.

-- 1. Create the profiles table (id matches auth.users id)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  reg_number text
);

-- 2. Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 3. Drop existing policies if you re-run this script (optional)
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;

-- 4. Allow users to insert their own profile
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- 5. Allow users to update their own profile
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 6. Allow users to read their own profile
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

-- 7. Ensure registration number is unique (no two users can have same reg number)
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_reg_number_key;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_reg_number_key UNIQUE (reg_number);

-- 8. Function for signup to check if reg_number is already taken (callable by anonymous users)
CREATE OR REPLACE FUNCTION public.check_reg_number_available(reg_no text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (SELECT 1 FROM public.profiles WHERE reg_number = reg_no);
$$;
GRANT EXECUTE ON FUNCTION public.check_reg_number_available(text) TO anon;
GRANT EXECUTE ON FUNCTION public.check_reg_number_available(text) TO authenticated;
