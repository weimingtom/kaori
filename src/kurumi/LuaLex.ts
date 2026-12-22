// Java LuaLex.java
//
// ** $Id: llex.c,v 2.20.1.1 2007/12/27 13:02:25 roberto Exp $
// ** Lexical Analyzer
// ** See Copyright Notice in lua.h

namespace LuaLex {
	export const FIRST_RESERVED = 257;

	// maximum length of a reserved word
	export const TOKEN_LEN = 9; // "function"

	/*
	 * WARNING: if you change the order of this enumeration,
	 * grep "ORDER RESERVED"
	 */
	export namespace RESERVED {
		/* terminal symbols denoted by reserved words */
		export const TK_AND = LuaLex.FIRST_RESERVED;
		export const TK_BREAK = LuaLex.FIRST_RESERVED + 1;
		export const TK_DO = LuaLex.FIRST_RESERVED + 2;
		export const TK_ELSE = LuaLex.FIRST_RESERVED + 3;
		export const TK_ELSEIF = LuaLex.FIRST_RESERVED + 4;
		export const TK_END = LuaLex.FIRST_RESERVED + 5;
		export const TK_FALSE = LuaLex.FIRST_RESERVED + 6;
		export const TK_FOR = LuaLex.FIRST_RESERVED + 7;
		export const TK_FUNCTION = LuaLex.FIRST_RESERVED + 8;
		export const TK_IF = LuaLex.FIRST_RESERVED + 9;
		export const TK_IN = LuaLex.FIRST_RESERVED + 10;
		export const TK_LOCAL = LuaLex.FIRST_RESERVED + 11;
		export const TK_NIL = LuaLex.FIRST_RESERVED + 12;
		export const TK_NOT = LuaLex.FIRST_RESERVED + 13;
		export const TK_OR = LuaLex.FIRST_RESERVED + 14;
		export const TK_REPEAT = LuaLex.FIRST_RESERVED + 15;
		export const TK_RETURN = LuaLex.FIRST_RESERVED + 16;
		export const TK_THEN = LuaLex.FIRST_RESERVED + 17;
		export const TK_TRUE = LuaLex.FIRST_RESERVED + 18;
		export const TK_UNTIL = LuaLex.FIRST_RESERVED + 19;
		export const TK_WHILE = LuaLex.FIRST_RESERVED + 20;
		/* other terminal symbols */
		export const TK_CONCAT = LuaLex.FIRST_RESERVED + 21;
		export const TK_DOTS = LuaLex.FIRST_RESERVED + 22;
		export const TK_EQ = LuaLex.FIRST_RESERVED + 23;
		export const TK_GE = LuaLex.FIRST_RESERVED + 24;
		export const TK_LE = LuaLex.FIRST_RESERVED + 25;
		export const TK_NE = LuaLex.FIRST_RESERVED + 26;
		export const TK_NUMBER = LuaLex.FIRST_RESERVED + 27;
		export const TK_NAME = LuaLex.FIRST_RESERVED + 28;
		export const TK_STRING = LuaLex.FIRST_RESERVED + 29;
		export const TK_EOS = LuaLex.FIRST_RESERVED + 30;
	}

	// number of reserved words
	export const NUM_RESERVED = LuaLex.RESERVED.TK_WHILE - FIRST_RESERVED + 1;

	export class SemInfo {
		r: number = 0;  /*Double*/ /*lua_Number*/
		ts: LuaObject.TString = null;

		constructor(copy?: SemInfo) {
			if (copy !== undefined) {
				this.r = copy.r;
				this.ts = copy.ts;
			}
		}
	}  /* semantics information */

	export class Token {
		token: number = 0;
		seminfo: LuaLex.SemInfo = new LuaLex.SemInfo();

		constructor(copy?: Token) {
			if (copy !== undefined) {
				this.token = copy.token;
				this.seminfo = new LuaLex.SemInfo(copy.seminfo);
			}
		}
	}

	export class LexState {
		current: number = 0;  /* current character (charint) */
		linenumber: number = 0;  /* input line counter */
		lastline: number = 0;  /* line of last token `consumed' */
		t: Token = new Token();  /* current token */
		lookahead: Token = new Token();  /* look ahead token */
		fs: LuaParser.FuncState = null;  /* `FuncState' is private to the parser */
		L: LuaState.lua_State = null;
		z: LuaZIO.ZIO = null;  /* input stream */
		buff: LuaZIO.Mbuffer = null;  /* buffer for tokens */
		source: LuaObject.TString = null;  /* current source name */
		decpoint: number = 0;  /* locale decimal point */
	}

