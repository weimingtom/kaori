// Java Tools.java: printf-style formatting used by the Lua core.
//
// Java delegated to java.util.Formatter (String.format).  The VM passes
// C-style formats (most importantly LuaConf.LUA_NUMBER_FMT = "%.14g"), so a
// small C-style formatter is implemented here instead.
namespace Tools {
	function padNumeric(prefix: string, digits: string, width: number, flags: string): string {
		const left = flags.indexOf("-") >= 0;
		const zero = flags.indexOf("0") >= 0 && !left;
		let body = digits;
		if (zero && prefix.length + body.length < width) {
			body = "0".repeat(width - prefix.length - body.length) + body;
		}
		let result = prefix + body;
		if (result.length < width) {
			if (left) result = result + " ".repeat(width - result.length);
			else result = " ".repeat(width - result.length) + result;
		}
		return result;
	}

	function padString(s: string, width: number, flags: string): string {
		if (s.length >= width) return s;
		if (flags.indexOf("-") >= 0) return s + " ".repeat(width - s.length);
		return " ".repeat(width - s.length) + s;
	}

	function applyPrecisionInt(digits: string, precision: number): string {
		if (precision < 0) return digits;
		if (precision === 0 && digits === "0") return "";
		if (digits.length < precision) return "0".repeat(precision - digits.length) + digits;
		return digits;
	}

	function formatUnsigned(value: number, radix: number, bits: number): string {
		let big: any;
		try {
			big = BigInt(Math.trunc(value));
		} catch (e) {
			big = BigInt(0);
		}
		big = BigInt.asUintN(bits, big);
		return big.toString(radix);
	}

	function normalizeExponent(s: string): string {
		const m = /^(.*)[eE]([+-]?)(\d+)$/.exec(s);
		if (!m) return s;
		const sign = m[2] === "-" ? "-" : "+";
		let exp = m[3];
		if (exp.length < 2) exp = "0" + exp;
		return m[1] + "e" + sign + exp;
	}

	function formatFixed(x: number, precision: number): string {
		if (!isFinite(x)) return String(x);
		if (Math.abs(x) < 1e21) return x.toFixed(precision);
		// JavaScript toFixed switches to exponential notation for |x| >= 1e21;
		// expand the exponential form so %f still produces a fixed-point string.
		const s = Math.abs(x).toExponential(precision);
		const ePos = s.indexOf("e");
		const mant = s.substring(0, ePos);
		const exp = parseInt(s.substring(ePos + 1), 10);
		let digits = mant.replace(".", "");
		const intLen = exp + 1;
		let intPart: string;
		let fracPart: string;
		if (digits.length <= intLen) {
			intPart = digits + "0".repeat(intLen - digits.length);
			fracPart = "";
		}
		else {
			intPart = digits.substring(0, intLen);
			fracPart = digits.substring(intLen);
		}
		if (precision > 0) {
			if (fracPart.length < precision) fracPart += "0".repeat(precision - fracPart.length);
			else if (fracPart.length > precision) fracPart = fracPart.substring(0, precision);
			return intPart + "." + fracPart;
		}
		return intPart;
	}

	function formatGeneral(x: number, precision: number, upper: boolean, alt: boolean): string {
		if (isNaN(x)) return "nan";
		if (!isFinite(x)) return x < 0 ? "-inf" : "inf";
		const P = precision === 0 ? 1 : precision;
		if (x === 0) {
			if (alt && P > 1) return "0." + "0".repeat(P - 1);
			if (alt) return "0.";
			return "0";
		}
		const abs = Math.abs(x);
		let expStr = abs.toExponential(P - 1);
		const ePos = expStr.indexOf("e");
		const exp = parseInt(expStr.substring(ePos + 1), 10);
		let out: string;
		if (exp < -4 || exp >= P) {
			let mant = expStr.substring(0, ePos);
			if (!alt) {
				mant = mant.replace(/0+$/, "");
				if (mant.endsWith(".")) mant = mant.substring(0, mant.length - 1);
			} else if (mant.indexOf(".") < 0) {
				mant += ".";
			}
			out = mant + "e" + (exp < 0 ? "-" : "+") + Math.abs(exp).toString().padStart(2, "0");
		}
		else {
			const digitsAfter = Math.max(0, P - 1 - exp);
			out = abs.toFixed(digitsAfter);
			if (!alt) {
				if (out.indexOf(".") >= 0) {
					out = out.replace(/0+$/, "");
					if (out.endsWith(".")) out = out.substring(0, out.length - 1);
				}
			} else if (out.indexOf(".") < 0) {
				out += ".";
			}
		}
		if (upper) out = out.replace(/e/g, "E");
		return out;
	}

