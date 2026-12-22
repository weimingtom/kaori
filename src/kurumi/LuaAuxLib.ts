// Java LuaAuxLib.java
//
// ** $Id: lauxlib.c,v 1.159.1.3 2008/01/21 13:20:51 roberto Exp $
// ** Auxiliary functions for building Lua libraries
// ** See Copyright Notice in lua.h

namespace LuaAuxLib {
	export function luaL_getn(L: LuaState.lua_State, i: number): number {
		return Conv.toInt(LuaAPI.lua_objlen(L, i));
	}
	export function luaL_setn(L: LuaState.lua_State, i: number, j: number): void { // no op!
	}

	// extra error code for `luaL_load'
	export const LUA_ERRFILE = (Lua.LUA_ERRERR + 1);

	export class luaL_Reg {
		name: CLib.CharPtr;
		func: Lua.lua_CFunction;

		constructor(name: CLib.CharPtr, func: Lua.lua_CFunction) {
			this.name = name;
			this.func = func;
		}
	}

	// ** ===============================================================
	// ** some useful macros
	// ** ===============================================================

	export function luaL_argcheck(L: LuaState.lua_State, cond: boolean, numarg: number, extramsg: string): void {
		if (!cond) {
			luaL_argerror(L, numarg, CLib.CharPtr.toCharPtr(extramsg));
		}
	}

	export function luaL_checkstring(L: LuaState.lua_State, n: number): CLib.CharPtr {
		return luaL_checklstring(L, n);
	}

	export function luaL_optstring(L: LuaState.lua_State, n: number, d: CLib.CharPtr): CLib.CharPtr {
		const len = Conv.newInts(1); //uint
		return luaL_optlstring(L, n, d, len); //out
	}

	export function luaL_checkint(L: LuaState.lua_State, n: number): number {
		return luaL_checkinteger(L, n); //(int)
	}

	export class luaL_checkint_delegate implements luaL_opt_delegate_integer {
		exec(L: LuaState.lua_State, narg: number): number { //lua_Integer - Int32
			return luaL_checkint(L, narg);
		}
	}

	export function luaL_optint(L: LuaState.lua_State, n: number, d: number): number { //lua_Integer - Int32
		return luaL_optinteger(L, n, d); //(int)
	}

	export function luaL_checklong(L: LuaState.lua_State, n: number): number {
		return luaL_checkinteger(L, n);
	}

	export function luaL_optlong(L: LuaState.lua_State, n: number, d: number): number {
		return luaL_optinteger(L, n, d);
	}

	export function luaL_typename(L: LuaState.lua_State, i: number): CLib.CharPtr {
		return LuaAPI.lua_typename(L, LuaAPI.lua_type(L, i));
	}

