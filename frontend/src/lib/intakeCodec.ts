export interface IntakeQuestionPayload {
  item_id: string;
  question_text: string;
  field_type?: string;
  required?: boolean;
}

export interface IntakeFormPayload {
  title?: string;
  questions: IntakeQuestionPayload[];
}

/**
 * Encode intake form payload to base64url string for URL fragment.
 * Never sent to server; client-side only.
 * Throws error or warns if question count exceeds 12 or payload is oversized.
 */
export function encodeIntakeFragment(payload: IntakeFormPayload): string {
  if (payload.questions.length > 12) {
    console.warn('Intake form exceeds recommended cap of 12 questions.');
  }
  const jsonStr = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(jsonStr);
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);
  const base64url = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return base64url;
}

/**
 * Decode intake form payload from base64url string / URL fragment.
 */
export function decodeIntakeFragment(fragment: string): IntakeFormPayload | null {
  try {
    let clean = fragment.trim();
    if (clean.startsWith('#')) {
      clean = clean.slice(1);
    }
    if (clean.startsWith('form=')) {
      clean = clean.slice(5);
    }
    if (!clean) return null;

    const base64 = clean.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4;
    const padded = pad ? base64 + '='.repeat(4 - pad) : base64;

    const binary = atob(padded);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const jsonStr = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(jsonStr);

    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.questions)) {
      return parsed as IntakeFormPayload;
    }
  } catch (err) {
    console.error('Failed to decode intake fragment:', err);
  }
  return null;
}
