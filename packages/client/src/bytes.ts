const U64_MAX = (1n << 64n) - 1n;
const I64_MIN = -(1n << 63n);
const I64_MAX = (1n << 63n) - 1n;
const U32_MAX = 0xffff_ffff;
const I32_MIN = -0x8000_0000;
const I32_MAX = 0x7fff_ffff;

export class ByteWriter {
  readonly #chunks: Uint8Array[] = [];
  #length = 0;

  get length(): number {
    return this.#length;
  }

  u8(value: number): this {
    if (!Number.isInteger(value) || value < 0 || value > 0xff) {
      throw new RangeError("u8 out of range");
    }
    return this.bytes(new Uint8Array([value]));
  }

  bool(value: boolean): this {
    return this.u8(value ? 1 : 0);
  }

  u32(value: number): this {
    if (!Number.isInteger(value) || value < 0 || value > U32_MAX) {
      throw new RangeError("u32 out of range");
    }
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setUint32(0, value, true);
    return this.bytes(bytes);
  }

  i32(value: number): this {
    if (!Number.isInteger(value) || value < I32_MIN || value > I32_MAX) {
      throw new RangeError("i32 out of range");
    }
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setInt32(0, value, true);
    return this.bytes(bytes);
  }

  u64(value: bigint): this {
    if (value < 0n || value > U64_MAX) {
      throw new RangeError("u64 out of range");
    }
    const bytes = new Uint8Array(8);
    new DataView(bytes.buffer).setBigUint64(0, value, true);
    return this.bytes(bytes);
  }

  i64(value: bigint): this {
    if (value < I64_MIN || value > I64_MAX) {
      throw new RangeError("i64 out of range");
    }
    const bytes = new Uint8Array(8);
    new DataView(bytes.buffer).setBigInt64(0, value, true);
    return this.bytes(bytes);
  }

  bytes(value: ArrayLike<number>): this {
    const copy = new Uint8Array(value);
    this.#chunks.push(copy);
    this.#length += copy.length;
    return this;
  }

  finish(): Uint8Array {
    const result = new Uint8Array(this.#length);
    let offset = 0;
    for (const chunk of this.#chunks) {
      result.set(chunk, offset);
      offset += chunk.length;
    }
    return result;
  }
}

export class ByteReader {
  readonly #data: Uint8Array;
  #offset = 0;

  constructor(data: Readonly<Uint8Array>) {
    this.#data = new Uint8Array(data);
  }

  get offset(): number {
    return this.#offset;
  }

  get remaining(): number {
    return this.#data.length - this.#offset;
  }

  u8(): number {
    const value = this.#data[this.#offset];
    if (value === undefined) throw new RangeError("truncated u8");
    this.#offset += 1;
    return value;
  }

  u16(): number {
    this.#require(2);
    const value = new DataView(
      this.#data.buffer,
      this.#data.byteOffset + this.#offset,
      2,
    ).getUint16(0, true);
    this.#offset += 2;
    return value;
  }

  u32(): number {
    this.#require(4);
    const value = new DataView(
      this.#data.buffer,
      this.#data.byteOffset + this.#offset,
      4,
    ).getUint32(0, true);
    this.#offset += 4;
    return value;
  }

  i32(): number {
    this.#require(4);
    const value = new DataView(
      this.#data.buffer,
      this.#data.byteOffset + this.#offset,
      4,
    ).getInt32(0, true);
    this.#offset += 4;
    return value;
  }

  u64(): bigint {
    this.#require(8);
    const value = new DataView(
      this.#data.buffer,
      this.#data.byteOffset + this.#offset,
      8,
    ).getBigUint64(0, true);
    this.#offset += 8;
    return value;
  }

  i64(): bigint {
    this.#require(8);
    const value = new DataView(
      this.#data.buffer,
      this.#data.byteOffset + this.#offset,
      8,
    ).getBigInt64(0, true);
    this.#offset += 8;
    return value;
  }

  bytes(length: number): Uint8Array {
    if (!Number.isSafeInteger(length) || length < 0) {
      throw new RangeError("invalid byte length");
    }
    this.#require(length);
    const value = this.#data.slice(this.#offset, this.#offset + length);
    this.#offset += length;
    return value;
  }

  expectEof(): void {
    if (this.remaining !== 0) throw new RangeError("trailing bytes");
  }

  #require(length: number): void {
    if (length > this.remaining) throw new RangeError("truncated bytes");
  }
}

export function bytesEqual(
  left: ArrayLike<number>,
  right: ArrayLike<number>,
): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
}

export function bytesToHex(value: ArrayLike<number>): string {
  return Array.from(value, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export function hexToBytes(value: string, expectedLength?: number): Uint8Array {
  const normalized = value.startsWith("0x") ? value.slice(2) : value;
  if (!/^[0-9a-f]*$/u.test(normalized) || normalized.length % 2 !== 0) {
    throw new TypeError("expected lowercase hexadecimal bytes");
  }
  const result = new Uint8Array(normalized.length / 2);
  for (let index = 0; index < result.length; index += 1) {
    result[index] = Number.parseInt(
      normalized.slice(index * 2, index * 2 + 2),
      16,
    );
  }
  if (expectedLength !== undefined && result.length !== expectedLength) {
    throw new RangeError(`expected ${String(expectedLength)} bytes`);
  }
  return result;
}
