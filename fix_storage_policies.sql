-- Fix Storage Policies for grievances bucket
-- Run this in Supabase SQL Editor

-- First, drop existing policies if they exist (optional - only if you want to recreate them)
-- DROP POLICY IF EXISTS "Authenticated users can upload grievances" ON storage.objects;
-- DROP POLICY IF EXISTS "Users can read their own grievance files" ON storage.objects;
-- DROP POLICY IF EXISTS "Users can delete their own grievance files" ON storage.objects;
-- DROP POLICY IF EXISTS "Users can update their own grievance files" ON storage.objects;

-- Policy 1: Allow authenticated users to upload files to their own folder
CREATE POLICY "Authenticated users can upload grievances"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'grievances' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy 2: Allow users to read their own files
CREATE POLICY "Users can read their own grievance files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'grievances' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy 3: Allow users to delete their own files
CREATE POLICY "Users can delete their own grievance files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'grievances' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy 4: Allow users to update their own files
CREATE POLICY "Users can update their own grievance files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'grievances' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- If you want public read access (optional), uncomment this:
-- CREATE POLICY "Public can read grievance files"
-- ON storage.objects
-- FOR SELECT
-- TO public
-- USING (bucket_id = 'grievances');
