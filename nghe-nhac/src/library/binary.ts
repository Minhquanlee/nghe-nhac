// Reads numbers and text out of file bytes. No TextDecoder: it is not available everywhere
// React Native runs.

export function uint32(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset] * 0x1000000 + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3]
  );
}

export function matchesAscii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (offset + text.length > bytes.length) {
    return false;
  }
  for (let i = 0; i < text.length; i++) {
    if (bytes[offset + i] !== text.charCodeAt(i)) {
      return false;
    }
  }
  return true;
}

export function decodeLatin1(bytes: Uint8Array, start: number, end: number): string {
  let out = '';
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

export function decodeUtf16(
  bytes: Uint8Array,
  start: number,
  end: number,
  littleEndian: boolean,
): string {
  let out = '';
  for (let i = start; i + 1 < end; i += 2) {
    out += String.fromCharCode(
      littleEndian ? bytes[i] | (bytes[i + 1] << 8) : (bytes[i] << 8) | bytes[i + 1],
    );
  }
  return out;
}

export function decodeUtf8(bytes: Uint8Array, start: number, end: number): string {
  let out = '';
  let i = start;
  while (i < end) {
    const first = bytes[i];
    let codePoint: number;
    let length: number;
    if (first < 0x80) {
      codePoint = first;
      length = 1;
    } else if (first >= 0xc2 && first < 0xe0) {
      codePoint = first & 0x1f;
      length = 2;
    } else if (first >= 0xe0 && first < 0xf0) {
      codePoint = first & 0x0f;
      length = 3;
    } else if (first >= 0xf0 && first < 0xf5) {
      codePoint = first & 0x07;
      length = 4;
    } else {
      out += '\ufffd';
      i += 1;
      continue;
    }
    if (i + length > end) {
      out += '\ufffd';
      break;
    }
    let valid = true;
    for (let k = 1; k < length; k++) {
      const next = bytes[i + k];
      if ((next & 0xc0) !== 0x80) {
        valid = false;
        break;
      }
      codePoint = (codePoint << 6) | (next & 0x3f);
    }
    if (!valid) {
      out += '\ufffd';
      i += 1;
      continue;
    }
    out += String.fromCodePoint(codePoint);
    i += length;
  }
  return out;
}
