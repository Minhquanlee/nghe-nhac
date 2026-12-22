// Vietnamese text without accents, for comparing and searching titles.
// Uses a lookup table instead of String.prototype.normalize so phones and Jest agree.

const ACCENTED: [string, string][] = [
  ['a', 'àáảãạăằắẳẵặâầấẩẫậ'],
  ['e', 'èéẻẽẹêềếểễệ'],
  ['i', 'ìíỉĩị'],
  ['o', 'òóỏõọôồốổỗộơờớởỡợ'],
  ['u', 'ùúủũụưừứửữự'],
  ['y', 'ỳýỷỹỵ'],
  ['d', 'đ'],
];

const PLAIN_LETTER = new Map<string, string>();
for (const [plain, accented] of ACCENTED) {
  for (const char of accented) {
    PLAIN_LETTER.set(char, plain);
  }
}

/** Lowercase, accent-free text with single spaces: "Người Lạ Ơi" → "nguoi la oi". */
export function normalizeVi(text: string): string {
  // Combining marks (U+0300–U+036F) cover decomposed text, including the horn of ư and ơ.
  const withoutMarks = text.toLowerCase().replace(/[\u0300-\u036f]/g, '');
  let out = '';
  for (const char of withoutMarks) {
    out += PLAIN_LETTER.get(char) ?? char;
  }
  return out.replace(/\s+/g, ' ').trim();
}