	export function next(ls: LexState): void {
		ls.current = LuaZIO.zgetc(ls.z);
	}

	export function currIsNewline(ls: LexState): boolean {
		return (ls.current === 10 || ls.current === 13);
	}

	// Read the current character through a call so TypeScript does not keep a
	// literal narrowing of `ls.current` after `next(ls)` / `inclinenumber(ls)`.
	function current(ls: LexState): number {
		return ls.current;
	}

	// ORDER RESERVED
	export const luaX_tokens: string[] = ["and", "break", "do", "else", "elseif", "end", "false", "for", "function", "if", "in", "local", "nil", "not", "or", "repeat", "return", "then", "true", "until", "while", "..", "...", "==", ">=", "<=", "~=", "<number>", "<name>", "<string>", "<eof>"];

	export function save_and_next(ls: LexState): void {
		save(ls, ls.current);
		next(ls);
	}

	function save(ls: LexState, c: number): void {
		const b = ls.buff;
		if (b.n + 1 > b.buffsize) {
			let newsize: number; //uint
			if (b.buffsize >= LuaLimits.MAX_SIZET / 2) {
				luaX_lexerror(ls, CLib.CharPtr.toCharPtr("lexical element too long"), 0);
			}
			newsize = b.buffsize * 2;
			LuaZIO.luaZ_resizebuffer(ls.L, b, Conv.toInt(newsize));
		}
		b.buffer.set(b.n++, Conv.toChar(c));
	}

	export function luaX_init(L: LuaState.lua_State): void {
		let i: number;
		for (i = 0; i < NUM_RESERVED; i++) {
			const ts = LuaString.luaS_new(L, CLib.CharPtr.toCharPtr(luaX_tokens[i]));
			LuaString.luaS_fix(ts); // reserved words are never collected
			LuaLimits.lua_assert(luaX_tokens[i].length + 1 <= TOKEN_LEN);
			ts.getTsv().reserved = LuaLimits.cast_byte(i + 1); // reserved word
		}
	}

	export const MAXSRC = 80;

	export function luaX_token2str(ls: LexState, token: number): CLib.CharPtr {
		if (token < FIRST_RESERVED) {
			LuaLimits.lua_assert(token === Conv.toByte(token));
			return (CLib.iscntrl(token)) ? LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr("char(%d)"), token) : LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr("%c"), token);
		}
		else {
			return CLib.CharPtr.toCharPtr(luaX_tokens[Conv.toInt(token) - FIRST_RESERVED]);
		}
	}

	export function txtToken(ls: LexState, token: number): CLib.CharPtr {
		switch (token) {
			case RESERVED.TK_NAME:
			case RESERVED.TK_STRING:
			case RESERVED.TK_NUMBER: {
					save(ls, 0);
					return LuaZIO.luaZ_buffer(ls.buff);
				}
			default: {
					return luaX_token2str(ls, token);
				}
		}
	}

	export function luaX_lexerror(ls: LexState, msg: CLib.CharPtr, token: number): void {
		const buff = CLib.CharPtr.toCharPtr(Conv.newChars(MAXSRC));
		LuaObject.luaO_chunkid(buff, LuaObject.getstr(ls.source), MAXSRC);
		msg = LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr("%s:%d: %s"), buff, ls.linenumber, msg);
		if (token !== 0) {
			LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr("%s near " + LuaConf.getLUA_QS()), msg, txtToken(ls, token));
		}
		LuaDo.luaD_throw(ls.L, Lua.LUA_ERRSYNTAX);
	}

	export function luaX_syntaxerror(ls: LexState, msg: CLib.CharPtr): void {
		luaX_lexerror(ls, msg, ls.t.token);
	}

	export function luaX_newstring(ls: LexState, str: CLib.CharPtr, l: number): LuaObject.TString { //uint
		const L = ls.L;
		const ts = LuaString.luaS_newlstr(L, str, l);
		const o = LuaTable.luaH_setstr(L, ls.fs.h, ts); // entry for `str'
		if (LuaObject.ttisnil(o)) {
			LuaObject.setbvalue(o, 1); // make sure `str' will not be collected
		}
		return ts;
	}

	function inclinenumber(ls: LexState): void {
		const old = ls.current;
		LuaLimits.lua_assert(currIsNewline(ls));
		next(ls); // skip `\n' or `\r'
		if (currIsNewline(ls) && ls.current !== old) {
			next(ls); // skip `\n\r' or `\r\n'
		}
		if (++ls.linenumber >= LuaLimits.MAX_INT) {
			luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("chunk has too many lines"));
		}
	}

	export function luaX_setinput(L: LuaState.lua_State, ls: LexState, z: LuaZIO.ZIO, source: LuaObject.TString): void {
		ls.decpoint = 46; // '.'
		ls.L = L;
		ls.lookahead.token = RESERVED.TK_EOS; // no look-ahead token
		ls.z = z;
		ls.fs = null;
		ls.linenumber = 1;
		ls.lastline = 1;
		ls.source = source;
		LuaZIO.luaZ_resizebuffer(ls.L, ls.buff, LuaLimits.LUA_MINBUFFER); // initialize buffer
		next(ls); // read first char
	}

