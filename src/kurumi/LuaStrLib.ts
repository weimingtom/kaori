// Java LuaStrLib.java
//
// ** $Id: lstrlib.c,v 1.132.1.4 2008/07/11 17:27:21 roberto Exp $
// ** Standard library for string operations and pattern-matching
// ** See Copyright Notice in lua.h
namespace LuaStrLib {
	export function str_len(L: LuaState.lua_State): number {
		const l = Conv.newInts(1); //uint
		LuaAuxLib.luaL_checklstring(L, 1, l); //out
		LuaAPI.lua_pushinteger(L, l[0]); //(int)
		return 1;
	}

	function posrelat(pos: number, len: number): number { //uint - ptrdiff_t - Int32 - ptrdiff_t - Int32
		// relative string position: negative means back from end
		if (pos < 0) {
			pos += Conv.toInt(len) + 1; //ptrdiff_t - Int32
		}
		return (pos >= 0) ? pos : 0;
	}

	export function str_sub(L: LuaState.lua_State): number {
		const l = Conv.newInts(1); //uint
		const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
		let start = posrelat(LuaAuxLib.luaL_checkinteger(L, 2), l[0]); //ptrdiff_t - Int32
		let end = posrelat(LuaAuxLib.luaL_optinteger(L, 3, -1), l[0]); //ptrdiff_t - Int32
		if (start < 1) {
			start = 1;
		}
		if (end > Conv.toInt(l[0])) { //ptrdiff_t - Int32
			end = Conv.toInt(l[0]); //ptrdiff_t - Int32
		}
		if (start <= end) {
			LuaAPI.lua_pushlstring(L, CLib.CharPtr.plus(s, start - 1), (end - start + 1)); //(uint)
		}
		else {
			Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr(""));
		}
		return 1;
	}

	export function str_reverse(L: LuaState.lua_State): number {
		const l = Conv.newInts(1); //uint
		const b = new LuaAuxLib.luaL_Buffer();
		const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
		LuaAuxLib.luaL_buffinit(L, b);
		while ((l[0]--) !== 0) {
			LuaAuxLib.luaL_addchar(b, s.get(l[0]));
		}
		LuaAuxLib.luaL_pushresult(b);
		return 1;
	}

	export function str_lower(L: LuaState.lua_State): number {
		const l = Conv.newInts(1); //uint
		let i: number; //uint
		const b = new LuaAuxLib.luaL_Buffer();
		const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
		LuaAuxLib.luaL_buffinit(L, b);
		for (i = 0; i < l[0]; i++) {
			LuaAuxLib.luaL_addchar(b, CLib.tolower(s.get(i)));
		}
		LuaAuxLib.luaL_pushresult(b);
		return 1;
	}

	export function str_upper(L: LuaState.lua_State): number {
		const l = Conv.newInts(1); //uint
		let i: number; //uint
		const b = new LuaAuxLib.luaL_Buffer();
		const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
		LuaAuxLib.luaL_buffinit(L, b);
		for (i = 0; i < l[0]; i++) {
			LuaAuxLib.luaL_addchar(b, CLib.toupper(s.get(i)));
		}
		LuaAuxLib.luaL_pushresult(b);
		return 1;
	}

	export function str_rep(L: LuaState.lua_State): number {
		const l = Conv.newInts(1); //uint
		const b = new LuaAuxLib.luaL_Buffer();
		const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
		let n = LuaAuxLib.luaL_checkint(L, 2);
		LuaAuxLib.luaL_buffinit(L, b);
		while (n-- > 0) {
			LuaAuxLib.luaL_addlstring(b, s, l[0]);
		}
		LuaAuxLib.luaL_pushresult(b);
		return 1;
	}

	export function str_byte(L: LuaState.lua_State): number {
		const l = Conv.newInts(1); //uint
		const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
		let posi = posrelat(LuaAuxLib.luaL_optinteger(L, 2, 1), l[0]); //ptrdiff_t - Int32
		let pose = posrelat(LuaAuxLib.luaL_optinteger(L, 3, posi), l[0]); //ptrdiff_t - Int32
		let n: number, i: number;
		if (posi <= 0) {
			posi = 1;
		}
		if (Conv.toInt(pose) > l[0]) { //uint
			pose = Conv.toInt(l[0]);
		}
		if (posi > pose) {
			return 0; // empty interval; return no values
		}
		n = Conv.toInt(pose - posi + 1);
		if (posi + n <= pose) { // overflow?
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("string slice too long"));
		}
		LuaAuxLib.luaL_checkstack(L, n, CLib.CharPtr.toCharPtr("string slice too long"));
		for (i = 0; i < n; i++) {
			LuaAPI.lua_pushinteger(L, s.get(posi + i - 1) & 0xff);
		}
		return n;
	}

	export function str_char(L: LuaState.lua_State): number {
		const n = LuaAPI.lua_gettop(L); // number of arguments
		let i: number;
		const b = new LuaAuxLib.luaL_Buffer();
		LuaAuxLib.luaL_buffinit(L, b);
		for (i = 1; i <= n; i++) {
			const c = LuaAuxLib.luaL_checkint(L, i);
			LuaAuxLib.luaL_argcheck(L, 0 <= c && c <= 255, i, "invalid value");
			LuaAuxLib.luaL_addchar(b, Conv.toChar(c));
		}
		LuaAuxLib.luaL_pushresult(b);
		return 1;
	}

	function writer(L: LuaState.lua_State, b: any, size: number, B: any, t: ClassType): number { //uint
		// `b` is already the CharPtr holding `size` bytes to append.
		LuaAuxLib.luaL_addlstring((B as LuaAuxLib.luaL_Buffer), (b as CLib.CharPtr), size);
		return 0;
	}

	export class writer_delegate implements Lua.lua_Writer {
		public exec(L: LuaState.lua_State, p: CLib.CharPtr, sz: number, ud: any): number { //uint
			return writer(L, p, sz, ud, new ClassType(ClassType.TYPE_CHARPTR));
		}
	}

	export function str_dump(L: LuaState.lua_State): number {
		const b = new LuaAuxLib.luaL_Buffer();
		LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TFUNCTION);
		LuaAPI.lua_settop(L, 1);
		LuaAuxLib.luaL_buffinit(L, b);
		if (LuaAPI.lua_dump(L, new writer_delegate(), b) !== 0) {
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("unable to dump given function"));
		}
		LuaAuxLib.luaL_pushresult(b);
		return 1;
	}

