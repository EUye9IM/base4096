import { CHARSET, CHAR_MAP } from "./charset";

const PAD = "=";

function encodeGroup(b0: number, b1: number, b2: number): [string, string] {
  const value = (b0 << 16) | (b1 << 8) | b2;
  const hi = value >>> 12;
  const lo = value & 0xfff;
  return [CHARSET[hi], CHARSET[lo]];
}

export function encode(data: Uint8Array): string {
  const len = data.length;
  const full = (len / 3) | 0;
  const rem = len % 3;
  let out = "";

  for (let i = 0; i < full; i++) {
    const off = i * 3;
    const [c0, c1] = encodeGroup(data[off], data[off + 1], data[off + 2]);
    out += c0 + c1;
  }

  if (rem === 1) {
    const b = data[len - 1];
    const idx = b << 4;
    out += CHARSET[idx] + PAD + PAD;
  } else if (rem === 2) {
    const b0 = data[len - 2];
    const b1 = data[len - 1];
    const value = (b0 << 16) | (b1 << 8);
    const hi = value >>> 12;
    const lo = value & 0xfff;
    out += CHARSET[hi] + CHARSET[lo] + PAD;
  }

  return out;
}

export function decode(encoded: string): Uint8Array {
  let s = encoded;
  let padLen = 0;
  while (s.endsWith(PAD)) {
    padLen++;
    s = s.substring(0, s.length - 1);
  }

  const chars = [...s];
  const charLen = chars.length;

  const fullPairs = (charLen / 2) | 0;
  const extraChar = charLen - fullPairs * 2; // 0 or 1
  let outLen: number;
  if (padLen === 0) {
    outLen = fullPairs * 3;
  } else if (padLen === 1) {
    outLen = fullPairs * 3 - 1;
  } else {
    outLen = fullPairs * 3 + extraChar;
  }

  const out = new Uint8Array(outLen);
  let pos = 0;

  for (let i = 0; i < fullPairs; i++) {
    const c0 = chars[i * 2];
    const c1 = chars[i * 2 + 1];
    const idx0 = CHAR_MAP.get(c0);
    const idx1 = CHAR_MAP.get(c1);
    if (idx0 === undefined || idx1 === undefined) {
      throw new Error(
        `Invalid character at position ${i * 2}: ${c0}, ${c1}`
      );
    }
    const value = (idx0 << 12) | idx1;
    out[pos++] = (value >> 16) & 0xff;
    out[pos++] = (value >> 8) & 0xff;
    if (pos < outLen) {
      out[pos++] = value & 0xff;
    }
  }

  // Handle remaining chars (for padLen=1 or padLen=2 cases)
  const extraStart = fullPairs * 2;
  if (extraStart < charLen) {
    if (padLen === 2) {
      // 1 extra char → 1 byte (upper 8 bits of 12-bit value)
      const c = chars[extraStart];
      const idx = CHAR_MAP.get(c);
      if (idx === undefined) {
        throw new Error(`Invalid character at position ${extraStart}: ${c}`);
      }
      out[pos++] = idx >>> 4;
    } else if (padLen === 1) {
      // 2 extra chars → 2 bytes (upper 16 bits of 24-bit value)
      const c0 = chars[extraStart];
      const c1 = chars[extraStart + 1];
      const idx0 = CHAR_MAP.get(c0);
      const idx1 = CHAR_MAP.get(c1);
      if (idx0 === undefined || idx1 === undefined) {
        throw new Error(
          `Invalid character at position ${extraStart}: ${c0}, ${c1}`
        );
      }
      const value = (idx0 << 12) | idx1;
      out[pos++] = (value >> 16) & 0xff;
      out[pos++] = (value >> 8) & 0xff;
    }
  }

  return out;
}

export function encodeString(str: string): string {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(str);
  return encode(bytes);
}

export function decodeToString(encoded: string): string {
  const bytes = decode(encoded);
  const decoder = new TextDecoder();
  return decoder.decode(bytes);
}
