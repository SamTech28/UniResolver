import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = 'https://opucrqgycrazhtngdfyz.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9wdWNycWd5Y3Jhemh0bmdkZnl6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0NTI0NjYsImV4cCI6MjA4NjAyODQ2Nn0.8Hq1ZztckRoBQd0_eIL8uLdxLuMky6QJ89AvxF7sDCk';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: {
    fetch: fetch,
  },
});
