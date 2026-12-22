// Java CLib.java.
//
// Java `char` is a UTF-16 code unit (a number): char[] is number[], and
// CharPtr.chars is number[].  Java String maps to the JavaScript string.
// The char/int overloads of the character helpers are merged into one
// number-parameter implementation.
namespace CLib {
	// C-locale character classification, matching Lua 5.1's use of the
	// standard C library (the Java port used Character.isLetter etc., which is
	// Unicode-aware and makes bytes >= 128 valid identifier characters).
	// misc stuff needed for the compile

	export function isalpha(c: number): boolean {
		const ch = Conv.toChar(c);
		return ((ch >= 65) && (ch <= 90)) || ((ch >= 97) && (ch <= 122));
	}

	export function iscntrl(c: number): boolean {
		const ch = Conv.toChar(c);
		return ((ch >= 0x00) && (ch <= 0x1F)) || ((ch >= 0x7F) && (ch <= 0x9F));
	}

	export function isdigit(c: number): boolean {
		const ch = Conv.toChar(c);
		return (ch >= 48) && (ch <= 57);
	}

	export function islower(c: number): boolean {
		const ch = Conv.toChar(c);
		return (ch >= 97) && (ch <= 122);
	}

	// The int version (used by LuaStrLib), *not* the same as
	// ClassType.IsPunctuation.
	export function ispunct(c: number): boolean {
		return (c !== 32) && !isalnum(c);
	}

	export function isspace(c: number): boolean {
		const ch = Conv.toChar(c);
		return (ch === 32) || ((ch >= 0x09) && (ch <= 0x0D));
	}

	export function isupper(c: number): boolean {
		const ch = Conv.toChar(c);
		return (ch >= 65) && (ch <= 90);
	}

	export function isalnum(c: number): boolean {
		return isalpha(c) || isdigit(c);
	}

	export function isxdigit(c: number): boolean {
		const ch = Conv.toChar(c);
		return ((ch >= 48) && (ch <= 57)) || ((ch >= 65) && (ch <= 70)) || ((ch >= 97) && (ch <= 102));
	}

	export function tolower(c: number): number {
		const ch = Conv.toChar(c);
		return (ch >= 65 && ch <= 90) ? ch + 32 : ch;
	}

	export function toupper(c: number): number {
		const ch = Conv.toChar(c);
		return (ch >= 97 && ch <= 122) ? ch - 32 : ch;
	}

	export function strtoul(s: CharPtr, end: CharPtr[], base_: number): number { //out - ulong
		try {
			end[0] = new CharPtr(s.chars, s.index);

			// skip over any leading whitespace
			while (end[0].get(0) === 32) { // ' '
				end[0] = end[0].next();
			}

			// ignore any leading 0x
			if ((end[0].get(0) === 48) && (end[0].get(1) === 120)) { // '0', 'x'
				end[0] = end[0].next().next();
			}
			else if ((end[0].get(0) === 48) && (end[0].get(1) === 88)) { // '0', 'X'
				end[0] = end[0].next().next();
			}

			// do we have a leading + or - sign?
			let negate = false;
			if (end[0].get(0) === 43) { // '+'
				end[0] = end[0].next();
			}
			else if (end[0].get(0) === 45) { // '-'
				negate = true;
				end[0] = end[0].next();
			}

			// loop through all chars
			let invalid = false;
			let had_digits = false;
			let result = 0; //ulong
			while (true) {
				// get this char
				const ch = end[0].get(0);

				// which digit is this?
				let this_digit = 0;
				if (isdigit(ch)) {
					this_digit = ch - 48; // '0'
				}
				else if (isalpha(ch)) {
					this_digit = tolower(ch) - 97 + 10; // 'a'
				}
				else {
					break;
				}

				// is this digit valid?
				if (this_digit >= base_) {
					invalid = true;
				}
				else {
					had_digits = true;
					result = result * base_ + this_digit; //ulong - ulong
				}

				end[0] = end[0].next();
			}

			// were any of the digits invalid?
			if (invalid || (!had_digits)) {
				end[0] = s;
				return 9223372036854775807; //Long.MAX_VALUE - UInt64.MaxValue
			}

			// if the value was a negative then negate it here
			if (negate) {
				result = -result; //ulong
			}

			// ok, we're done
			return result; //ulong
		}
		catch (e) {
			end[0] = s;
			return 0;
		}
	}

