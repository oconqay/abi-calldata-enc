/**
 * ABI calldata encoder.
 *
 * Keccak-256 and head/tail argument encoding for the common Solidity value
 * types, implemented with Node built-ins only.
 */

export type AbiInput = { name: string; type: string };

export type AbiFunction = {
  type?: string;
  name: string;
  inputs?: AbiInput[];
  outputs?: AbiInput[];
};

const MASK64 = (1n << 64n) - 1n;

const ROTATION: bigint[] = [
  0n, 1n, 62n, 28n, 27n,
  36n, 44n, 6n, 55n, 20n,
  3n, 10n, 43n, 25n, 39n,
  41n, 45n, 15n, 21n, 8n,
  18n, 2n, 61n, 56n, 14n,
];

const ROUND_CONSTANTS: bigint[] = [
  0x0000000000000001n,
  0x0000000000008082n,
  0x800000000000808an,
  0x8000000080008000n,
  0x000000000000808bn,
  0x0000000080000001n,
  0x8000000080008081n,
  0x8000000000008009n,
  0x000000000000008an,
  0x0000000000000088n,
  0x0000000080008009n,
  0x000000008000000an,
  0x000000008000808bn,
  0x800000000000008bn,
  0x8000000000008089n,
  0x8000000000008003n,
  0x8000000000008002n,
  0x8000000000000080n,
  0x000000000000800an,
  0x800000008000000an,
  0x8000000080008081n,
  0x8000000000008080n,
  0x0000000080000001n,
  0x8000000080008008n,
];

function rotl(value: bigint, shift: bigint): bigint {
  if (shift === 0n) return value & MASK64;
  return ((value << shift) | (value >> (64n - shift))) & MASK64;
}

function permute(state: bigint[]): void {
  const columns = new Array<bigint>(5).fill(0n);
  const lanes = new Array<bigint>(25).fill(0n);
  for (let round = 0; round < 24; round += 1) {
    for (let x = 0; x < 5; x += 1) {
      columns[x] = state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
    }
    for (let x = 0; x < 5; x += 1) {
      const delta = columns[(x + 4) % 5] ^ rotl(columns[(x + 1) % 5], 1n);
      for (let y = 0; y < 25; y += 5) state[x + y] ^= delta;
    }
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        lanes[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(state[x + 5 * y], ROTATION[x + 5 * y]);
      }
    }
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        const i = x + 5 * y;
        const a = lanes[((x + 1) % 5) + 5 * y];
        const b = lanes[((x + 2) % 5) + 5 * y];
        state[i] = lanes[i] ^ (~a & MASK64 & b);
      }
    }
    state[0] ^= ROUND_CONSTANTS[round];
  }
}

