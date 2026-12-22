/**
 * Browsers expose `crypto.subtle` and `crypto.randomUUID` only on HTTPS and
 * localhost. Opened over plain HTTP on a local network, the router could not
 * compute its cache key (a SHA-256 digest that protects nothing) and new decks
 * could not get an id. This supplies those two functions where they are missing.
 */
const primes = (() => {
  const found: number[] = [];
  for (let candidate = 2; found.length < 64; candidate++) {
    if (found.every((prime) => candidate % prime)) found.push(candidate);
  }
  return found;
})();
const fraction = (value: number) => Math.floor((value - Math.floor(value)) * 2 ** 32);
const INITIAL = primes.slice(0, 8).map((prime) => fraction(Math.sqrt(prime)));
const ROUND = primes.map((prime) => fraction(Math.cbrt(prime)));
const rotate = (value: number, bits: number) => (value >>> bits) | (value << (32 - bits));

export function sha256(input: Uint8Array): Uint8Array<ArrayBuffer> {
  const padded = new Uint8Array(Math.ceil((input.length + 9) / 64) * 64);
  padded.set(input);
  padded[input.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(input.length / 2 ** 29));
  view.setUint32(padded.length - 4, (input.length << 3) >>> 0);

  const hash = Uint32Array.from(INITIAL);
  const words = new Uint32Array(64);
  for (let block = 0; block < padded.length; block += 64) {
    for (let index = 0; index < 64; index++) {
      if (index < 16) {
        words[index] = view.getUint32(block + index * 4);
        continue;
      }
      const early = words[index - 15];
      const late = words[index - 2];
      words[index] = words[index - 16] + words[index - 7]
        + (rotate(early, 7) ^ rotate(early, 18) ^ (early >>> 3))
        + (rotate(late, 17) ^ rotate(late, 19) ^ (late >>> 10));
    }
    let [a, b, c, d, e, f, g, h] = hash;
    for (let index = 0; index < 64; index++) {
      const first = (h + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) + ((e & f) ^ (~e & g)) + ROUND[index] + words[index]) | 0;
      const second = ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [h, g, f, e, d, c, b, a] = [g, f, e, (d + first) | 0, c, b, a, (first + second) | 0];
    }
    [a, b, c, d, e, f, g, h].forEach((value, index) => { hash[index] += value; });
  }

  const digest = new Uint8Array(32);
  hash.forEach((value, index) => new DataView(digest.buffer).setUint32(index * 4, value));
  return digest;
}

export function randomUUID(source: Pick<Crypto, "getRandomValues">) {
  const bytes = source.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function installCryptoFallback(target: Crypto) {
  if (!target.subtle) {
    const digest = async (algorithm: AlgorithmIdentifier, data: BufferSource) => {
      const name = typeof algorithm === "string" ? algorithm : algorithm.name;
      if (name.toUpperCase() !== "SHA-256") throw new Error(`${name} is unavailable over HTTP`);
      const bytes = ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data);
      return sha256(bytes).buffer;
    };
    Object.defineProperty(target, "subtle", { configurable: true, value: { digest } });
  }
  if (!target.randomUUID) {
    Object.defineProperty(target, "randomUUID", { configurable: true, value: () => randomUUID(target) });
  }
}

if (typeof window !== "undefined" && window.crypto) installCryptoFallback(window.crypto);