	export function putchar(ch: number): void {
		stdout.Write([ch & 0xff], 0, 1);
	}

	export function isprint(c: number): boolean {
		return (c >= 32) && (c <= 127);
	}

	// `argp` is a plain array (not a rest parameter) so the assignments are
	// visible to the caller.
	export function parse_scanf(str: string, fmt: CharPtr, argp: any[]): number {
		let parm_index = 0;
		let index = 0;
		while (fmt.get(index) !== 0) {
			if (fmt.get(index++) === 37) { // '%'
				switch (fmt.get(index++)) {
					case 115: { // 's'
							argp[parm_index++] = str;
							break;
						}
					case 99: { // 'c'
							argp[parm_index++] = ClassType.ConvertToChar(str);
							break;
						}
					case 100: { // 'd'
							argp[parm_index++] = ClassType.ConvertToInt32(str);
							break;
						}
					case 108: { // 'l'
							argp[parm_index++] = ClassType.ConvertToDouble(str, null);
							break;
						}
					case 102: { // 'f'
							argp[parm_index++] = ClassType.ConvertToDouble(str, null);
							break;
						}
					//case 'p':
					//    {
					//        result += "(pointer)";
					//        break;
					//    }
				}
			}
		}
		return parm_index;
	}

	export function printf(str: CharPtr, ...argv: any[]): void {
		StreamProxy.Write(Tools.sprintf(str.toString(), ...argv));
	}

	export function sprintf(buffer: CharPtr, str: CharPtr, ...argv: any[]): void {
		const temp = Tools.sprintf(str.toString(), ...argv);
		strcpy(buffer, CharPtr.toCharPtr(temp));
	}

	export function fprintf(stream: StreamProxy, str: CharPtr, ...argv: any[]): number {
		const result = Tools.sprintf(str.toString(), ...argv);
		const chars = Conv.stringToChars(result);
		const bytes = Conv.newInts(chars.length);
		for (let i = 0; i < chars.length; i++) {
			bytes[i] = Conv.toByte(chars[i]);
		}
		stream.Write(bytes, 0, bytes.length);
		return stream.writeError ? 0 : 1;
	}

	export const EXIT_SUCCESS = 0;
	export const EXIT_FAILURE = 1;

	export function errno(): number {
		return -1; // todo: fix this - mjf
	}

	export function strerror(error: number): CharPtr {
		return CharPtr.toCharPtr("error #" + error); // todo: check how this works - mjf
		//FIXME:
	}

	export function getenv(envname: CharPtr): CharPtr {
		// todo: fix this - mjf
		//if (envname.Equals("LUA_PATH"))
		//return "MyPath";
		const result = process.env[envname.toString()] ?? null;
		return result !== null ? new CharPtr(result) : null;
	}

	export class CharPtr {
		public chars: number[];
		public index: number;

		// Merged Java constructors: (), (String), (CharPtr), (CharPtr, int),
		// (char[]), (char[], int).
		constructor(strOrPtr?: string | number[] | CharPtr, index?: number) {
			if (typeof strOrPtr === "string") {
				this.chars = Conv.stringToChars(strOrPtr + "\0");
				this.index = 0;
			}
			else if (strOrPtr instanceof CharPtr) {
				this.chars = strOrPtr.chars;
				this.index = (index !== undefined) ? index : strOrPtr.index;
			}
			else if (Array.isArray(strOrPtr)) {
				this.chars = strOrPtr;
				this.index = (index !== undefined) ? index : 0;
			}
			else {
				this.chars = null;
				this.index = 0;
			}
		}

		//public char this[int offset] get
		public get(offset: number): number {
			return this.chars[this.index + offset];
		}

		//public char this[int offset] set
		public set(offset: number, val: number): void {
			this.chars[this.index + offset] = val;
		}

		//implicit operator CharPtr
		public static toCharPtr(strOrChars: string | number[]): CharPtr {
			return new CharPtr(strOrChars);
		}

		public static plus(ptr: CharPtr, offsetOrPtr: number | CharPtr): CharPtr {
			if (typeof offsetOrPtr === "number") {
				return new CharPtr(ptr.chars, ptr.index + offsetOrPtr);
			}
			let result = "";
			for (let i = 0; ptr.get(i) !== 0; i++) {
				result += String.fromCharCode(ptr.get(i));
			}
			for (let i = 0; offsetOrPtr.get(i) !== 0; i++) {
				result += String.fromCharCode(offsetOrPtr.get(i));
			}
			return new CharPtr(result);
		}