//
//		 ** =======================================================
//		 ** LEXICAL ANALYZER
//		 ** =======================================================
//
	function check_next(ls: LexState, set: CLib.CharPtr): number {
		if (CLib.CharPtr.isEqual(CLib.strchr(set, Conv.toChar(ls.current)), null)) {
			return 0;
		}
		save_and_next(ls);
		return 1;
	}

	function buffreplace(ls: LexState, from: number, to: number): void {
		let n = LuaZIO.luaZ_bufflen(ls.buff); //uint
		const p = LuaZIO.luaZ_buffer(ls.buff);
		while ((n--) !== 0) {
			if (p.get(n) === from) {
				p.set(n, to);
			}
		}
	}

	function trydecpoint(ls: LexState, seminfo: SemInfo): void {
		// format error: try to update decimal point separator
		// todo: add proper support for localeconv - mjf
		//lconv cv = localeconv();
		const old = ls.decpoint;
		ls.decpoint = 46; // '.' (cv ? cv.decimal_point[0] : '.');
		buffreplace(ls, old, ls.decpoint); // try updated decimal separator
		const r: number[] = [0];
		r[0] = seminfo.r;
		const ret = LuaObject.luaO_str2d(LuaZIO.luaZ_buffer(ls.buff), r);
		seminfo.r = r[0];
		if (ret === 0) {
			// format error with correct decimal point: no more options
			buffreplace(ls, ls.decpoint, 46); // undo change (for error message)
			luaX_lexerror(ls, CLib.CharPtr.toCharPtr("malformed number"), RESERVED.TK_NUMBER);
		}
	}

	// LUA_NUMBER
	function read_numeral(ls: LexState, seminfo: SemInfo): void {
		LuaLimits.lua_assert(CLib.isdigit(ls.current));
		do {
			save_and_next(ls);
		} while (CLib.isdigit(ls.current) || ls.current === 46);
		if (check_next(ls, CLib.CharPtr.toCharPtr("Ee")) !== 0) { // `E'?
			check_next(ls, CLib.CharPtr.toCharPtr("+-")); // optional exponent sign
		}
		while (CLib.isalnum(ls.current) || ls.current === 95) {
			save_and_next(ls);
		}
		save(ls, 0);
		buffreplace(ls, 46, ls.decpoint); // follow locale for decimal point
		const r: number[] = [0];
		r[0] = seminfo.r;
		const ret = LuaObject.luaO_str2d(LuaZIO.luaZ_buffer(ls.buff), r);
		seminfo.r = r[0];
		if (ret === 0) { // format error?
			trydecpoint(ls, seminfo); // try to update decimal point separator
		}
	}

	function skip_sep(ls: LexState): number {
		let count = 0;
		const s = ls.current;
		LuaLimits.lua_assert(s === 91 || s === 93);
		save_and_next(ls);
		while (ls.current === 61) {
			save_and_next(ls);
			count++;
		}
		return (ls.current === s) ? count : (-count) - 1;
	}

	function read_long_string(ls: LexState, seminfo: SemInfo, sep: number): void {
		//int cont = 0;
		//(void)(cont);  /* avoid warnings when `cont' is not used */
		save_and_next(ls); // skip 2nd `['
		if (currIsNewline(ls)) { // string starts with a newline?
			inclinenumber(ls); // skip it
		}
		for (;;) {
			let endloop = false;
			switch (current(ls)) {
				case LuaZIO.EOZ: {
						luaX_lexerror(ls, (seminfo !== null) ? CLib.CharPtr.toCharPtr("unfinished long string") : CLib.CharPtr.toCharPtr("unfinished long comment"), RESERVED.TK_EOS);
						break; // to avoid warnings
					}
				case 93: {
						if (skip_sep(ls) === sep) {
							save_and_next(ls); // skip 2nd `]'
							//goto endloop;
							endloop = true;
							break;
						}
						break;
					}
				case 10:
				case 13: {
						save(ls, 10);
						inclinenumber(ls);
						if (seminfo === null) {
							LuaZIO.luaZ_resetbuffer(ls.buff); // avoid wasting space
						}
						break;
					}
				default: {
						if (seminfo !== null) {
							save_and_next(ls);
						}
						else {
							next(ls);
						}
					}
					break;
			}
			if (endloop) {
				break;
			}
		}
//endloop:
		if (seminfo !== null) {
			seminfo.ts = luaX_newstring(ls, CLib.CharPtr.plus(LuaZIO.luaZ_buffer(ls.buff), (2 + sep)), (LuaZIO.luaZ_bufflen(ls.buff) - 2 * (2 + sep))); //(uint)
		}
	}

	function read_string(ls: LexState, del: number, seminfo: SemInfo): void {
		save_and_next(ls);
		while (ls.current !== del) {
			switch (current(ls)) {
				case LuaZIO.EOZ: {
						luaX_lexerror(ls, CLib.CharPtr.toCharPtr("unfinished string"), RESERVED.TK_EOS);
						continue; // to avoid warnings
					}
				case 10:
				case 13: {
						luaX_lexerror(ls, CLib.CharPtr.toCharPtr("unfinished string"), RESERVED.TK_STRING);
						continue; // to avoid warnings
					}
				case 92: {
						let c = 0;
						next(ls); // do not save the `\'
						switch (current(ls)) {
							case 97: {
									c = 7; //'\a'; FIXME:
									break;
								}
							case 98: {
									c = 8;
									break;
								}
							case 102: {
									c = 12;
									break;
								}
							case 110: {
									c = 10;
									break;
								}
							case 114: {
									c = 13;
									break;
								}
							case 116: {
									c = 9;
									break;
								}
							case 118: {
									c = 11; //'\v'; FIXME:
									break;
								}
							case 10: // go through
							case 13: {
									save(ls, 10);
									inclinenumber(ls);
									continue;
								}
							case LuaZIO.EOZ: {
									continue; // will raise an error next loop
								}
							default: {
									if (!CLib.isdigit(ls.current)) {
										save_and_next(ls); // handles \\, \", \', and \?
									}
									else {
										// \xxx
										let i = 0;
										c = 0;
										do {
											c = 10 * c + (ls.current - 48);
											next(ls);
										} while (++i < 3 && CLib.isdigit(ls.current));
										// C Lua's UCHAR_MAX is 255 (the Java port used Byte.MAX_VALUE = 127 by mistake).
										if (c > 255) {
											luaX_lexerror(ls, CLib.CharPtr.toCharPtr("escape sequence too large"), RESERVED.TK_STRING);
										}
										save(ls, c);
									}
									continue;
								}
						}
						save(ls, c);
						next(ls);
						continue;
					}
				default: {
						save_and_next(ls);
						break;
					}
			}
		}
		save_and_next(ls); // skip delimiter
		seminfo.ts = luaX_newstring(ls, CLib.CharPtr.plus(LuaZIO.luaZ_buffer(ls.buff), 1), LuaZIO.luaZ_bufflen(ls.buff) - 2);
	}

	function llex(ls: LexState, seminfo: SemInfo): number {
		LuaZIO.luaZ_resetbuffer(ls.buff);
		for (;;) {
			switch (current(ls)) {
				case 10:
				case 13: {
						inclinenumber(ls);
						continue;
					}
				case 45: {
						next(ls);
						if (current(ls) !== 45) {
							return 45;
						}
						// else is a comment
						next(ls);
						if (current(ls) === 91) {
							const sep = skip_sep(ls);
							LuaZIO.luaZ_resetbuffer(ls.buff); // `skip_sep' may dirty the buffer
							if (sep >= 0) {
								read_long_string(ls, null, sep); // long comment
								LuaZIO.luaZ_resetbuffer(ls.buff);
								continue;
							}
						}
						// else short comment
						while (!currIsNewline(ls) && current(ls) !== LuaZIO.EOZ) {
							next(ls);
						}
						continue;
					}
				case 91: {
						const sep = skip_sep(ls);
						if (sep >= 0) {
							read_long_string(ls, seminfo, sep);
							return RESERVED.TK_STRING;
						}
						else if (sep === -1) {
							return 91;
						}
						else {
							luaX_lexerror(ls, CLib.CharPtr.toCharPtr("invalid long string delimiter"), RESERVED.TK_STRING);
						}
					}
					break;
				case 61: {
						next(ls);
						if (current(ls) !== 61) {
							return 61;
						}
						else {
							next(ls);
							return RESERVED.TK_EQ;
						}
					}
				case 60: {
						next(ls);
						if (current(ls) !== 61) {
							return 60;
						}
						else {
							next(ls);
							return RESERVED.TK_LE;
						}
					}
				case 62: {
						next(ls);
						if (current(ls) !== 61) {
							return 62;
						}
						else {
							next(ls);
							return RESERVED.TK_GE;
						}
					}
				case 126: {
						next(ls);
						if (current(ls) !== 61) {
							return 126;
						}
						else {
							next(ls);
							return RESERVED.TK_NE;
						}
					}
				case 34:
				case 39: {
						read_string(ls, ls.current, seminfo);
						return RESERVED.TK_STRING;
					}
				case 46: {
						save_and_next(ls);
						if (check_next(ls, CLib.CharPtr.toCharPtr(".")) !== 0) {
							if (check_next(ls, CLib.CharPtr.toCharPtr(".")) !== 0) {
								return RESERVED.TK_DOTS; //...
							}
							else {
								return RESERVED.TK_CONCAT; //..
							}
						}
						else if (!CLib.isdigit(ls.current)) {
							return 46;
						}
						else {
							read_numeral(ls, seminfo);
							return RESERVED.TK_NUMBER;
						}
					}
				case LuaZIO.EOZ: {
						return RESERVED.TK_EOS;
					}
				default: {
						if (CLib.isspace(ls.current)) {
							LuaLimits.lua_assert(!currIsNewline(ls));
							next(ls);
							continue;
						}
						else if (CLib.isdigit(ls.current)) {
							read_numeral(ls, seminfo);
							return RESERVED.TK_NUMBER;
						}
						else if (CLib.isalpha(ls.current) || ls.current === 95) {
							// identifier or reserved word
							let ts: LuaObject.TString;
							do {
								save_and_next(ls);
							} while (CLib.isalnum(ls.current) || ls.current === 95);
							ts = luaX_newstring(ls, LuaZIO.luaZ_buffer(ls.buff), LuaZIO.luaZ_bufflen(ls.buff));
							if (ts.getTsv().reserved > 0) { // reserved word?
								return ts.getTsv().reserved - 1 + FIRST_RESERVED;
							}
							else {
								seminfo.ts = ts;
								return RESERVED.TK_NAME;
							}
						}
						else {
							const c = ls.current;
							next(ls);
							return c; // single-char tokens (+ - /...)
						}
					}
			}
		}
	}

	export function luaX_next(ls: LexState): void {
		ls.lastline = ls.linenumber;
		if (ls.lookahead.token !== RESERVED.TK_EOS) {
			// is there a look-ahead token?
			ls.t = new Token(ls.lookahead); // use this one
			ls.lookahead.token = RESERVED.TK_EOS; // and discharge it
		}
		else {
			ls.t.token = llex(ls, ls.t.seminfo); // read next token
		}
	}

	export function luaX_lookahead(ls: LexState): void {
		LuaLimits.lua_assert(ls.lookahead.token === RESERVED.TK_EOS);
		ls.lookahead.token = llex(ls, ls.lookahead.seminfo);
	}
}
