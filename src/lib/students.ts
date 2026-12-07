export const RESERVED_USERNAME = 'admin'

const ARABIC_TO_LATIN: Record<string, string> = {
  ا: 'a',
  أ: 'a',
  إ: 'i',
  آ: 'a',
  ب: 'b',
  ت: 't',
  ث: 'th',
  ج: 'j',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'dh',
  ر: 'r',
  ز: 'z',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'd',
  ط: 't',
  ظ: 'z',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'q',
  ك: 'k',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ه: 'h',
  و: 'w',
  ي: 'y',
  ى: 'a',
  ة: 'a',
  ء: '',
  ؤ: 'u',
  ئ: 'i',
}

/** Builds a latin username base from the first name (Arabic or Latin). */
export function toLatinBase(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] ?? ''
  let out = ''
  for (const ch of first) {
    if (/[a-zA-Z0-9]/.test(ch)) {
      out += ch.toLowerCase()
    } else if (ARABIC_TO_LATIN[ch]) {
      out += ARABIC_TO_LATIN[ch]
    }
  }
  return out.replace(/[^a-z0-9]/g, '')
}

/**
 * Auto-generates a username from the first name + last 3 digits of the
 * Student ID, adding a numeric suffix to keep it unique.
 */
export function generateUsername(
  fullName: string,
  studentId: string,
  existingUsernames: string[],
): string {
  const base = toLatinBase(fullName) || 'student'
  const digits = studentId.replace(/\D/g, '').slice(-3)
  const used = new Set(existingUsernames.map((u) => u.toLowerCase()))
  let candidate = `${base}${digits}`
  let suffix = 2
  while (used.has(candidate.toLowerCase())) {
    candidate = `${base}${digits}${suffix}`
    suffix += 1
  }
  return candidate
}

export function isUsernameTaken(
  username: string,
  existing: { id: string; username: string }[],
  ignoreId?: string,
): boolean {
  const value = username.trim().toLowerCase()
  return existing.some(
    (item) => item.id !== ignoreId && item.username.toLowerCase() === value,
  )
}

export function isStudentIdTaken(
  studentId: string,
  existing: { id: string; studentId: string }[],
  ignoreId?: string,
): boolean {
  const value = studentId.trim().toLowerCase()
  return existing.some(
    (item) => item.id !== ignoreId && item.studentId.toLowerCase() === value,
  )
}