		public static minus(ptr: CharPtr, offsetOrPtr: number | CharPtr): any {
			if (typeof offsetOrPtr === "number") {
				return new CharPtr(ptr.chars, ptr.index - offsetOrPtr);
			}
			ClassType.Assert(ptr.chars === offsetOrPtr.chars);
			return ptr.index - offsetOrPtr.index;
		}

		public inc(): void {
			this.index++;
		}

		public dec(): void {
			this.index--;
		}

		public next(): CharPtr {
			return new CharPtr(this.chars, this.index + 1);
		}

		public prev(): CharPtr {
			return new CharPtr(this.chars, this.index - 1);
		}

		public add(ofs: number): CharPtr {
			return new CharPtr(this.chars, this.index + ofs);
		}

		public sub(ofs: number): CharPtr {
			return new CharPtr(this.chars, this.index - ofs);
		}

		//operator ==
		public static isEqualChar(ptrOrCh: CharPtr | number, chOrPtr: number | CharPtr): boolean {
			if (ptrOrCh instanceof CharPtr) {
				return ptrOrCh.get(0) === (chOrPtr as number);
			}
			return (chOrPtr as CharPtr).get(0) === ptrOrCh;
		}

		//operator !=
		public static isNotEqualChar(ptrOrCh: CharPtr | number, chOrPtr: number | CharPtr): boolean {
			if (ptrOrCh instanceof CharPtr) {
				return ptrOrCh.get(0) !== (chOrPtr as number);
			}
			return (chOrPtr as CharPtr).get(0) !== ptrOrCh;
		}

		//operator <
		public static lessThan(ptr1: CharPtr, ptr2: CharPtr): boolean {
			ClassType.Assert(ptr1.chars === ptr2.chars); return ptr1.index < ptr2.index;
		}

		//operator <=
		public static lessEqual(ptr1: CharPtr, ptr2: CharPtr): boolean {
			ClassType.Assert(ptr1.chars === ptr2.chars); return ptr1.index <= ptr2.index;
		}

		public static greaterThan(ptr1: CharPtr, ptr2: CharPtr): boolean {
			ClassType.Assert(ptr1.chars === ptr2.chars); return ptr1.index > ptr2.index;
		}

		//operator >=
		public static greaterEqual(ptr1: CharPtr, ptr2: CharPtr): boolean {
			ClassType.Assert(ptr1.chars === ptr2.chars); return ptr1.index >= ptr2.index;
		}

		//operator ==
		public static isEqual(ptr1: CharPtr, ptr2: CharPtr): boolean {
			const o1 = (ptr1 instanceof CharPtr) ? ptr1 : null;
			const o2 = (ptr2 instanceof CharPtr) ? ptr2 : null;
			if ((o1 === null) && (o2 === null)) {
				return true;
			}
			if (o1 === null) {
				return false;
			}
			if (o2 === null) {
				return false;
			}
			return (ptr1.chars === ptr2.chars) && (ptr1.index === ptr2.index);
		}

		//operator !=
		public static isNotEqual(ptr1: CharPtr, ptr2: CharPtr): boolean {
			return !(CharPtr.isEqual(ptr1, ptr2));
		}

		public equals(o: any): boolean {
			return CharPtr.isEqual(this, (o instanceof CharPtr) ? o : null);
		}

		public hashCode(): number {
			return 0;
		}

		public toString(): string {
			let result = "";
			for (let i = this.index; (i < this.chars.length) && (this.chars[i] !== 0); i++) {
				result += String.fromCharCode(this.chars[i]);
			}
			return result;
		}
	}

	export function memcmp(ptr1: CharPtr, ptr2: CharPtr, size: number): number {
		for (let i = 0; i < size; i++) {
			if (ptr1.get(i) !== ptr2.get(i)) {
				if (ptr1.get(i) < ptr2.get(i)) {
					return -1;
				}
				else {
					return 1;
				}
			}
		}
		return 0;
	}

	export function memchr(ptr: CharPtr, c: number, count: number): CharPtr {
		for (let i = 0; i < count; i++) {
			if (ptr.get(i) === c) {
				return new CharPtr(ptr.chars, ptr.index + i);
			}
		}
		return null;
	}

