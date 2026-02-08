import { GoogleGenerativeAI } from '@google/generative-ai';
import { GEMINI_API_KEY } from './config';

const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

const PROMPT = `You are analyzing a student ID card image. Your task is to find and extract the Registration Number or Roll Number.

Look for labels like:
- "Regd No", "Regd. No", "Reg No", "Registration No"
- "Roll No", "Roll Number", "Roll"
- "Student ID", "ID No", "Enrollment No"

IMPORTANT: Return ONLY the alphanumeric value itself (e.g., "ABC123", "2024/12345", "ROLL-2024-123"). 
- Do NOT include the label (no "Reg No:", "Roll:", etc.)
- Do NOT add explanations or extra text
- Do NOT use quotes or periods
- If the number has spaces/dashes/slashes, keep them as-is

Examples of correct responses:
- If you see "Reg No: ABC123" → return: ABC123
- If you see "Roll Number 2024/12345" → return: 2024/12345
- If you see "Registration No. XYZ-2024" → return: XYZ-2024

If you cannot find a registration or roll number, return exactly: "NOT_FOUND"`;

/**
 * Try to pull out a reg/roll number from Gemini's raw text (which might include labels or extra words).
 */
function parseRegNumberFromResponse(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;

  // Check for explicit "NOT_FOUND" response
  if (/NOT[_\s-]?FOUND/i.test(t)) return null;

  // Remove common prefixes/suffixes that Gemini might add
  let cleaned = t
    .replace(/^(?:the\s+)?(?:registration|reg|roll|student\s+id|enrollment)\s*(?:number|no\.?)?\s*[:\-]?\s*/i, '')
    .replace(/\s*(?:is|are|equals?|:)\s*/i, '')
    .replace(/^["'`]|["'`]$/g, '')
    .trim();

  // Already looks like a clean single token (alphanumeric + /, -, _, spaces)
  if (/^[A-Za-z0-9\/\-_\s]+$/.test(cleaned) && cleaned.length >= 2 && cleaned.length <= 30) {
    const normalized = cleaned.replace(/\s+/g, ' ').trim();
    if (normalized.length >= 2) return normalized;
  }

  // Pattern 1: "Reg No: ABC123" or "Roll Number: 2024/12345"
  const labelPatterns = [
    /(?:reg(?:istration|d)?\s*\.?\s*no\.?|roll\s*\.?\s*no\.?|enrollment\s*\.?\s*no\.?|student\s*id|id\s*no\.?)\s*[:\-]?\s*([A-Za-z0-9\/\-_\s]{2,30})/i,
    /(?:number|no\.?|#)\s*[:\-]?\s*([A-Za-z0-9\/\-_\s]{2,30})/i,
  ];

  for (const pattern of labelPatterns) {
    const match = cleaned.match(pattern);
    if (match && match[1]) {
      const candidate = match[1].trim().replace(/\s+/g, ' ');
      if (candidate.length >= 2 && candidate.length <= 30) return candidate;
    }
  }

  // Pattern 2: Common formats like ABC123, 2024/12345, ROLL-2024-123
  const formatPatterns = [
    /([A-Za-z]{1,6}[\-\/]?\d{3,})/, // ABC123, ABC-123, ABC/123
    /(\d{4}[\-\/]?\d{3,})/,         // 2024/12345, 2024-12345
    /([A-Za-z]{2,}[\-\/]?\d{2,})/,  // ROLL-2024-123
    /(\d{6,})/,                      // Pure numeric like 202412345
    /([A-Za-z0-9]{4,30})/,          // Any alphanumeric 4+ chars
  ];

  for (const pattern of formatPatterns) {
    const match = cleaned.match(pattern);
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (candidate.length >= 2 && candidate.length <= 30) return candidate;
    }
  }

  // Last resort: extract longest alphanumeric segment
  const segments = cleaned
    .split(/[\s,.;:()\[\]{}]+/)
    .filter(s => /[A-Za-z0-9]/.test(s) && s.length >= 2 && s.length <= 30);
  
  if (segments.length > 0) {
    const best = segments.sort((a, b) => {
      // Prefer segments that look like IDs (mix of letters and numbers)
      const aScore = /[A-Za-z]/.test(a) && /\d/.test(a) ? 2 : 1;
      const bScore = /[A-Za-z]/.test(b) && /\d/.test(b) ? 2 : 1;
      if (aScore !== bScore) return bScore - aScore;
      return b.length - a.length;
    })[0];
    return best;
  }

  return null;
}

/**
 * Extract Registration Number (or Roll Number) from an ID card image using Gemini.
 * @param base64Image - Base64-encoded image string (no data URL prefix)
 * @returns The extracted reg/roll number, or null if not found or on error
 */
export async function extractRegNumber(base64Image: string): Promise<string | null> {
  if (!genAI) {
    throw new Error(
      'Gemini API key is missing. Add EXPO_PUBLIC_GEMINI_API_KEY to your .env to enable ID card extraction.'
    );
  }

  if (!base64Image?.trim()) {
    return null;
  }

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    // Try both JPEG and PNG (ImagePicker might return either)
    const mimeTypes = ['image/jpeg', 'image/png'];
    
    for (const mimeType of mimeTypes) {
      try {
        const result = await model.generateContent([
          {
            inlineData: {
              mimeType,
              data: base64Image,
            },
          },
          PROMPT,
        ]);

        const response = result.response;
        const text = response.text()?.trim();

        if (!text) continue;

        const extracted = parseRegNumberFromResponse(text);
        if (extracted) {
          console.log('[Gemini] Extracted reg number:', extracted, 'from response:', text);
          return extracted;
        }
        
        // If parsing failed but we got text, try using first 30 chars as fallback
        const fallback = text.slice(0, 30).trim();
        if (fallback.length >= 2 && /[A-Za-z0-9]/.test(fallback)) {
          console.log('[Gemini] Using fallback:', fallback);
          return fallback;
        }
      } catch (err) {
        // If JPEG fails, try PNG
        if (mimeType === 'image/jpeg' && mimeTypes.length > 1) {
          continue;
        }
        console.error('[Gemini] Error with', mimeType, ':', err);
        throw err;
      }
    }

    return null;
  } catch (err) {
    console.error('[Gemini] Extraction failed:', err);
    // Re-throw so signup screen can show a helpful error
    throw new Error(
      err instanceof Error 
        ? `Failed to read ID card: ${err.message}` 
        : 'Failed to connect to Gemini API. Check your internet connection and API key.'
    );
  }
}
