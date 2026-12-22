// Conversion helpers introduced by the Java -> TypeScript port.
//
// Java `char` is a UTF-16 code unit (a number).  The port keeps that model:
// chars are numbers, char[] is number[], while Java String maps to the
// immutable JavaScript string.  These helpers are the bridge between the two.
namespace Conv {
	/** Java: str.toCharArray() */
	export function stringToChars(s: string): number[] {
		const result = new Array<number>(s.length);
		for (let i = 0; i < s.length; i++) result[i] = s.charCodeAt(i);
		return result;
	}

	/** Java: new String(chars) / new String(chars, offset, count) */
	export function charsToString(chars: number[] | null | undefined, offset: number = 0, count?: number): string {
		if (chars == null) return "";
		if (count === undefined) count = chars.length - offset;
		if (count <= 0) return "";
		const parts: string[] = [];
		let result = "";
		for (let i = 0; i < count; i++) {
			parts.push(String.fromCharCode(chars[offset + i] & 0xffff));
			if (parts.length >= 4096) {
				result += parts.join("");
				parts.length = 0;
			}
		}
		if (parts.length > 0) result += parts.join("");
		return result;
	}

	/** Java: str.charAt(i) (returns a char, i.e. a UTF-16 code unit) */
	export function charAt(s: string, i: number): number {
		return s.charCodeAt(i);
	}

	/** Java: (char)x */
	export function toChar(x: number): number {
		return x & 0xffff;
	}

	/** Java: (byte)x */
	export function toByte(x: number): number {
		return (x << 24) >> 24;
	}

	/** Unsigned byte value (C's unsigned char), used by Lua's string library. */
	export function toUByte(x: number): number {
		return x & 0xff;
	}

	/** Java: (short)x */
	export function toShort(x: number): number {
		return (x << 16) >> 16;
	}

	/** Java: (int)x (truncation towards zero, 32-bit wrap-around) */
	export function toInt(x: number): number {
		return x | 0;
	}

	/** Java: (long)x (truncation towards zero; JavaScript has no 64-bit integers) */
	export function toLong(x: number): number {
		return Math.trunc(x);
	}

	/** new Array<T>(n).fill(value) helper for Java's null/zero-initialised arrays */
	export function newArray<T>(n: number, value: T): T[] {
		return new Array<T>(n).fill(value);
	}

	/** new char[n] (zero-initialised) */
	export function newChars(n: number): number[] {
		return new Array<number>(n).fill(0);
	}

	/** new byte[n] / new int[n] / new long[n] */
	export function newInts(n: number): number[] {
		return new Array<number>(n).fill(0);
	}

	/** Like Java's unsigned 32-bit value after masking. */
	export function u32(x: number): number {
		return x >>> 0;
	}
}
