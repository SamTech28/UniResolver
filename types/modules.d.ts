declare module '@supabase/supabase-js' {
  export function createClient(
    supabaseUrl: string,
    supabaseKey: string,
    options?: any
  ): any;
  export type Session = any;
  export type User = any;
}

declare module '@react-native-async-storage/async-storage' {
  const AsyncStorage: any;
  export default AsyncStorage;
}

declare module 'expo-router' {
  export const Slot: any;
  export const Tabs: any;
  export const Stack: any;
  export function useRouter(): any;
  export function useSegments(): any;
}

declare module '@expo/vector-icons' {
  export const Feather: any;
  export const Ionicons: any;
}
