import { GOOGLE_VISION_API_KEY } from './config';

const VISION_API_URL = 'https://vision.googleapis.com/v1/images:annotate';

/**
 * Extract text from an image using Google Cloud Vision API (OCR).
 * Returns full extracted text or empty string on failure.
 */
export async function extractTextFromImage(base64Image: string): Promise<string> {
  if (!GOOGLE_VISION_API_KEY) {
    throw new Error(
      'Google Vision API key is missing. Add EXPO_PUBLIC_GOOGLE_VISION_API_KEY to your .env or app.config.js to enable ID card verification.'
    );
  }

  const body = {
    requests: [
      {
        image: { content: base64Image },
        features: [{ type: 'TEXT_DETECTION' }],
      },
    ],
  };

  const res = await fetch(`${VISION_API_URL}?key=${GOOGLE_VISION_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OCR failed: ${res.status} ${err}`);
  }

  const data = (await res.json()) as {
    responses?: Array<{
      fullTextAnnotation?: { text?: string };
      textAnnotations?: Array<{ description?: string }>;
    }>;
  };

  const text =
    data.responses?.[0]?.fullTextAnnotation?.text ??
    data.responses?.[0]?.textAnnotations?.[0]?.description ??
    '';

  return text;
}

/**
 * Normalize a string for comparison: uppercase, trim, remove spaces/dashes/underscores.
 */
export function normalizeForMatch(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/[\s\-_]/g, '');
}

/**
 * Check if the given reg number appears in the OCR text (normalized comparison).
 */
export function regNumberMatchesOcrText(regNumber: string, ocrText: string): boolean {
  const normalizedReg = normalizeForMatch(regNumber);
  const normalizedOcr = normalizeForMatch(ocrText);
  if (!normalizedReg) return false;
  // Exact match or reg number appears as a word in OCR text
  return (
    normalizedOcr === normalizedReg ||
    normalizedOcr.includes(normalizedReg) ||
    new RegExp(`\\b${escapeRegExp(normalizedReg)}\\b`).test(normalizedOcr)
  );
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