	/** C-style printf formatter.  Arity: one formatted item per argument. */
	export function cFormat(format: string, args: any[]): string {
		let result = "";
		let argIndex = 0;
		let i = 0;
		while (i < format.length) {
			const ch = format[i];
			if (ch !== "%") {
				result += ch;
				i++;
				continue;
			}
			i++;
			if (i >= format.length) { result += "%"; break; }
			if (format[i] === "%") { result += "%"; i++; continue; }

			let flags = "";
			while (i < format.length && "-+ #0".indexOf(format[i]) >= 0) {
				flags += format[i++];
			}
			let width = 0;
			while (i < format.length && format[i] >= "0" && format[i] <= "9") {
				width = width * 10 + (format.charCodeAt(i) - 48);
				i++;
			}
			let precision = -1;
			if (i < format.length && format[i] === ".") {
				i++;
				precision = 0;
				while (i < format.length && format[i] >= "0" && format[i] <= "9") {
					precision = precision * 10 + (format.charCodeAt(i) - 48);
					i++;
				}
			}
			let length = "";
			while (i < format.length && "hlLqjzt".indexOf(format[i]) >= 0) {
				length += format[i++];
			}
			if (i >= format.length) { result += "%" + flags + width; break; }
			const conv = format[i++];
			const isLong = length.indexOf("l") >= 0;
			const bits = isLong ? 64 : 32;

			if (conv === "%") { result += "%"; continue; }

			const arg = args[argIndex++];
			let numeric = false;
			let signPrefix = "";
			let digits = "";
			let output: string;

			switch (conv) {
				case "d":
				case "i": {
					numeric = true;
					let n = typeof arg === "number" ? Math.trunc(arg) : Math.trunc(Number(arg));
					if (isNaN(n)) n = 0;
					let neg = n < 0;
					let absStr = Math.abs(n).toString();
					absStr = applyPrecisionInt(absStr, precision);
					if (neg) signPrefix = "-";
					else if (flags.indexOf("+") >= 0) signPrefix = "+";
					else if (flags.indexOf(" ") >= 0) signPrefix = " ";
					digits = absStr;
					break;
				}
				case "u":
				case "o":
				case "x":
				case "X": {
					numeric = true;
					let n = typeof arg === "number" ? Math.trunc(arg) : Math.trunc(Number(arg));
					if (isNaN(n)) n = 0;
					const radix = conv === "u" ? 10 : (conv === "o" ? 8 : 16);
					digits = formatUnsigned(n, radix, bits);
					if (conv === "X") digits = digits.toUpperCase();
					digits = applyPrecisionInt(digits, precision);
					if (flags.indexOf("#") >= 0) {
						if (conv === "o" && digits.charAt(0) !== "0") signPrefix = "0";
						else if (conv === "x" && n !== 0) signPrefix = "0x";
						else if (conv === "X" && n !== 0) signPrefix = "0X";
					}
					break;
				}
				case "f":
				case "F": {
					numeric = true;
					let x = typeof arg === "number" ? arg : Number(arg);
					const p = precision < 0 ? 6 : precision;
					if (isNaN(x)) { digits = "NaN"; break; }
					if (!isFinite(x)) { digits = "Infinity"; signPrefix = x < 0 ? "-" : ""; break; }
					if (x < 0) { signPrefix = "-"; x = -x; }
					else if (flags.indexOf("+") >= 0) signPrefix = "+";
					else if (flags.indexOf(" ") >= 0) signPrefix = " ";
					digits = formatFixed(x, p);
					if (conv === "F") digits = digits.toUpperCase();
					break;
				}
				case "e":
				case "E": {
					numeric = true;
					let x = typeof arg === "number" ? arg : Number(arg);
					const p = precision < 0 ? 6 : precision;
					if (isNaN(x)) { digits = "NaN"; break; }
					if (!isFinite(x)) { digits = "Infinity"; signPrefix = x < 0 ? "-" : ""; break; }
					if (x < 0) { signPrefix = "-"; x = -x; }
					else if (flags.indexOf("+") >= 0) signPrefix = "+";
					else if (flags.indexOf(" ") >= 0) signPrefix = " ";
					digits = normalizeExponent(x.toExponential(p));
					if (conv === "E") digits = digits.replace(/e/g, "E");
					break;
				}
				case "g":
				case "G": {
					numeric = true;
					let x = typeof arg === "number" ? arg : Number(arg);
					const p = precision < 0 ? 6 : precision;
					if (x < 0) { signPrefix = "-"; x = -x; }
					else if (flags.indexOf("+") >= 0) signPrefix = "+";
					else if (flags.indexOf(" ") >= 0) signPrefix = " ";
					digits = formatGeneral(x, p, conv === "G", flags.indexOf("#") >= 0);
					break;
				}
				case "c": {
					const code = typeof arg === "number" ? arg : Number(arg);
					output = padString(String.fromCharCode(code & 0xffff), width, flags);
					result += output;
					continue;
				}
				case "s": {
					let s: string;
					if (arg == null) s = "null";
					else s = String(arg);
					if (precision >= 0) s = s.substring(0, precision);
					output = padString(s, width, flags);
					result += output;
					continue;
				}
				case "p": {
					if (arg == null) output = "null";
					else {
						const id = Tools.objectId(arg);
						output = "0x" + id.toString(16).padStart(8, "0");
					}
					result += padString(output, width, flags);
					continue;
				}
				default: {
					// Unknown conversion: keep it literally (closest to a non-fatal fallback).
					result += "%" + flags + (width !== 0 ? String(width) : "") + conv;
					continue;
				}
			}

			if (numeric) {
				result += padNumeric(signPrefix, digits, width, flags);
			}
			else {
				result += digits;
			}
		}
		return result;
	}

	const ids = new Map<any, number>();
	let nextId = 1;
	export function objectId(o: any): number {
		if (Object.prototype.hasOwnProperty.call(o, "hashCode") && typeof o.hashCode === "function") {
			return o.hashCode() | 0;
		}
		let id = ids.get(o);
		if (id === undefined) {
			id = nextId++;
			ids.set(o, id);
		}
		return id;
	}

	export function sprintf(Format: string, ...Parameters: any[]): string {
		// C-style formatting.  The Java port special-cased LUA_NUMBER_FMT to
		// emulate java.util.Formatter; cFormat already implements C's %g, so
		// the special case is unnecessary and would diverge from Lua 5.1's
		// "%.14g" number formatting for large/non-integral values.
		if (Format === "%ld") {
			Format = "%d";
		}
		return Tools.cFormat(Format, Parameters);
	}

	export function printf(Format: string, ...Parameters: any[]): void {
		StreamProxy.Write(Tools.sprintf(Format, ...Parameters));
	}
}