function keccak256(input: Uint8Array): Uint8Array {
  const rate = 136;
  const blocks = Math.ceil((input.length + 1) / rate);
  const padded = new Uint8Array(blocks * rate);
  padded.set(input);
  padded[input.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;
  const state = new Array<bigint>(25).fill(0n);
  for (let offset = 0; offset < padded.length; offset += rate) {
    for (let lane = 0; lane < rate / 8; lane += 1) {
      let value = 0n;
      for (let byte = 7; byte >= 0; byte -= 1) {
        value = (value << 8n) | BigInt(padded[offset + lane * 8 + byte]);
      }
      state[lane] ^= value;
    }
    permute(state);
  }
  const digest = new Uint8Array(32);
  for (let lane = 0; lane < 4; lane += 1) {
    let value = state[lane];
    for (let byte = 0; byte < 8; byte += 1) {
      digest[lane * 8 + byte] = Number(value & 0xffn);
      value >>= 8n;
    }
  }
  return digest;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

function word(hex: string): string {
  return hex.padStart(64, "0").slice(-64);
}

export function functionSelector(signature: string): string {
  const digest = keccak256(new TextEncoder().encode(signature));
  return "0x" + bytesToHex(digest).slice(0, 8);
}

function isDynamic(type: string): boolean {
  return type === "bytes" || type === "string";
}

function encodeUint(value: bigint, bits: number): string {
  if (value < 0n) throw new Error("uint value must be non-negative");
  if (value >= 1n << BigInt(bits)) throw new Error(`value exceeds uint${bits}`);
  return word(value.toString(16));
}

function encodeInt(value: bigint, bits: number): string {
  const limit = 1n << BigInt(bits);
  if (value < -(limit >> 1n) || value >= limit >> 1n) {
    throw new Error(`value out of range for int${bits}`);
  }
  return word((value < 0n ? limit + value : value).toString(16));
}

function encodeAddress(value: string): string {
  const body = value.startsWith("0x") ? value.slice(2) : value;
  if (!/^[0-9a-fA-F]{40}$/.test(body)) throw new Error(`invalid address: ${value}`);
  return word(body.toLowerCase());
}

function encodeBool(value: string): string {
  if (value === "true" || value === "1") return word("1");
  if (value === "false" || value === "0") return word("0");
  throw new Error(`invalid bool: ${value}`);
}

function encodeFixedBytes(type: string, value: string): string {
  const size = Number(type.slice(5));
  const body = value.startsWith("0x") ? value.slice(2) : value;
  if (body.length !== size * 2 || !/^[0-9a-fA-F]*$/.test(body)) {
    throw new Error(`invalid ${type}: ${value}`);
  }
  return word(body.toLowerCase());
}

function encodeStaticValue(type: string, value: string): string {
  if (type === "address") return encodeAddress(value);
  if (type === "bool") return encodeBool(value);
  if (type.startsWith("uint")) return encodeUint(BigInt(value), Number(type.slice(4) || "256"));
  if (type.startsWith("int")) return encodeInt(BigInt(value), Number(type.slice(3) || "256"));
  if (type.startsWith("bytes")) return encodeFixedBytes(type, value);
  throw new Error(`unsupported type: ${type}`);
}

function encodeDynamicValue(type: string, value: string): string {
  let payload: string;
  if (type === "string") {
    payload = bytesToHex(new TextEncoder().encode(value));
  } else {
    const body = value.startsWith("0x") ? value.slice(2) : value;
    if (body.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(body)) {
      throw new Error(`invalid bytes: ${value}`);
    }
    payload = body.toLowerCase();
  }
  const length = word((payload.length / 2).toString(16));
  const padding = Math.ceil(payload.length / 64) * 64;
  return length + payload.padEnd(padding, "0");
}

export function encodeArguments(inputs: AbiInput[], values: string[]): string {
  if (inputs.length !== values.length) {
    throw new Error(`expected ${inputs.length} arguments, received ${values.length}`);
  }
  const heads: string[] = [];
  const tails: string[] = [];
  let offset = inputs.length * 32;
  for (let i = 0; i < inputs.length; i += 1) {
    const type = inputs[i].type;
    if (isDynamic(type)) {
      const tail = encodeDynamicValue(type, values[i]);
      heads.push(word(offset.toString(16)));
      tails.push(tail);
      offset += tail.length / 2;
    } else {
      heads.push(encodeStaticValue(type, values[i]));
    }
  }
  return heads.join("") + tails.join("");
}

export function canonicalSignature(fn: AbiFunction): string {
  const types = (fn.inputs ?? []).map((input) => input.type);
  return `${fn.name}(${types.join(",")})`;
}

export function encodeCalldata(fn: AbiFunction, values: string[]): string {
  return functionSelector(canonicalSignature(fn)) + encodeArguments(fn.inputs ?? [], values);
}

export function parseAbi(text: string): AbiFunction[] {
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error("ABI must be a JSON array");
  return parsed.filter((entry): entry is AbiFunction => {
    if (typeof entry !== "object" || entry === null) return false;
    const candidate = entry as AbiFunction;
    return candidate.type === "function" && typeof candidate.name === "string";
  });
}

export function findFunction(abi: AbiFunction[], name: string): AbiFunction {
  const match = abi.find((entry) => entry.name === name);
  if (!match) throw new Error(`function not found: ${name}`);
  return match;
}
