/**
 * Optional: set EXPO_PUBLIC_GOOGLE_VISION_API_KEY in .env for ID card OCR (Vision API).
 * Get key from Google Cloud Console → APIs & Services → Credentials.
 */
export const GOOGLE_VISION_API_KEY =
  process.env.EXPO_PUBLIC_GOOGLE_VISION_API_KEY ?? '';

/**
 * Gemini API key for ID card reg number extraction.
 * Set EXPO_PUBLIC_GEMINI_API_KEY in .env, or paste key below for a quick fix.
 * Get key from https://aistudio.google.com/apikey
 */
export const GEMINI_API_KEY =
  process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '';