	export function strpbrk(str: CharPtr, charset: CharPtr): CharPtr {
		for (let i = 0; str.get(i) !== 0; i++) {
			for (let j = 0; charset.get(j) !== 0; j++) {
				if (str.get(i) === charset.get(j)) {
					return new CharPtr(str.chars, str.index + i);
				}
			}
		}
		return null;
	}

	// find c in str
	export function strchr(str: CharPtr, c: number): CharPtr {
		for (let index = str.index; str.chars[index] !== 0; index++) {
			if (str.chars[index] === c) {
				return new CharPtr(str.chars, index);
			}
		}
		return null;
	}

	export function strcpy(dst: CharPtr, src: CharPtr): CharPtr {
		let i;
		for (i = 0; src.get(i) !== 0; i++) {
			dst.set(i, src.get(i));
		}
		dst.set(i, 0);
		return dst;
	}

	export function strcat(dst: CharPtr, src: CharPtr): CharPtr {
		let dst_index = 0;
		while (dst.get(dst_index) !== 0) {
			dst_index++;
		}
		let src_index = 0;
		while (src.get(src_index) !== 0) {
			dst.set(dst_index++, src.get(src_index++));
		}
		dst.set(dst_index++, 0);
		return dst;
	}

	export function strncat(dst: CharPtr, src: CharPtr, count: number): CharPtr {
		let dst_index = 0;
		while (dst.get(dst_index) !== 0) {
			dst_index++;
		}
		let src_index = 0;
		while ((src.get(src_index) !== 0) && (count-- > 0)) {
			dst.set(dst_index++, src.get(src_index++));
		}
		return dst;
	}

	export function strcspn(str: CharPtr, charset: CharPtr): number {
		//int index = str.ToString().IndexOfAny(charset.ToString().ToCharArray());
		let index = ClassType.IndexOfAny(str.toString(), Conv.stringToChars(charset.toString()));
		if (index < 0) {
			index = str.toString().length;
		}
		return index; //(uint)
	}

	export function strncpy(dst: CharPtr, src: CharPtr, length: number): CharPtr {
		let index = 0;
		while ((src.get(index) !== 0) && (index < length)) {
			dst.set(index, src.get(index));
			index++;
		}
		while (index < length) {
			dst.set(index++, 0);
		}
		return dst;
	}

	export function strlen(str: CharPtr): number {
		let index = 0;
		while (str.get(index) !== 0) {
			index++;
		}
		return index;
	}

	export function fmod(a: number, b: number): number {
		// C fmod: the result has the sign of the dividend (the Java port used
		// floor-based modulo here, which is Lua's `%` operator, not fmod).
		return a % b;
	}

	export function modf(a: number, b: number[]): number {
		// C modf: integral part truncated towards zero; fractional part has
		// the sign of the argument.
		const integral = Math.trunc(a);
		b[0] = integral;
		return a - integral;
	}

	export function lmod(a: number, b: number): number {
		return Conv.toLong(a) % Conv.toLong(b);
	}

	export function getc(f: StreamProxy): number {
		return f.ReadByte();
	}

	export function ungetc(c: number, f: StreamProxy): void {
		f.ungetc(c);
	}

	export let stdout: StreamProxy = StreamProxy.OpenStandardOutput();
	export let stdin: StreamProxy = StreamProxy.OpenStandardInput();
	export let stderr: StreamProxy = StreamProxy.OpenStandardError();
	export let EOF = -1;

	export function fputs(str: CharPtr, stream: StreamProxy): void {
		if (str == null) return;
		const chars = str.chars;
		let end = str.index;
		while (end < chars.length && chars[end] !== 0) end++;
		const bytes: number[] = [];
		for (let i = str.index; i < end; i++) bytes.push(chars[i] & 0xff);
		stream.Write(bytes, 0, bytes.length);
	}

	export function feof(s: StreamProxy): number {
		return (s.isEof()) ? 1 : 0;
	}