//
//		 ** {======================================================
//		 ** PATTERN MATCHING
//		 ** =======================================================
//

	export const CAP_UNFINISHED = (-1);
	export const CAP_POSITION = (-2);

	export class capture_
	{
		public init: CLib.CharPtr = null;
		public len: number/*Int32*//*ptrdiff_t*/ = 0;
	}

	export class MatchState {
		public src_init: CLib.CharPtr = null;  /* init of source string */
		public src_end: CLib.CharPtr = null;  /* end (`\0') of source string */
		public L: LuaState.lua_State = null;
		public level: number = 0;  /* total number of captures (finished or unfinished) */

		public capture: capture_[] = Conv.newArray<capture_>(LuaConf.LUA_MAXCAPTURES, null as any);

		public constructor() {
			for (let i = 0; i < LuaConf.LUA_MAXCAPTURES; i++) {
				this.capture[i] = new capture_();
			}
		}
	}

	export const L_ESC = 37; // '%'
	export const SPECIALS = "^$*+?.([%-";

	function check_capture(ms: MatchState, l: number): number {
		l -= 49; // '1'
		if (l < 0 || l >= ms.level || ms.capture[l].len === CAP_UNFINISHED) {
			return LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("invalid capture index"));
		}
		return l;
	}

	function capture_to_close(ms: MatchState): number {
		let level = ms.level;
		for (level--; level >= 0; level--) {
			if (ms.capture[level].len === CAP_UNFINISHED) {
				return level;
			}
		}
		return LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("invalid pattern capture"));
	}

	function classend(ms: MatchState, p: CLib.CharPtr): CLib.CharPtr {
		p = new CLib.CharPtr(p);
		let c = p.get(0);
		p = p.next();
		switch (c) {
			case L_ESC: {
				if (p.get(0) === 0) {
					LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("malformed pattern (ends with " + LuaConf.LUA_QL("%%") + ")"));
				}
				return CLib.CharPtr.plus(p, 1);
			}
			case 91: { // '['
				if (p.get(0) === 94) { // '^'
					p = p.next();
				}
				do {
					// look for a `]'
					if (p.get(0) === 0) {
						LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("malformed pattern (missing " + LuaConf.LUA_QL("]") + ")"));
					}
					c = p.get(0);
					p = p.next();
					if (c === L_ESC && p.get(0) !== 0) {
						p = p.next(); // skip escapes (e.g. `%]')
					}
				} while (p.get(0) !== 93); // ']'
				return CLib.CharPtr.plus(p, 1);
			}
			default: {
				return p;
			}
		}
	}

	function match_class(c: number, cl: number): number {
		let res: boolean;
		switch (CLib.tolower(cl)) {
			case 97: { // 'a'
				res = CLib.isalpha(c);
				break;
			}
			case 99: { // 'c'
				res = CLib.iscntrl(c);
				break;
			}
			case 100: { // 'd'
				res = CLib.isdigit(c);
				break;
			}
			case 108: { // 'l'
				res = CLib.islower(c);
				break;
			}
			case 112: { // 'p'
				res = CLib.ispunct(c);
				break;
			}
			case 115: { // 's'
				res = CLib.isspace(c);
				break;
			}
			case 117: { // 'u'
				res = CLib.isupper(c);
				break;
			}
			case 119: { // 'w'
				res = CLib.isalnum(c);
				break;
			}
			case 120: { // 'x'
				res = CLib.isxdigit(Conv.toChar(c));
				break;
			}
			case 122: { // 'z'
				res = (c === 0);
				break;
			}
			default: {
				return (cl === c) ? 1 : 0;
			}
		}
		return (CLib.islower(cl) ? (res ? 1 : 0) : ((!res) ? 1 : 0));
	}

	function matchbracketclass(c: number, p: CLib.CharPtr, ec: CLib.CharPtr): number {
		let sig = 1;
		if (p.get(1) === 94) { // '^'
			sig = 0;
			p = p.next(); // skip the `^'
		}
		while (CLib.CharPtr.lessThan((p = p.next()), ec)) {
			if (CLib.CharPtr.isEqualChar(p, L_ESC)) {
				p = p.next();
				if (match_class(c, Conv.toUByte(p.get(0))) !== 0) {
					return sig;
				}
			}
			else if ((p.get(1) === 45) && (CLib.CharPtr.lessThan(CLib.CharPtr.plus(p, 2), ec))) { // '-'
				p = CLib.CharPtr.plus(p, 2);
				if (Conv.toUByte(p.get(-2)) <= c && (c <= Conv.toUByte(p.get(0)))) {
					return sig;
				}
			}
			else if (Conv.toUByte(p.get(0)) === c) {
				return sig;
			}
		}
		return (sig === 0) ? 1 : 0;
	}

	function singlematch(c: number, p: CLib.CharPtr, ep: CLib.CharPtr): number {
		switch (p.get(0)) {
			case 46: { // '.'
				return 1; // matches any char
			}
			case L_ESC: {
				return match_class(c, Conv.toUByte(p.get(1)));
			}
			case 91: { // '['
				return matchbracketclass(c, p, CLib.CharPtr.minus(ep, 1));
			}
			default: {
				return (Conv.toUByte(p.get(0)) === c) ? 1 : 0;
			}
		}
	}

	function matchbalance(ms: MatchState, s: CLib.CharPtr, p: CLib.CharPtr): CLib.CharPtr {
		if ((p.get(0) === 0) || (p.get(1) === 0)) {
			LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("unbalanced pattern"));
		}
		if (s.get(0) !== p.get(0)) {
			return null;
		}
		else {
			const b = p.get(0);
			const e = p.get(1);
			let cont = 1;
			while (CLib.CharPtr.lessThan((s = s.next()), ms.src_end)) {
				if (s.get(0) === e) {
					if (--cont === 0) {
						return CLib.CharPtr.plus(s, 1);
					}
				}
				else if (s.get(0) === b) {
					cont++;
				}
			}
		}
		return null; // string ends out of balance
	}

	function max_expand(ms: MatchState, s: CLib.CharPtr, p: CLib.CharPtr, ep: CLib.CharPtr): CLib.CharPtr {
		let i = 0; // counts maximum expand for item - ptrdiff_t - Int32
		while ((CLib.CharPtr.lessThan(CLib.CharPtr.plus(s, i), ms.src_end)) && (singlematch(Conv.toUByte(s.get(i)), p, ep) !== 0)) {
			i++;
		}
		// keeps trying to match with the maximum repetitions
		while (i >= 0) {
			const res = match(ms, CLib.CharPtr.plus(s, i), CLib.CharPtr.plus(ep, 1));
			if (CLib.CharPtr.isNotEqual(res, null)) {
				return res;
			}
			i--; // else didn't match; reduce 1 repetition to try again
		}
		return null;
	}

	function min_expand(ms: MatchState, s: CLib.CharPtr, p: CLib.CharPtr, ep: CLib.CharPtr): CLib.CharPtr {
		for (; ;) {
			const res = match(ms, s, CLib.CharPtr.plus(ep, 1));
			if (CLib.CharPtr.isNotEqual(res, null)) {
				return res;
			}
			else if ((CLib.CharPtr.lessThan(s, ms.src_end)) && (singlematch(Conv.toUByte(s.get(0)), p, ep) !== 0)) {
				s = s.next(); // try with one more repetition
			}
			else {
				return null;
			}
		}
	}

	function start_capture(ms: MatchState, s: CLib.CharPtr, p: CLib.CharPtr, what: number): CLib.CharPtr {
		let res: CLib.CharPtr;
		const level = ms.level;
		if (level >= LuaConf.LUA_MAXCAPTURES) {
			LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("too many captures"));
		}
		ms.capture[level].init = s;
		ms.capture[level].len = what;
		ms.level = level + 1;
		if (CLib.CharPtr.isEqual((res = match(ms, s, p)), null)) { // match failed?
			ms.level--; // undo capture
		}
		return res;
	}

	function end_capture(ms: MatchState, s: CLib.CharPtr, p: CLib.CharPtr): CLib.CharPtr {
		const l = capture_to_close(ms);
		let res: CLib.CharPtr;
		ms.capture[l].len = CLib.CharPtr.minus(s, ms.capture[l].init); // close capture
		if (CLib.CharPtr.isEqual((res = match(ms, s, p)), null)) { // match failed?
			ms.capture[l].len = CAP_UNFINISHED; // undo capture
		}
		return res;
	}

	function match_capture(ms: MatchState, s: CLib.CharPtr, l: number): CLib.CharPtr {
		let len: number; //uint
		l = check_capture(ms, l);
		len = ms.capture[l].len; //(uint)
		if (Conv.toInt(CLib.CharPtr.minus(ms.src_end, s)) >= len && CLib.memcmp(ms.capture[l].init, s, len) === 0) { //uint
			return CLib.CharPtr.plus(s, len);
		}
		else {
			return null;
		}
	}

	function match(ms: MatchState, s: CLib.CharPtr, p: CLib.CharPtr): CLib.CharPtr {
		s = new CLib.CharPtr(s);
		p = new CLib.CharPtr(p);
		//init: /* using goto's to optimize tail recursion */
		while (true) {
			let init = false;
			switch (p.get(0)) {
				case 40: { // '('
					// start capture
					if (p.get(1) === 41) { // ')', position capture?
						return start_capture(ms, s, CLib.CharPtr.plus(p, 2), CAP_POSITION);
					}
					else {
						return start_capture(ms, s, CLib.CharPtr.plus(p, 1), CAP_UNFINISHED);
					}
				}
				case 41: { // ')'
					// end capture
					return end_capture(ms, s, CLib.CharPtr.plus(p, 1));
				}
				case L_ESC: {
					let init2 = false;
					switch (p.get(1)) {
						case 98: { // 'b'
							// balanced string?
							s = matchbalance(ms, s, CLib.CharPtr.plus(p, 2));
							if (CLib.CharPtr.isEqual(s, null)) {
								return null;
							}
							p = CLib.CharPtr.plus(p, 4);
							//goto init;  /* else return match(ms, s, p+4); */
							init2 = true;
							break;
						}
						case 102: { // 'f'
							// frontier?
							let ep: CLib.CharPtr;
							let previous: number;
							p = CLib.CharPtr.plus(p, 2);
							if (p.get(0) !== 91) { // '['
								LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("missing " + LuaConf.LUA_QL("[") + " after " + LuaConf.LUA_QL("%%f") + " in pattern"));
							}
							ep = classend(ms, p); // points to what is next
							previous = (CLib.CharPtr.isEqual(s, ms.src_init)) ? 0 : s.get(-1);
							if ((matchbracketclass(Conv.toUByte(previous), p, CLib.CharPtr.minus(ep, 1)) !== 0) || (matchbracketclass(Conv.toUByte(s.get(0)), p, CLib.CharPtr.minus(ep, 1)) === 0)) {
								return null;
							}
							p = ep;
							//goto init;  /* else return match(ms, s, ep); */
							init2 = true;
							break;
						}
						default: {
							if (CLib.isdigit(Conv.toUByte(p.get(1)))) {
								// capture results (%0-%9)?
								s = match_capture(ms, s, Conv.toUByte(p.get(1)));
								if (CLib.CharPtr.isEqual(s, null)) {
									return null;
								}
								p = CLib.CharPtr.plus(p, 2);
								//goto init;
								// else return match(ms, s, p+2)
								init2 = true;
								break;
							}
							//goto dflt;
							// case default
							if (true) {
								//------------------dflt start--------------
								// it is a pattern item
								const ep = classend(ms, p); // points to what is next
								const m = (CLib.CharPtr.lessThan(s, ms.src_end)) && (singlematch(Conv.toUByte(s.get(0)), p, ep) !== 0) ? 1 : 0;
								let init3 = false;
								switch (ep.get(0)) {
									case 63: { // '?'
										// optional
										let res: CLib.CharPtr;
										if ((m !== 0) && CLib.CharPtr.isNotEqual((res = match(ms, CLib.CharPtr.plus(s, 1), CLib.CharPtr.plus(ep, 1))), null)) {
											return res;
										}
										p = CLib.CharPtr.plus(ep, 1);
										//goto init;  /* else return match(ms, s, ep+1); */
										init3 = true;
										break;
									}
									case 42: { // '*'
										// 0 or more repetitions
										return max_expand(ms, s, p, ep);
									}
									case 43: { // '+'
										// 1 or more repetitions
										return ((m !== 0) ? max_expand(ms, CLib.CharPtr.plus(s, 1), p, ep) : null);
									}
									case 45: { // '-'
										// 0 or more repetitions (minimum)
										return min_expand(ms, s, p, ep);
									}
									default: {
										if (m === 0) {
											return null;
										}
										s = s.next();
										p = ep;
										//goto init;  /* else return match(ms, s+1, ep); */
										init3 = true;
										break;
									}
								}
								if (init3 === true) {
									init2 = true;
									break;
								}
								else {
									break;
								}
								//------------------dflt end--------------
							}
						}
					}
					if (init2 === true) {
						init = true;
						break;
					}
					else {
						break;
					}
				}
				case 0: { // '\0'
					// end of pattern
					return s; // match succeeded
				}
				case 36: { // '$'
					if (p.get(1) === 0) { // is the `$' the last char in pattern?
						return (CLib.CharPtr.isEqual(s, ms.src_end)) ? s : null; // check end of string
					}
					else {
						//goto dflt;
						//------------------dflt start--------------
						// it is a pattern item
						const ep = classend(ms, p); // points to what is next
						const m = (CLib.CharPtr.lessThan(s, ms.src_end)) && (singlematch(Conv.toUByte(s.get(0)), p, ep) !== 0) ? 1 : 0;
						let init2 = false;
						switch (ep.get(0)) {
							case 63: { // '?'
								// optional
								let res: CLib.CharPtr;
								if ((m !== 0) && CLib.CharPtr.isNotEqual((res = match(ms, CLib.CharPtr.plus(s, 1), CLib.CharPtr.plus(ep, 1))), null)) {
									return res;
								}
								p = CLib.CharPtr.plus(ep, 1);
								//goto init;  /* else return match(ms, s, ep+1); */
								init2 = true;
								break;
							}
							case 42: { // '*'
								// 0 or more repetitions
								return max_expand(ms, s, p, ep);
							}
							case 43: { // '+'
								// 1 or more repetitions
								return ((m !== 0) ? max_expand(ms, CLib.CharPtr.plus(s, 1), p, ep) : null);
							}
							case 45: { // '-'
								// 0 or more repetitions (minimum)
								return min_expand(ms, s, p, ep);
							}
							default: {
								if (m === 0) {
									return null;
								}
								s = s.next();
								p = ep;
								//goto init;
								// else return match(ms, s+1, ep);
								init2 = true;
								break;
							}
						}
						if (init2 === true) {
							init = true;
							break;
						}
						else {
							break;
						}
						//------------------dflt end--------------
					}
				}
				default: {
					//dflt:
					// it is a pattern item
					const ep = classend(ms, p); // points to what is next
					const m = (CLib.CharPtr.lessThan(s, ms.src_end)) && (singlematch(Conv.toUByte(s.get(0)), p, ep) !== 0) ? 1 : 0;
					let init2 = false;
					switch (ep.get(0)) {
						case 63: { // '?'
							// optional
							let res: CLib.CharPtr;
							if ((m !== 0) && CLib.CharPtr.isNotEqual((res = match(ms, CLib.CharPtr.plus(s, 1), CLib.CharPtr.plus(ep, 1))), null)) {
								return res;
							}
							p = CLib.CharPtr.plus(ep, 1);
							//goto init;  /* else return match(ms, s, ep+1); */
							init2 = true;
							break;
						}
						case 42: { // '*'
							// 0 or more repetitions
							return max_expand(ms, s, p, ep);
						}
						case 43: { // '+'
							// 1 or more repetitions
							return ((m !== 0) ? max_expand(ms, CLib.CharPtr.plus(s, 1), p, ep) : null);
						}
						case 45: { // '-'
							// 0 or more repetitions (minimum)
							return min_expand(ms, s, p, ep);
						}
						default: {
							if (m === 0) {
								return null;
							}
							s = s.next();
							p = ep;
							//goto init;  /* else return match(ms, s+1, ep); */
							init2 = true;
							break;
						}
					}
					if (init2 === true) {
						init = true;
						break;
					}
					else {
						break;
					}
				}
			}
			if (init === true) {
				continue;
			}
			else {
				break;
			}
		}
		return null; //FIXME:unreachable
	}

	function lmemfind(s1: CLib.CharPtr, l1: number, s2: CLib.CharPtr, l2: number): CLib.CharPtr { //uint - uint
		if (l2 === 0) {
			return s1; // empty strings are everywhere
		}
		else if (l2 > l1) {
			return null; // avoids a negative `l1'
		}
		else {
			let init: CLib.CharPtr; // to search for a `*s2' inside `s1'
			l2--; // 1st char will be checked by `memchr'
			l1 = l1 - l2; // `s2' cannot be found after that
			while (l1 > 0 && CLib.CharPtr.isNotEqual((init = CLib.memchr(s1, s2.get(0), l1)), null)) {
				init = init.next(); // 1st char is already checked
				if (CLib.memcmp(init, CLib.CharPtr.plus(s2, 1), l2) === 0) {
					return CLib.CharPtr.minus(init, 1);
				}
				else {
					// correct `l1' and `s1' to try again
					l1 -= Conv.toInt(CLib.CharPtr.minus(init, s1)); //uint
					s1 = init;
				}
			}
			return null; // not found
		}
	}

	function push_onecapture(ms: MatchState, i: number, s: CLib.CharPtr, e: CLib.CharPtr): void {
		if (i >= ms.level) {
			if (i === 0) { // ms.level == 0, too
				LuaAPI.lua_pushlstring(ms.L, s, CLib.CharPtr.minus(e, s)); // add whole match - (uint)
			}
			else {
				LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("invalid capture index"));
			}
		}
		else {
			const l = ms.capture[i].len; //ptrdiff_t - Int32
			if (l === CAP_UNFINISHED) {
				LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("unfinished capture"));
			}
			if (l === CAP_POSITION) {
				LuaAPI.lua_pushinteger(ms.L, CLib.CharPtr.minus(ms.capture[i].init, ms.src_init) + 1);
			}
			else {
				LuaAPI.lua_pushlstring(ms.L, ms.capture[i].init, l); //(uint)
			}
		}
	}

	function push_captures(ms: MatchState, s: CLib.CharPtr, e: CLib.CharPtr): number {
		let i: number;
		const nlevels = ((ms.level === 0) && (CLib.CharPtr.isNotEqual(s, null))) ? 1 : ms.level;
		LuaAuxLib.luaL_checkstack(ms.L, nlevels, CLib.CharPtr.toCharPtr("too many captures"));
		for (i = 0; i < nlevels; i++) {
			push_onecapture(ms, i, s, e);
		}
		return nlevels; // number of strings pushed
	}

	function str_find_aux(L: LuaState.lua_State, find: number): number {
		const l1 = Conv.newInts(1); //uint
		const l2 = Conv.newInts(1); //uint
		const s = LuaAuxLib.luaL_checklstring(L, 1, l1); //out
		let p = LuaAuxLib.luaL_checklstring(L, 2, l2); //out
		let init = posrelat(LuaAuxLib.luaL_optinteger(L, 3, 1), l1[0]) - 1; //ptrdiff_t - Int32
		if (init < 0) {
			init = 0;
		}
		else if (Conv.toInt(init) > l1[0]) { //uint
			init = Conv.toInt(l1[0]); //ptrdiff_t - Int32
		}
		if ((find !== 0) && ((LuaAPI.lua_toboolean(L, 4) !== 0) || CLib.CharPtr.isEqual(CLib.strpbrk(p, CLib.CharPtr.toCharPtr(SPECIALS)), null))) { // explicit request?
			// or no special characters?
			// do a plain search
			const s2 = lmemfind(CLib.CharPtr.plus(s, init), Conv.toInt(l1[0] - init), p, Conv.toInt(l2[0])); //uint - uint
			if (CLib.CharPtr.isNotEqual(s2, null)) {
				LuaAPI.lua_pushinteger(L, CLib.CharPtr.minus(s2, s) + 1);
				LuaAPI.lua_pushinteger(L, Conv.toInt(CLib.CharPtr.minus(s2, s) + l2[0]));
				return 2;
			}
		}
		else {
			const ms = new MatchState();
			let anchor = 0;
			if (p.get(0) === 94) { // '^'
				p = p.next();
				anchor = 1;
			}
			let s1 = CLib.CharPtr.plus(s, init);
			ms.L = L;
			ms.src_init = s;
			ms.src_end = CLib.CharPtr.plus(s, l1[0]);
			do {
				let res: CLib.CharPtr;
				ms.level = 0;
				if (CLib.CharPtr.isNotEqual((res = match(ms, s1, p)), null)) {
					if (find !== 0) {
						LuaAPI.lua_pushinteger(L, CLib.CharPtr.minus(s1, s) + 1); // start
						LuaAPI.lua_pushinteger(L, CLib.CharPtr.minus(res, s)); // end
						return push_captures(ms, null, null) + 2;
					}
					else {
						return push_captures(ms, s1, res);
					}
				}
			} while ((CLib.CharPtr.lessEqual((s1 = s1.next()), ms.src_end)) && (anchor === 0));
		}
		LuaAPI.lua_pushnil(L); // not found
		return 1;
	}

	export function str_find(L: LuaState.lua_State): number {
		return str_find_aux(L, 1);
	}

	export function str_match(L: LuaState.lua_State): number {
		return str_find_aux(L, 0);
	}

	export function gmatch_aux(L: LuaState.lua_State): number {
		const ms = new MatchState();
		const ls = Conv.newInts(1); //uint
		const s = LuaAPI.lua_tolstring(L, Lua.lua_upvalueindex(1), ls); //out
		const p = Lua.lua_tostring(L, Lua.lua_upvalueindex(2));
		let src: CLib.CharPtr;
		ms.L = L;
		ms.src_init = s;
		ms.src_end = CLib.CharPtr.plus(s, ls[0]);
		for (src = CLib.CharPtr.plus(s, LuaAPI.lua_tointeger(L, Lua.lua_upvalueindex(3))); CLib.CharPtr.lessEqual(src, ms.src_end); src = src.next()) { //(uint)
			let e: CLib.CharPtr;
			ms.level = 0;
			if (CLib.CharPtr.isNotEqual((e = match(ms, src, p)), null)) {
				let newstart = CLib.CharPtr.minus(e, s); //lua_Integer - Int32
				if (CLib.CharPtr.isEqual(e, src)) {
					newstart++; // empty match? go at least one position
				}
				LuaAPI.lua_pushinteger(L, newstart);
				LuaAPI.lua_replace(L, Lua.lua_upvalueindex(3));
				return push_captures(ms, src, e);
			}
		}
		return 0; // not found
	}

	export function gmatch(L: LuaState.lua_State): number {
		LuaAuxLib.luaL_checkstring(L, 1);
		LuaAuxLib.luaL_checkstring(L, 2);
		LuaAPI.lua_settop(L, 2);
		LuaAPI.lua_pushinteger(L, 0);
		LuaAPI.lua_pushcclosure(L, new LuaStrLib_delegate("gmatch_aux"), 3);
		return 1;
	}

	export function gfind_nodef(L: LuaState.lua_State): number {
		return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("string.gfind") + " was renamed to " + LuaConf.LUA_QL("string.gmatch")));
	}

	function add_s(ms: MatchState, b: LuaAuxLib.luaL_Buffer, s: CLib.CharPtr, e: CLib.CharPtr): void {
		const l = Conv.newInts(1); //uint
		let i: number;
		const news = LuaAPI.lua_tolstring(ms.L, 3, l); //out
		for (i = 0; i < l[0]; i++) {
			if (news.get(i) !== L_ESC) {
				LuaAuxLib.luaL_addchar(b, news.get(i));
			}
			else {
				i++; // skip ESC
				if (!CLib.isdigit(Conv.toUByte(news.get(i)))) {
					LuaAuxLib.luaL_addchar(b, news.get(i));
				}
				else if (news.get(i) === 48) { // '0'
					LuaAuxLib.luaL_addlstring(b, s, CLib.CharPtr.minus(e, s)); //(uint)
				}
				else {
					push_onecapture(ms, news.get(i) - 49, s, e); // '1'
					LuaAuxLib.luaL_addvalue(b); // add capture to accumulated result
				}
			}
		}
	}

	function add_value(ms: MatchState, b: LuaAuxLib.luaL_Buffer, s: CLib.CharPtr, e: CLib.CharPtr): void {
		const L = ms.L;
		switch (LuaAPI.lua_type(L, 3)) {
			case Lua.LUA_TNUMBER:
			case Lua.LUA_TSTRING: {
				add_s(ms, b, s, e);
				return;
			}
			case Lua.LUA_TFUNCTION: {
				let n: number;
				LuaAPI.lua_pushvalue(L, 3);
				n = push_captures(ms, s, e);
				LuaAPI.lua_call(L, n, 1);
				break;
			}
			case Lua.LUA_TTABLE: {
				push_onecapture(ms, 0, s, e);
				LuaAPI.lua_gettable(L, 3);
				break;
			}
		}
		if (LuaAPI.lua_toboolean(L, -1) === 0) {
			// nil or false?
			Lua.lua_pop(L, 1);
			LuaAPI.lua_pushlstring(L, s, CLib.CharPtr.minus(e, s)); // keep original text - (uint)
		}
		else if (LuaAPI.lua_isstring(L, -1) === 0) {
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("invalid replacement value (a %s)"), LuaAuxLib.luaL_typename(L, -1));
		}
		LuaAuxLib.luaL_addvalue(b); // add result to accumulator
	}

	export function str_gsub(L: LuaState.lua_State): number {
		const srcl = Conv.newInts(1); //uint
		let src = LuaAuxLib.luaL_checklstring(L, 1, srcl); //out
		let p = LuaAuxLib.luaL_checkstring(L, 2);
		const tr = LuaAPI.lua_type(L, 3);
		const max_s = LuaAuxLib.luaL_optint(L, 4, Conv.toInt(srcl[0] + 1));
		let anchor = 0;
		if (p.get(0) === 94) { // '^'
			p = p.next();
			anchor = 1;
		}
		let n = 0;
		const ms = new MatchState();
		const b = new LuaAuxLib.luaL_Buffer();
		LuaAuxLib.luaL_argcheck(L, tr === Lua.LUA_TNUMBER || tr === Lua.LUA_TSTRING || tr === Lua.LUA_TFUNCTION || tr === Lua.LUA_TTABLE, 3, "string/function/table expected");
		LuaAuxLib.luaL_buffinit(L, b);
		ms.L = L;
		ms.src_init = src;
		ms.src_end = CLib.CharPtr.plus(src, srcl[0]);
		while (n < max_s) {
			let e: CLib.CharPtr;
			ms.level = 0;
			e = match(ms, src, p);
			if (CLib.CharPtr.isNotEqual(e, null)) {
				n++;
				add_value(ms, b, src, e);
			}
			if ((CLib.CharPtr.isNotEqual(e, null)) && CLib.CharPtr.greaterThan(e, src)) { // non empty match?
				src = e; // skip it
			}
			else if (CLib.CharPtr.lessThan(src, ms.src_end)) {
				const c = src.get(0);
				src = src.next();
				LuaAuxLib.luaL_addchar(b, c);
			}
			else {
				break;
			}
			if (anchor !== 0) {
				break;
			}
		}
		LuaAuxLib.luaL_addlstring(b, src, CLib.CharPtr.minus(ms.src_end, src)); //(uint)
		LuaAuxLib.luaL_pushresult(b);
		LuaAPI.lua_pushinteger(L, n); // number of substitutions
		return 2;
	}

	// }======================================================

	// maximum size of each formatted item (> len(format('%99.99f', -1e308)))
	export const MAX_ITEM = 512;
	// valid flags in a format specification
	export const FLAGS = "-+ #0";
