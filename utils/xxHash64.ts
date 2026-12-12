const XXH_PRIME64_1 = 0x9e3779b185ebca87n;
const XXH_PRIME64_2 = 0xc2b2ae3d27d4eb4fn;
const XXH_PRIME64_3 = 0x165667b19e3779f9n;
const XXH_PRIME64_4 = 0x85ebca77c2b2ae63n;
const XXH_PRIME64_5 = 0x27d4eb2f165667c5n;

const MASK64 = 0xffffffffffffffffn;

function rotl64(x: bigint, r: number): bigint {
    return ((x << BigInt(r)) | (x >> BigInt(64 - r))) & MASK64;
}

function mul64(a: bigint, b: bigint): bigint {
    return (a * b) & MASK64;
}

function readU64LE(view: DataView, offset: number): bigint {
    return view.getBigUint64(offset, true);
}

function readU32LE(view: DataView, offset: number): bigint {
    return BigInt(view.getUint32(offset, true));
}

function round(acc: bigint, input: bigint): bigint {
    acc = (acc + mul64(input, XXH_PRIME64_2)) & MASK64;
    acc = rotl64(acc, 31);
    acc = mul64(acc, XXH_PRIME64_1);
    return acc;
}

function mergeRound(acc: bigint, val: bigint): bigint {
    val = round(0n, val);
    acc ^= val;
    acc = (mul64(acc, XXH_PRIME64_1) + XXH_PRIME64_4) & MASK64;
    return acc;
}

function avalanche(hash: bigint): bigint {
    hash ^= hash >> 33n;
    hash = mul64(hash, XXH_PRIME64_2);
    hash ^= hash >> 29n;
    hash = mul64(hash, XXH_PRIME64_3);
    hash ^= hash >> 32n;
    return hash & MASK64;
}

/**
 * Computes the XXH64 hash of the provided data.
 *
 * @param buffer The data to hash.
 * @param seed The XXH64 seed.
 * @returns The 64-bit unsigned hash as a bigint.
 *
 * @example
 * ```ts
 * const hash: bigint = xxh64(payload);
 * view.setBigUint64(offset, hash, true);
 * ```
 */
export function xxh64(buffer: Buffer<ArrayBufferLike> | Uint8Array, seed: bigint = 0n): bigint {
    const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

    const len: number = buffer.length;
    let p: number = 0;
    let hash;

    if (len >= 32) {
        let v1: bigint = (seed + XXH_PRIME64_1 + XXH_PRIME64_2) & MASK64;
        let v2: bigint = (seed + XXH_PRIME64_2) & MASK64;
        let v3: bigint = seed & MASK64;
        let v4: bigint = (seed - XXH_PRIME64_1) & MASK64;

        const limit: number = len - 32;

        while (p <= limit) {
            v1 = round(v1, readU64LE(view, p));
            p += 8;
            v2 = round(v2, readU64LE(view, p));
            p += 8;
            v3 = round(v3, readU64LE(view, p));
            p += 8;
            v4 = round(v4, readU64LE(view, p));
            p += 8;
        }

        hash = (rotl64(v1, 1) + rotl64(v2, 7) + rotl64(v3, 12) + rotl64(v4, 18)) & MASK64;

        hash = mergeRound(hash, v1);
        hash = mergeRound(hash, v2);
        hash = mergeRound(hash, v3);
        hash = mergeRound(hash, v4);
    } else {
        hash = (seed + XXH_PRIME64_5) & MASK64;
    }

    hash = (hash + BigInt(len)) & MASK64;

    while (p + 8 <= len) {
        let k1: bigint = round(0n, readU64LE(view, p));

        hash ^= k1;
        hash = (rotl64(hash, 27) * XXH_PRIME64_1 + XXH_PRIME64_4) & MASK64;

        p += 8;
    }

    if (p + 4 <= len) {
        hash ^= mul64(readU32LE(view, p), XXH_PRIME64_1);
        hash = (mul64(rotl64(hash, 23), XXH_PRIME64_2) + XXH_PRIME64_3) & MASK64;
        p += 4;
    }

    while (p < len) {
        hash ^= mul64(BigInt(buffer[p]!), XXH_PRIME64_5);
        hash = mul64(rotl64(hash, 11), XXH_PRIME64_1);
        p++;
    }

    return avalanche(hash);
}