	export function fread(ptr: CharPtr, size: number, num: number, stream: StreamProxy): number {
		const num_bytes = num * size;
		try {
			if (num_bytes < 0) return 0; // Java: NegativeArraySizeException is caught
			const bytes = Conv.newInts(num_bytes);
			const result = stream.Read(bytes, 0, num_bytes);
			for (let i = 0; i < result; i++) {
				ptr.set(i, Conv.toChar(bytes[i]));
			}
			// Java int division (also throws for size == 0, caught below).
			return Conv.toInt(result / size);
		}
		catch (e) {
			return 0;
		}
	}

	export function fwrite(ptr: CharPtr, size: number, num: number, stream: StreamProxy): number {
		const num_bytes = num * size;
		const bytes = Conv.newInts(num_bytes);
		for (let i = 0; i < num_bytes; i++) {
			bytes[i] = Conv.toByte(ptr.get(i));
		}
		try {
			stream.Write(bytes, 0, num_bytes);
			if (stream.writeError) return 0;
		}
		catch (e) {
			return 0;
		}
		return num;
	}

	export function strcmp(s1: CharPtr, s2: CharPtr): number {
		if (CharPtr.isEqual(s1, s2)) {
			return 0;
		}
		if (CharPtr.isEqual(s1, null)) {
			return -1;
		}
		if (CharPtr.isEqual(s2, null)) {
			return 1;
		}

		for (let i = 0; ; i++) {
			if (s1.get(i) !== s2.get(i)) {
				if (s1.get(i) < s2.get(i)) {
					return -1;
				}
				else {
					return 1;
				}
			}
			if (s1.get(i) === 0) {
				return 0;
			}
		}
	}

	export function fgets(str: CharPtr, stream: StreamProxy): CharPtr {
		// C fgets: read at most n-1 chars, stop after a newline or at EOF,
		// NUL-terminate, and return null if no character was read.
		let index = 0;
		const maxChars = str.chars.length - 1;
		try {
			while (index < maxChars) {
				const c = stream.ReadByte();
				if (c === -1) { // EOF
					if (index === 0) return null;
					break;
				}
				str.set(index, Conv.toChar(c));
				index++;
				if (c === 10) { // '\n'
					break;
				}
			}
		}
		catch (e) {
		}
		if (index < str.chars.length) {
			str.set(index, 0);
		}
		return str;
	}

	export function frexp(x: number, expptr: number[]): number {
		if (x === 0 || !isFinite(x)) {
			expptr[0] = 0;
			return x;
		}
		const sign = x < 0 ? -1 : 1;
		const ax = Math.abs(x);
		let e = Math.floor(Math.log2(ax)) + 1;
		let s = ax / Math.pow(2, e);
		if (s < 0.5) {
			s = s * 2;
			e = e - 1;
		}
		expptr[0] = e;
		return sign * s;
	}

	export function ldexp(x: number, expptr: number): number {
		return x * Math.pow(2, expptr);
	}

	export function strstr(str: CharPtr, substr: CharPtr): CharPtr {
		const index = str.toString().indexOf(substr.toString());
		if (index < 0) {
			return null;
		}
		return new CharPtr(CharPtr.plus(str, index));
	}

	export function strrchr(str: CharPtr, ch: number): CharPtr {
		const index = str.toString().lastIndexOf(String.fromCharCode(ch));
		if (index < 0) {
			return null;
		}
		return CharPtr.plus(str, index);
	}

	export function fopen(filename: CharPtr, mode: CharPtr): StreamProxy {
		const str = filename.toString();
		let modeStr = "";
		for (let i = 0; mode.get(i) !== 0; i++) {
			modeStr += String.fromCharCode(mode.get(i));
		}
		try {
			const result = new StreamProxy(str, modeStr);
			if (result.isOK) {
				return result;
			}
			else {
				return null;
			}
		}
		catch (e) {
			return null;
		}
	}

	export function freopen(filename: CharPtr, mode: CharPtr, stream: StreamProxy): StreamProxy {
		try {
			stream.Flush();
			stream.Close();
		}
		catch (e) {
		}
		return fopen(filename, mode);
	}

	export function fflush(stream: StreamProxy): void {
		stream.Flush();
	}

	export function ferror(stream: StreamProxy): number {
		//FIXME:
		return 0; // todo: fix this - mjf
	}

	export function fclose(stream: StreamProxy): number {
		stream.Close();
		return 0;
	}

	export function tmpfile(): StreamProxy {
		//new FileStream(Path.GetTempFileName(), FileMode.Create, FileAccess.ReadWrite);
		return StreamProxy.tmpfile();
	}

