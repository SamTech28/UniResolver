-- Fix: "could not find public.check_reg_number_available"
-- Run ALL of this in Supabase Dashboard → SQL Editor, then click RUN.

-- Step 1: Drop if exists (so we create it fresh in public schema)
DROP FUNCTION IF EXISTS public.check_reg_number_available(text);

-- Step 2: Create function in PUBLIC schema (required for Supabase RPC)
CREATE FUNCTION public.check_reg_number_available(reg_no text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (SELECT 1 FROM public.profiles WHERE reg_number = reg_no);
$$;

-- Step 3: Allow app to call it (anon = not logged in, e.g. during signup)
GRANT EXECUTE ON FUNCTION public.check_reg_number_available(text) TO anon;
GRANT EXECUTE ON FUNCTION public.check_reg_number_available(text) TO authenticated;

-- After running: wait 1–2 minutes or restart the project (Settings → General → Restart)
-- so the schema cache refreshes and the API can find the function.