//
//		 ** maximum size of each format specification (such as '%-099.99d')
//		 ** (+10 accounts for %99.99x plus margin of error)
//
	export const MAX_FORMAT = (FLAGS.length + 1) + (LuaConf.LUA_INTFRMLEN.length + 1) + 10;

	function addquoted(L: LuaState.lua_State, b: LuaAuxLib.luaL_Buffer, arg: number): void {
		const l = Conv.newInts(1); //uint
		let s = LuaAuxLib.luaL_checklstring(L, arg, l); //out
		LuaAuxLib.luaL_addchar(b, 34); // '"'
		while ((l[0]--) !== 0) {
			switch (s.get(0)) {
				case 34: // '"'
				case 92: // '\\'
				case 10: { // '\n'
					LuaAuxLib.luaL_addchar(b, 92); // '\\'
					LuaAuxLib.luaL_addchar(b, s.get(0));
					break;
				}
				case 13: { // '\r'
					LuaAuxLib.luaL_addlstring(b, CLib.CharPtr.toCharPtr("\\r"), 2);
					break;
				}
				case 0: {
					LuaAuxLib.luaL_addlstring(b, CLib.CharPtr.toCharPtr("\\000"), 4);
					break;
				}
				default: {
					LuaAuxLib.luaL_addchar(b, s.get(0));
					break;
				}
			}
			s = s.next();
		}
		LuaAuxLib.luaL_addchar(b, 34); // '"'
	}

	function scanformat(L: LuaState.lua_State, strfrmt: CLib.CharPtr, form: CLib.CharPtr): CLib.CharPtr {
		let p = strfrmt;
		while (p.get(0) !== 0 && CLib.CharPtr.isNotEqual(CLib.strchr(CLib.CharPtr.toCharPtr(FLAGS), p.get(0)), null)) {
			p = p.next(); // skip flags
		}
		if (Conv.toInt(CLib.CharPtr.minus(p, strfrmt)) >= (FLAGS.length + 1)) { //uint
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("invalid format (repeated flags)"));
		}
		if (CLib.isdigit(Conv.toUByte(p.get(0)))) {
			p = p.next(); // skip width
		}
		if (CLib.isdigit(Conv.toUByte(p.get(0)))) {
			p = p.next(); // (2 digits at most)
		}
		if (p.get(0) === 46) { // '.'
			p = p.next();
			if (CLib.isdigit(Conv.toUByte(p.get(0)))) {
				p = p.next(); // skip precision
			}
			if (CLib.isdigit(Conv.toUByte(p.get(0)))) {
				p = p.next(); // (2 digits at most)
			}
		}
		if (CLib.isdigit(Conv.toUByte(p.get(0)))) {
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("invalid format (width or precision too long)"));
		}
		form.set(0, 37); // '%'
		form = form.next();
		CLib.strncpy(form, strfrmt, CLib.CharPtr.minus(p, strfrmt) + 1);
		form = CLib.CharPtr.plus(form, CLib.CharPtr.minus(p, strfrmt) + 1);
		form.set(0, 0); // '\0'
		return p;
	}

	function addintlen(form: CLib.CharPtr): void {
		const l = CLib.strlen(form); //(uint) - uint
		const spec = form.get(l - 1);
		CLib.strcpy(CLib.CharPtr.plus(form, l - 1), CLib.CharPtr.toCharPtr(LuaConf.LUA_INTFRMLEN));
		form.set(l + (LuaConf.LUA_INTFRMLEN.length + 1) - 2, spec);
		form.set(l + (LuaConf.LUA_INTFRMLEN.length + 1) - 1, 0);
	}

	export function str_format(L: LuaState.lua_State): number {
		let arg = 1;
		const sfl = Conv.newInts(1); //uint
		let strfrmt = LuaAuxLib.luaL_checklstring(L, arg, sfl); //out
		const strfrmt_end = CLib.CharPtr.plus(strfrmt, sfl[0]);
		const b = new LuaAuxLib.luaL_Buffer();
		LuaAuxLib.luaL_buffinit(L, b);
		while (CLib.CharPtr.lessThan(strfrmt, strfrmt_end)) {
			if (strfrmt.get(0) !== L_ESC) {
				LuaAuxLib.luaL_addchar(b, strfrmt.get(0));
				strfrmt = strfrmt.next();
			}
			else if (strfrmt.get(1) === L_ESC) {
				LuaAuxLib.luaL_addchar(b, strfrmt.get(0)); // %%
				strfrmt = CLib.CharPtr.plus(strfrmt, 2);
			}
			else {
				// format item
				strfrmt = strfrmt.next();
				const form = CLib.CharPtr.toCharPtr(Conv.newChars(MAX_FORMAT)); // to store the format (`%...')
				const buff = CLib.CharPtr.toCharPtr(Conv.newChars(MAX_ITEM)); // to store the formatted item
				arg++;
				strfrmt = scanformat(L, strfrmt, form);
				const ch = strfrmt.get(0);
				strfrmt = strfrmt.next();
				switch (ch) {
					case 99: { // 'c'
						CLib.sprintf(buff, form, Conv.toInt(LuaAuxLib.luaL_checknumber(L, arg)));
						break;
					}
					case 100: // 'd'
					case 105: { // 'i'
						addintlen(form);
						CLib.sprintf(buff, form, Conv.toLong(LuaAuxLib.luaL_checknumber(L, arg))); //LUA_INTFRM_T - Int64
						break;
					}
					case 111: // 'o'
					case 117: // 'u'
					case 120: // 'x'
					case 88: { // 'X'
						addintlen(form);
						CLib.sprintf(buff, form, Conv.toLong(LuaAuxLib.luaL_checknumber(L, arg))); //UNSIGNED_LUA_INTFRM_T - UInt64
						break;
					}
					case 101: // 'e'
					case 69: // 'E'
					case 102: // 'f'
					case 103: // 'g'
					case 71: { // 'G'
						CLib.sprintf(buff, form, LuaAuxLib.luaL_checknumber(L, arg));
						break;
					}
					case 113: { // 'q'
						addquoted(L, b, arg);
						continue; // skip the 'addsize' at the end
					}
					case 115: { // 's'
						const l = Conv.newInts(1); //uint
						const s = LuaAuxLib.luaL_checklstring(L, arg, l); //out
						if (CLib.CharPtr.isEqual(CLib.strchr(form, 46), null) && l[0] >= 100) {
//                                     no precision and string is too long to be formatted;
//									 keep original string
							LuaAPI.lua_pushvalue(L, arg);
							LuaAuxLib.luaL_addvalue(b);
							continue; // skip the `addsize' at the end
						}
						else {
							CLib.sprintf(buff, form, s);
							break;
						}
					}
					default: { // also treat cases `pnLlh'
						return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("invalid option " + LuaConf.LUA_QL("%%%c") + " to " + LuaConf.LUA_QL("format")), strfrmt.get(-1));
					}
				}
				LuaAuxLib.luaL_addlstring(b, buff, CLib.strlen(buff)); //(uint)
			}
		}
		LuaAuxLib.luaL_pushresult(b);
		return 1;
	}

	export class LuaStrLib_delegate implements Lua.lua_CFunction {
		private name: string;

		public constructor(name: string) {
			this.name = name;
		}

		public exec(L: LuaState.lua_State): number {
			if (this.name === "str_byte") {
				return LuaStrLib.str_byte(L);
			}
			else if (this.name === "str_char") {
				return LuaStrLib.str_char(L);
			}
			else if (this.name === "str_dump") {
				return LuaStrLib.str_dump(L);
			}
			else if (this.name === "str_find") {
				return LuaStrLib.str_find(L);
			}
			else if (this.name === "str_format") {
				return LuaStrLib.str_format(L);
			}
			else if (this.name === "gfind_nodef") {
				return LuaStrLib.gfind_nodef(L);
			}
			else if (this.name === "gmatch") {
				return LuaStrLib.gmatch(L);
			}
			else if (this.name === "str_gsub") {
				return LuaStrLib.str_gsub(L);
			}
			else if (this.name === "str_len") {
				return LuaStrLib.str_len(L);
			}
			else if (this.name === "str_lower") {
				return LuaStrLib.str_lower(L);
			}
			else if (this.name === "str_match") {
				return LuaStrLib.str_match(L);
			}
			else if (this.name === "str_rep") {
				return LuaStrLib.str_rep(L);
			}
			else if (this.name === "str_reverse") {
				return LuaStrLib.str_reverse(L);
			}
			else if (this.name === "str_sub") {
				return LuaStrLib.str_sub(L);
			}
			else if (this.name === "str_upper") {
				return LuaStrLib.str_upper(L);
			}
			else if (this.name === "gmatch_aux") {
				return LuaStrLib.gmatch_aux(L);
			}
			else {
				return 0;
			}
		}
	}

	const strlib: LuaAuxLib.luaL_Reg[] = [
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("byte"), new LuaStrLib_delegate("str_byte")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("char"), new LuaStrLib_delegate("str_char")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("dump"), new LuaStrLib_delegate("str_dump")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("find"), new LuaStrLib_delegate("str_find")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("format"), new LuaStrLib_delegate("str_format")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("gfind"), new LuaStrLib_delegate("gfind_nodef")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("gmatch"), new LuaStrLib_delegate("gmatch")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("gsub"), new LuaStrLib_delegate("str_gsub")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("len"), new LuaStrLib_delegate("str_len")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("lower"), new LuaStrLib_delegate("str_lower")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("match"), new LuaStrLib_delegate("str_match")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("rep"), new LuaStrLib_delegate("str_rep")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("reverse"), new LuaStrLib_delegate("str_reverse")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("sub"), new LuaStrLib_delegate("str_sub")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("upper"), new LuaStrLib_delegate("str_upper")),
		new LuaAuxLib.luaL_Reg(null, null)
	];

	function createmetatable(L: LuaState.lua_State): void {
		LuaAPI.lua_createtable(L, 0, 1); // create metatable for strings
		Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("")); // dummy string
		LuaAPI.lua_pushvalue(L, -2);
		LuaAPI.lua_setmetatable(L, -2); // set string metatable
		Lua.lua_pop(L, 1); // pop dummy string
		LuaAPI.lua_pushvalue(L, -2); // string library...
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("__index")); //...is the __index metamethod
		Lua.lua_pop(L, 1); // pop metatable
	}

//
//		 ** Open string library
//
	export function luaopen_string(L: LuaState.lua_State): number {
		LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_STRLIBNAME), strlib);
		///#if LUA_COMPAT_GFIND
		LuaAPI.lua_getfield(L, -1, CLib.CharPtr.toCharPtr("gmatch"));
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("gfind"));
		///#endif
		createmetatable(L);
		return 1;
	}
}