	// `argp` is a plain array (not a rest parameter) so parse_scanf can write
	// the results through to the caller.
	export function fscanf(f: StreamProxy, format: CharPtr, argp: any[]): number {
		const fmt = format.toString();
		if (fmt === "%lf" || fmt === "%f") {
			// Read one floating point token from `f` (Lua's io.read("*n")).
			// The Java port read a line from stdin here, which made *n unusable
			// on files; this is the C fscanf("%lf") behaviour for ordinary
			// decimal numbers.
			let c = CLib.getc(f);
			while (c !== CLib.EOF && isspace(c)) {
				c = CLib.getc(f);
			}
			if (c === CLib.EOF) return 0;
			const chars: number[] = [];
			if (c === 43 /* '+' */ || c === 45 /* '-' */) {
				chars.push(c);
				c = CLib.getc(f);
			}
			if (!(isdigit(c) || c === 46 /* '.' */)) {
				if (c !== CLib.EOF) ungetc(c, f);
				return 0;
			}
			while (c !== CLib.EOF) {
				if (isdigit(c) || c === 46) {
					chars.push(c);
					c = CLib.getc(f);
				}
				else if (c === 101 /* 'e' */ || c === 69 /* 'E' */) {
					chars.push(c);
					c = CLib.getc(f);
					if (c === 43 || c === 45) {
						chars.push(c);
						c = CLib.getc(f);
					}
				}
				else {
					break;
				}
			}
			if (c !== CLib.EOF) ungetc(c, f);
			const str = Conv.charsToString(chars);
			if (str.length === 0 || isNaN(ClassType.ConvertToDouble(str, null))) {
				return 0;
			}
			argp[0] = ClassType.ConvertToDouble(str, null);
			return 1;
		}
		const buf = CharPtr.toCharPtr(Conv.newChars(4096));
		if (fgets(buf, f) === null) return 0;
		return parse_scanf(buf.toString(), format, argp);
	}

	export function fseek(f: StreamProxy, offset: number, origin: number): number {
		return f.Seek(offset, origin);
	}

	export function ftell(f: StreamProxy): number {
		return Conv.toInt(f.getPosition());
	}

	export function clearerr(f: StreamProxy): number {
		//ClassType.Assert(false, "clearerr not implemented yet - mjf");
		return 0;
	}

	export function setvbuf(stream: StreamProxy, buffer: CharPtr, mode: number, size: number): number {
		// Buffering is handled by Node; accept the setting as a no-op.
		return 0;
	}

	// Merged Java overloads:
	//   memcpy_char(char[] dst, int offset, char[] src, int length)
	//   memcpy_char(char[] dst, char[] src, int srcofs, int length)
	export function memcpy_char(dst: number[], arg1: number | number[], arg2: number | number[], length: number): void {
		if (typeof arg1 === "number") {
			const offset = arg1;
			const src = arg2 as number[];
			for (let i = 0; i < length; i++) {
				dst[offset + i] = src[i];
			}
		}
		else {
			const src = arg1;
			const srcofs = arg2 as number;
			for (let i = 0; i < length; i++) {
				dst[i] = src[srcofs + i];
			}
		}
	}

	export function memcpy(ptr1: CharPtr, ptr2: CharPtr, size: number): void {
		for (let i = 0; i < size; i++) {
			ptr1.set(i, ptr2.get(i));
		}
	}

	export function VOID(f: any): any {
		return f;
	}

	export const HUGE_VAL = Infinity; // C HUGE_VAL (the Java port used Double.MAX_VALUE)
	export const SHRT_MAX = 32767;

	export const _IONBF = 0;
	export const _IOFBF = 1;
	export const _IOLBF = 2;

	export const SEEK_SET = 0;
	export const SEEK_CUR = 1;
	export const SEEK_END = 2;

	// one of the primary objectives of this port is to match the C version of Lua as closely as
	// possible. a key part of this is also matching the behaviour of the garbage collector, as
	// that affects the operation of things such as weak tables. in order for this to occur the
	// size of structures that are allocated must be reported as identical to their C++ equivelents.
	// that this means that variables such as global_State.totalbytes no longer indicate the true
	// amount of memory allocated.
	export function GetUnmanagedSize(t: ClassType): number {
		return t.GetUnmanagedSize();
	}
}