	export function luaL_getmetatable(L: LuaState.lua_State, n: CLib.CharPtr): void {
		LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, n);
	}

	export interface luaL_opt_delegate {
		/*Double*/
		/*lua_Number*/
		exec(L: LuaState.lua_State, narg: number): number;
	}

	export function luaL_opt(L: LuaState.lua_State, f: luaL_opt_delegate, n: number, d: number): number { //lua_Number - lua_Number - Double
		// C: lua_isnoneornil(L,(n)) ? (d) : f(L,(n))
		// The Java port accidentally tested the default value as a stack index here.
		return Lua.lua_isnoneornil(L, n) ? d : f.exec(L, n);
	}

	export interface luaL_opt_delegate_integer {
		/*Int32*/
		/*lua_Integer*/
		exec(L: LuaState.lua_State, narg: number): number;
	}

	export function luaL_opt_integer(L: LuaState.lua_State, f: luaL_opt_delegate_integer, n: number, d: number): number { //lua_Number - lua_Integer - Int32
		return Conv.toInt(Lua.lua_isnoneornil(L, n) ? d : f.exec(L, (n))); //lua_Integer - Int32
	}

	// ** {======================================================
	// ** Generic Buffer manipulation
	// ** =======================================================

	export class luaL_Buffer {
		p: number = 0; /* current position in buffer */
		lvl: number = 0; /* number of strings in the stack (level) */
		L: LuaState.lua_State = null;
		buffer: CLib.CharPtr = CLib.CharPtr.toCharPtr(Conv.newChars(LuaConf.LUAL_BUFFERSIZE));
	}

	export function luaL_addchar(B: luaL_Buffer, c: number): void {
		if (B.p >= LuaConf.LUAL_BUFFERSIZE) {
			luaL_prepbuffer(B);
		}
		B.buffer.set(B.p++, c);
	}

	// compatibility only
	export function luaL_putchar(B: luaL_Buffer, c: number): void {
		luaL_addchar(B, c);
	}

	export function luaL_addsize(B: luaL_Buffer, n: number): void {
		B.p += n;
	}

	// }======================================================

	// compatibility with ref system

	// pre-defined references
	export const LUA_NOREF = (-2);
	export const LUA_REFNIL = (-1);

	// ** {======================================================
	// ** Error-report functions
	// ** =======================================================

	export function abs_index(L: LuaState.lua_State, i: number): number {
		return ((i) > 0 || (i) <= Lua.LUA_REGISTRYINDEX ? (i) : LuaAPI.lua_gettop(L) + (i) + 1);
	}

	// free list of references
	export const FREELIST_REF = 0;

	export function luaL_argerror(L: LuaState.lua_State, narg: number, extramsg: CLib.CharPtr): number {
		const ar = new Lua.lua_Debug();
		if (LuaDebug.lua_getstack(L, 0, ar) === 0) { // no stack frame?
			return luaL_error(L, CLib.CharPtr.toCharPtr("bad argument #%d (%s)"), narg, extramsg);
		}
		LuaDebug.lua_getinfo(L, CLib.CharPtr.toCharPtr("n"), ar);
		if (CLib.strcmp(ar.namewhat, CLib.CharPtr.toCharPtr("method")) === 0) {
			narg--; // do not count `self'
			if (narg === 0) { // error is in the self argument itself?
				return luaL_error(L, CLib.CharPtr.toCharPtr(`calling ${LuaConf.getLUA_QS()} on bad self ({1})`), ar.name, extramsg); //FIXME:
			}
		}
		if (CLib.CharPtr.isEqual(ar.name, null)) {
			ar.name = CLib.CharPtr.toCharPtr("?");
		}
		return luaL_error(L, CLib.CharPtr.toCharPtr(`bad argument #%d to ${LuaConf.getLUA_QS()} (%s)`), narg, ar.name, extramsg);
	}

	export function luaL_typerror(L: LuaState.lua_State, narg: number, tname: CLib.CharPtr): number {
		const msg = LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s expected, got %s"), tname, luaL_typename(L, narg));
		return luaL_argerror(L, narg, msg);
	}

	function tag_error(L: LuaState.lua_State, narg: number, tag: number): void {
		luaL_typerror(L, narg, LuaAPI.lua_typename(L, tag));
	}

	export function luaL_where(L: LuaState.lua_State, level: number): void {
		const ar = new Lua.lua_Debug();
		if (LuaDebug.lua_getstack(L, level, ar) !== 0) {
			// check function at level
			LuaDebug.lua_getinfo(L, CLib.CharPtr.toCharPtr("Sl"), ar); // get info about it
			if (ar.currentline > 0) {
				// is there info?
				LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s:%d: "), ar.short_src, ar.currentline);
				return;
			}
		}
		Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("")); // else, no information available...
	}

	export function luaL_error(L: LuaState.lua_State, fmt: CLib.CharPtr, ...p: any[]): number {
		luaL_where(L, 1);
		LuaAPI.lua_pushvfstring(L, fmt, p);
		LuaAPI.lua_concat(L, 2);
		return LuaAPI.lua_error(L);
	}

	// }======================================================

	export function luaL_checkoption(L: LuaState.lua_State, narg: number, def: CLib.CharPtr, lst: CLib.CharPtr[]): number {
		const name = (CLib.CharPtr.isNotEqual(def, null)) ? luaL_optstring(L, narg, def) : luaL_checkstring(L, narg);
		let i: number;
		for (i = 0; i < lst.length; i++) {
			if (CLib.strcmp(lst[i], name) === 0) {
				return i;
			}
		}
		return luaL_argerror(L, narg, LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr(`invalid option ${LuaConf.getLUA_QS()}`), name));
	}

	export function luaL_newmetatable(L: LuaState.lua_State, tname: CLib.CharPtr): number {
		LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, tname); // get registry.name
		if (!Lua.lua_isnil(L, -1)) { // name already in use?
			return 0; // leave previous value on top, but return 0
		}
		Lua.lua_pop(L, 1);
		Lua.lua_newtable(L); // create metatable
		LuaAPI.lua_pushvalue(L, -1);
		LuaAPI.lua_setfield(L, Lua.LUA_REGISTRYINDEX, tname); // registry.name = metatable
		return 1;
	}

	export function luaL_checkudata(L: LuaState.lua_State, ud: number, tname: CLib.CharPtr): any {
		const p = LuaAPI.lua_touserdata(L, ud);
		if (p !== null) {
			// value is a userdata?
			if (LuaAPI.lua_getmetatable(L, ud) !== 0) {
				// does it have a metatable?
				LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, tname); // get correct metatable
				if (LuaAPI.lua_rawequal(L, -1, -2) !== 0) {
					// does it have the correct mt?
					Lua.lua_pop(L, 2); // remove both metatables
					return p;
				}
			}
		}
		luaL_typerror(L, ud, tname); // else error
		return null; // to avoid warnings
	}

	export function luaL_checkstack(L: LuaState.lua_State, space: number, mes: CLib.CharPtr): void {
		if (LuaAPI.lua_checkstack(L, space) === 0) {
			luaL_error(L, CLib.CharPtr.toCharPtr("stack overflow (%s)"), mes);
		}
	}

	export function luaL_checktype(L: LuaState.lua_State, narg: number, t: number): void {
		if (LuaAPI.lua_type(L, narg) !== t) {
			tag_error(L, narg, t);
		}
	}

	export function luaL_checkany(L: LuaState.lua_State, narg: number): void {
		if (LuaAPI.lua_type(L, narg) === Lua.LUA_TNONE) {
			luaL_argerror(L, narg, CLib.CharPtr.toCharPtr("value expected"));
		}
	}

	// Java had a one-argument overload plus the len[] overload; TS allows one
	// implementation, so len is optional.
	export function luaL_checklstring(L: LuaState.lua_State, narg: number, len?: number[]): CLib.CharPtr { //uint - out
		if (len === undefined) {
			len = Conv.newInts(1); //uint
		}
		const s = LuaAPI.lua_tolstring(L, narg, len); //out
		if (CLib.CharPtr.isEqual(s, null)) {
			tag_error(L, narg, Lua.LUA_TSTRING);
		}
		return s;
	}

	// Java had a three-argument overload plus the len[] overload; len is optional.
	export function luaL_optlstring(L: LuaState.lua_State, narg: number, def: CLib.CharPtr, len?: number[]): CLib.CharPtr { //uint - out
		if (len === undefined) {
			len = Conv.newInts(1); //uint
		}
		if (Lua.lua_isnoneornil(L, narg)) {
			len[0] = ((CLib.CharPtr.isNotEqual(def, null)) ? CLib.strlen(def) : 0); //(uint)
			return def;
		}
		else {
			return luaL_checklstring(L, narg, len); //out
		}
	}

	export function luaL_checknumber(L: LuaState.lua_State, narg: number): number { //lua_Number - Double
		const d = LuaAPI.lua_tonumber(L, narg); //lua_Number - Double
		if ((d === 0) && (LuaAPI.lua_isnumber(L, narg) === 0)) { // avoid extra test when d is not 0
			tag_error(L, narg, Lua.LUA_TNUMBER);
		}
		return d;
	}

	export class luaL_checknumber_delegate implements luaL_opt_delegate {
		exec(L: LuaState.lua_State, narg: number): number { //lua_Number - Double
			return luaL_checknumber(L, narg);
		}
	}

	export function luaL_optnumber(L: LuaState.lua_State, narg: number, def: number): number { //lua_Number - lua_Number - Double
		return luaL_opt(L, new luaL_checknumber_delegate(), narg, def);
	}

	export function luaL_checkinteger(L: LuaState.lua_State, narg: number): number { //lua_Integer - Int32
		const d = LuaAPI.lua_tointeger(L, narg); //lua_Integer - Int32
		if (d === 0 && LuaAPI.lua_isnumber(L, narg) === 0) { // avoid extra test when d is not 0
			tag_error(L, narg, Lua.LUA_TNUMBER);
		}
		return d;
	}

	export class luaL_checkinteger_delegate implements luaL_opt_delegate_integer {
		exec(L: LuaState.lua_State, narg: number): number { //lua_Integer - Int32
			return luaL_checkinteger(L, narg);
		}
	}

	export function luaL_optinteger(L: LuaState.lua_State, narg: number, def: number): number { //lua_Integer - Int32 - lua_Integer - Int32
		return luaL_opt_integer(L, new luaL_checkinteger_delegate(), narg, def);
	}

	export function luaL_getmetafield(L: LuaState.lua_State, obj: number, event_: CLib.CharPtr): number {
		if (LuaAPI.lua_getmetatable(L, obj) === 0) { // no metatable?
			return 0;
		}
		LuaAPI.lua_pushstring(L, event_);
		LuaAPI.lua_rawget(L, -2);
		if (Lua.lua_isnil(L, -1)) {
			Lua.lua_pop(L, 2); // remove metatable and metafield
			return 0;
		}
		else {
			LuaAPI.lua_remove(L, -2); // remove only metatable
			return 1;
		}
	}

	export function luaL_callmeta(L: LuaState.lua_State, obj: number, event_: CLib.CharPtr): number {
		obj = abs_index(L, obj);
		if (luaL_getmetafield(L, obj, event_) === 0) { // no metafield?
			return 0;
		}
		LuaAPI.lua_pushvalue(L, obj);
		LuaAPI.lua_call(L, 1, 1);
		return 1;
	}

	export function luaL_register(L: LuaState.lua_State, libname: CLib.CharPtr, l: luaL_Reg[]): void {
		luaI_openlib(L, libname, l, 0);
	}

	// we could just take the .Length member here, but let's try
	// to keep it as close to the C implementation as possible.
	function libsize(l: luaL_Reg[]): number {
		let size = 0;
		for (; CLib.CharPtr.isNotEqual(l[size].name, null); size++) {
			;
		}
		return size;
	}

	export function luaI_openlib(L: LuaState.lua_State, libname: CLib.CharPtr, l: luaL_Reg[], nup: number): void {
		if (CLib.CharPtr.isNotEqual(libname, null)) {
			const size = libsize(l);
			// check whether lib already exists
			luaL_findtable(L, Lua.LUA_REGISTRYINDEX, CLib.CharPtr.toCharPtr("_LOADED"), 1);
			LuaAPI.lua_getfield(L, -1, libname); // get _LOADED[libname]
			if (!Lua.lua_istable(L, -1)) {
				// not found?
				Lua.lua_pop(L, 1); // remove previous result
				// try global variable (and create one if it does not exist)
				if (CLib.CharPtr.isNotEqual(luaL_findtable(L, Lua.LUA_GLOBALSINDEX, libname, size), null)) {
					luaL_error(L, CLib.CharPtr.toCharPtr(`name conflict for module ${LuaConf.getLUA_QS()}`), libname);
				}
				LuaAPI.lua_pushvalue(L, -1);
				LuaAPI.lua_setfield(L, -3, libname); // _LOADED[libname] = new table
			}
			LuaAPI.lua_remove(L, -2); // remove _LOADED table
			LuaAPI.lua_insert(L, -(nup + 1)); // move library table to below upvalues
		}
		let reg_num = 0;
		for (; CLib.CharPtr.isNotEqual(l[reg_num].name, null); reg_num++) {
			let i: number;
			for (i = 0; i < nup; i++) { // copy upvalues to the top
				LuaAPI.lua_pushvalue(L, -nup);
			}
			LuaAPI.lua_pushcclosure(L, l[reg_num].func, nup);
			LuaAPI.lua_setfield(L, -(nup + 2), l[reg_num].name);
		}
		Lua.lua_pop(L, nup); // remove upvalues
	}

	export function luaL_gsub(L: LuaState.lua_State, s: CLib.CharPtr, p: CLib.CharPtr, r: CLib.CharPtr): CLib.CharPtr {
		let wild: CLib.CharPtr;
		const l = CLib.strlen(p); //(uint) - uint
		const b = new luaL_Buffer();
		luaL_buffinit(L, b);
		while (CLib.CharPtr.isNotEqual((wild = CLib.strstr(s, p)), null)) {
			luaL_addlstring(b, s, CLib.CharPtr.minus(wild, s)); // push prefix  - (uint)
			luaL_addstring(b, r); // push replacement in place of pattern
			s = CLib.CharPtr.plus(wild, l); // continue after `p'
		}
		luaL_addstring(b, s); // push last suffix
		luaL_pushresult(b);
		return Lua.lua_tostring(L, -1);
	}

	export function luaL_findtable(L: LuaState.lua_State, idx: number, fname: CLib.CharPtr, szhint: number): CLib.CharPtr {
		let e: CLib.CharPtr;
		LuaAPI.lua_pushvalue(L, idx);
		do {
			e = CLib.strchr(fname, 46); // '.'
			if (CLib.CharPtr.isEqual(e, null)) {
				e = CLib.CharPtr.plus(fname, CLib.strlen(fname));
			}
			LuaAPI.lua_pushlstring(L, fname, CLib.CharPtr.minus(e, fname)); //(uint)
			LuaAPI.lua_rawget(L, -2);
			if (Lua.lua_isnil(L, -1)) {
				// no such field?
				Lua.lua_pop(L, 1); // remove this nil
				LuaAPI.lua_createtable(L, 0, (CLib.CharPtr.isEqualChar(e, 46) ? 1 : szhint)); // new table for field
				LuaAPI.lua_pushlstring(L, fname, CLib.CharPtr.minus(e, fname)); //(uint)
				LuaAPI.lua_pushvalue(L, -2);
				LuaAPI.lua_settable(L, -4); // set new table into field
			}
			else if (!Lua.lua_istable(L, -1)) {
				// field has a non-table value?
				Lua.lua_pop(L, 2); // remove table and value
				return fname; // return problematic part of the name
			}
			LuaAPI.lua_remove(L, -2); // remove previous table
			fname = CLib.CharPtr.plus(e, 1);
		} while (CLib.CharPtr.isEqualChar(e, 46));
		return null;
	}

	function bufflen(B: luaL_Buffer): number {
		return B.p;
	}

	function bufffree(B: luaL_Buffer): number {
		return LuaConf.LUAL_BUFFERSIZE - bufflen(B);
	}

	export const LIMIT = Conv.toInt(Lua.LUA_MINSTACK / 2);

	function emptybuffer(B: luaL_Buffer): number {
		const l = bufflen(B); //(uint) - uint
		if (l === 0) {
			return 0; // put nothing on stack
		}
		else {
			LuaAPI.lua_pushlstring(B.L, B.buffer, l);
			B.p = 0;
			B.lvl++;
			return 1;
		}
	}

	function adjuststack(B: luaL_Buffer): void {
		if (B.lvl > 1) {
			const L = B.L;
			let toget = 1; // number of levels to concat
			let toplen = Lua.lua_strlen(L, -1); //uint
			do {
				const l = Lua.lua_strlen(L, -(toget + 1)); //uint
				if (B.lvl - toget + 1 >= LIMIT || toplen > l) {
					toplen += l;
					toget++;
				}
				else {
					break;
				}
			} while (toget < B.lvl);
			LuaAPI.lua_concat(L, toget);
			B.lvl = B.lvl - toget + 1;
		}
	}

	export function luaL_prepbuffer(B: luaL_Buffer): CLib.CharPtr {
		if (emptybuffer(B) !== 0) {
			adjuststack(B);
		}
		return new CLib.CharPtr(B.buffer, B.p);
	}

	export function luaL_addlstring(B: luaL_Buffer, s: CLib.CharPtr, l: number): void { //uint
		while (l-- !== 0) {
			const c = s.get(0);
			s = s.next();
			luaL_addchar(B, c);
		}
	}

	export function luaL_addstring(B: luaL_Buffer, s: CLib.CharPtr): void {
		luaL_addlstring(B, s, CLib.strlen(s)); //(uint)
	}

	export function luaL_pushresult(B: luaL_Buffer): void {
		emptybuffer(B);
		LuaAPI.lua_concat(B.L, B.lvl);
		B.lvl = 1;
	}

	export function luaL_addvalue(B: luaL_Buffer): void {
		const L = B.L;
		const vl = Conv.newInts(1); //uint
		const s = LuaAPI.lua_tolstring(L, -1, vl); //out
		if (vl[0] <= bufffree(B)) {
			// fit into buffer?
			const dst = new CLib.CharPtr(B.buffer.chars, B.buffer.index + B.p);
			const src = new CLib.CharPtr(s.chars, s.index);
			for (let i = 0; i < vl[0]; i++) { //uint
				dst.set(i, src.get(i));
			}
			B.p += vl[0]; //(int)
			Lua.lua_pop(L, 1); // remove from stack
		}
		else {
			if (emptybuffer(B) !== 0) {
				LuaAPI.lua_insert(L, -2); // put buffer before new value
			}
			B.lvl++; // add new value into B stack
			adjuststack(B);
		}
	}

	export function luaL_buffinit(L: LuaState.lua_State, B: luaL_Buffer): void {
		B.L = L;
		B.p = 0; //B.buffer
		B.lvl = 0;
	}

	// }======================================================

	export function luaL_ref(L: LuaState.lua_State, t: number): number {
		let ref_: number;
		t = abs_index(L, t);
		if (Lua.lua_isnil(L, -1)) {
			Lua.lua_pop(L, 1); // remove from stack
			return LUA_REFNIL; // `nil' has a unique fixed reference
		}
		LuaAPI.lua_rawgeti(L, t, FREELIST_REF); // get first free element
		ref_ = LuaAPI.lua_tointeger(L, -1); // ref = t[FREELIST_REF]  - (int)
		Lua.lua_pop(L, 1); // remove it from stack
		if (ref_ !== 0) {
			// any free element?
			LuaAPI.lua_rawgeti(L, t, ref_); // remove it from list
			LuaAPI.lua_rawseti(L, t, FREELIST_REF); // (t[FREELIST_REF] = t[ref])
		}
		else {
			// no free elements
			ref_ = LuaAPI.lua_objlen(L, t); //(int)
			ref_++; // create new reference
		}
		LuaAPI.lua_rawseti(L, t, ref_);
		return ref_;
	}

	export function luaL_unref(L: LuaState.lua_State, t: number, ref_: number): void {
		if (ref_ >= 0) {
			t = abs_index(L, t);
			LuaAPI.lua_rawgeti(L, t, FREELIST_REF);
			LuaAPI.lua_rawseti(L, t, ref_); // t[ref] = t[FREELIST_REF]
			LuaAPI.lua_pushinteger(L, ref_);
			LuaAPI.lua_rawseti(L, t, FREELIST_REF); // t[FREELIST_REF] = ref
		}
	}

	// ** {======================================================
	// ** Load functions
	// ** =======================================================

	export class LoadF {
		extraline: number = 0;
		f: StreamProxy = null;
		buff: CLib.CharPtr = CLib.CharPtr.toCharPtr(Conv.newChars(LuaConf.LUAL_BUFFERSIZE));
	}

	export function getF(L: LuaState.lua_State, ud: any, size: number[]): CLib.CharPtr { //uint - out
		size[0] = 0;
		const lf = ud as LoadF;
		//(void)L;
		if (lf.extraline !== 0) {
			lf.extraline = 0;
			size[0] = 1;
			return CLib.CharPtr.toCharPtr("\n");
		}
		if (CLib.feof(lf.f) !== 0) {
			return null;
		}
		size[0] = CLib.fread(lf.buff, 1, lf.buff.chars.length, lf.f); //(uint)
		return (size[0] > 0) ? new CLib.CharPtr(lf.buff) : null;
	}

	function errfile(L: LuaState.lua_State, what: CLib.CharPtr, fnameindex: number): number {
		const serr = CLib.strerror(CLib.errno());
		const filename = CLib.CharPtr.plus(Lua.lua_tostring(L, fnameindex), 1);
		LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("cannot %s %s: %s"), what, filename, serr);
		LuaAPI.lua_remove(L, fnameindex);
		return LUA_ERRFILE;
	}

	export function luaL_loadfile(L: LuaState.lua_State, filename: CLib.CharPtr): number {
		const lf = new LoadF();
		let status: number, readstatus: number;
		let c: number;
		const fnameindex = LuaAPI.lua_gettop(L) + 1; // index of filename on the stack
		lf.extraline = 0;
		if (CLib.CharPtr.isEqual(filename, null)) {
			Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("=stdin"));
			lf.f = CLib.stdin;
		}
		else {
			LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("@%s"), filename);
			lf.f = CLib.fopen(filename, CLib.CharPtr.toCharPtr("r"));
			if (lf.f === null) {
				return errfile(L, CLib.CharPtr.toCharPtr("open"), fnameindex);
			}
		}
		c = CLib.getc(lf.f);
		if (c === 35) { // '#' Unix exec. file?
			lf.extraline = 1;
			while ((c = CLib.getc(lf.f)) !== CLib.EOF && c !== 10) { // '\n'
				; // skip first line
			}
			if (c === 10) { // '\n'
				c = CLib.getc(lf.f);
			}
		}
		if (c === Conv.charAt(Lua.LUA_SIGNATURE, 0) && (CLib.CharPtr.isNotEqual(filename, null))) {
			// binary file?
			lf.f = CLib.freopen(filename, CLib.CharPtr.toCharPtr("rb"), lf.f); // reopen in binary mode
			if (lf.f === null) {
				return errfile(L, CLib.CharPtr.toCharPtr("reopen"), fnameindex);
			}
			// skip eventual `#!...'
			while ((c = CLib.getc(lf.f)) !== CLib.EOF && c !== Conv.charAt(Lua.LUA_SIGNATURE, 0)) {
				;
			}
			lf.extraline = 0;
		}
		CLib.ungetc(c, lf.f);
		status = LuaAPI.lua_load(L, new getF_delegate(), lf, Lua.lua_tostring(L, -1));
		readstatus = CLib.ferror(lf.f);
		if (CLib.CharPtr.isNotEqual(filename, null)) {
			CLib.fclose(lf.f); // close file (even in case of errors)
		}
		if (readstatus !== 0) {
			LuaAPI.lua_settop(L, fnameindex); // ignore results from `lua_load'
			return errfile(L, CLib.CharPtr.toCharPtr("read"), fnameindex);
		}
		LuaAPI.lua_remove(L, fnameindex);
		return status;
	}

	export class LoadS {
		s: CLib.CharPtr = null;
		size: number = 0;
	}

	function getS(L: LuaState.lua_State, ud: any, size: number[]): CLib.CharPtr { //uint - out
		const ls = ud as LoadS;
		//(void)L;
		//if (ls.size == 0) return null;
		size[0] = ls.size;
		ls.size = 0;
		return ls.s;
	}

	export function luaL_loadbuffer(L: LuaState.lua_State, buff: CLib.CharPtr, size: number, name: CLib.CharPtr): number { //uint
		const ls = new LoadS();
		ls.s = new CLib.CharPtr(buff);
		ls.size = size;
		return LuaAPI.lua_load(L, new getS_delegate(), ls, name);
	}

	export function luaL_loadstring(L: LuaState.lua_State, s: CLib.CharPtr): number {
		return luaL_loadbuffer(L, s, CLib.strlen(s), s); //(uint)
	}

	// }======================================================

	function l_alloc(t: ClassType): any {
		return t.Alloc();
	}

	export class l_alloc_delegate implements Lua.lua_Alloc {
		exec(t: ClassType): any {
			return l_alloc(t);
		}
	}

	function panic(L: LuaState.lua_State): number {
		//(void)L;  /* to avoid warnings */
		CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("PANIC: unprotected error in call to Lua API (%s)\n"), Lua.lua_tostring(L, -1));
		return 0;
	}

	export function luaL_newstate(): LuaState.lua_State {
		const L = LuaState.lua_newstate(new l_alloc_delegate(), null);
		if (L !== null) {
			LuaAPI.lua_atpanic(L, new LuaAuxLib_delegate("panic"));
		}
		return L;
	}

	export class LuaAuxLib_delegate implements Lua.lua_CFunction {
		private name: string;

		constructor(name: string) {
			this.name = name;
		}

		exec(L: LuaState.lua_State): number {
			if (("panic") === this.name) {
				return panic(L);
			}
			else {
				return 0;
			}
		}
	}

	export class getF_delegate implements Lua.lua_Reader {
		exec(L: LuaState.lua_State, ud: any, sz: number[]): CLib.CharPtr { //uint - out
			return getF(L, ud, sz); //out
		}
	}

	export class getS_delegate implements Lua.lua_Reader {
		exec(L: LuaState.lua_State, ud: any, sz: number[]): CLib.CharPtr { //uint - out
			return getS(L, ud, sz); //out
		}
	}
}
