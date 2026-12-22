// Java LuaAPI.java
//
// ** $Id: lapi.c,v 2.55.1.5 2008/07/04 18:41:18 roberto Exp $
// ** Lua API
// ** See Copyright Notice in lua.h
//

namespace LuaAPI {
	export const lua_ident = "$Lua: " + Lua.LUA_RELEASE + " " + Lua.LUA_COPYRIGHT + " $\n" + "$Authors: " + Lua.LUA_AUTHORS + " $\n" + "$URL: www.lua.org $\n";

	export function api_checknelems(L: LuaState.lua_State, n: number): void {
		LuaLimits.api_check(L, n <= LuaObject.TValue.minus(L.top, L.base_));
	}

	export function api_checkvalidindex(L: LuaState.lua_State, i: LuaObject.TValue): void { //StkId
		LuaLimits.api_check(L, i !== LuaObject.luaO_nilobject);
	}

	export function api_incr_top(L: LuaState.lua_State): void {
		LuaLimits.api_check(L, LuaObject.TValue.lessThan(L.top, L.ci.top));
		const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		top[0] = L.top;
		//StkId
		LuaObject.TValue.inc(top); //ref
		L.top = top[0];
	}

	function index2adr(L: LuaState.lua_State, idx: number): LuaObject.TValue {
		if (idx > 0) {
			const o = LuaObject.TValue.plus(L.base_, (idx - 1));
			LuaLimits.api_check(L, idx <= LuaObject.TValue.minus(L.ci.top, L.base_));
			if (LuaObject.TValue.greaterEqual(o, L.top)) {
				return LuaObject.luaO_nilobject;
			}
			else {
				return o;
			}
		}
		else if (idx > Lua.LUA_REGISTRYINDEX) {
			LuaLimits.api_check(L, idx !== 0 && -idx <= LuaObject.TValue.minus(L.top, L.base_));
			return LuaObject.TValue.plus(L.top, idx);
		}
		else {
			switch (idx) {
				// pseudo-indices
				case Lua.LUA_REGISTRYINDEX: {
					return LuaState.registry(L);
				}
				case Lua.LUA_ENVIRONINDEX: {
					const func = LuaState.curr_func(L);
					LuaObject.sethvalue(L, L.env, func.c.getEnv());
					return L.env;
				}
				case Lua.LUA_GLOBALSINDEX: {
					return LuaState.gt(L);
				}
				default: {
					const func = LuaState.curr_func(L);
					idx = Lua.LUA_GLOBALSINDEX - idx;
					return (idx <= func.c.getNupvalues()) ? func.c.upvalue[idx - 1] : LuaObject.luaO_nilobject;
				}
			}
		}
	}

	function getcurrenv(L: LuaState.lua_State): LuaObject.Table {
		if (L.ci === L.base_ci[0]) { // no enclosing function?
			return LuaObject.hvalue(LuaState.gt(L)); // use global table as environment
		}
		else {
			const func = LuaState.curr_func(L);
			return func.c.getEnv();
		}
	}

	export function luaA_pushobject(L: LuaState.lua_State, o: LuaObject.TValue): void {
		LuaObject.setobj2s(L, L.top, o);
		api_incr_top(L);
	}

	export function lua_checkstack(L: LuaState.lua_State, size: number): number {
		let res = 1;
		LuaLimits.lua_lock(L);
		if (size > LuaConf.LUAI_MAXCSTACK || (LuaObject.TValue.minus(L.top, L.base_) + size) > LuaConf.LUAI_MAXCSTACK) {
			res = 0; // stack overflow
		}
		else if (size > 0) {
			LuaDo.luaD_checkstack(L, size);
			if (LuaObject.TValue.lessThan(L.ci.top, LuaObject.TValue.plus(L.top, size))) {
				L.ci.top = LuaObject.TValue.plus(L.top, size);
			}
		}
		LuaLimits.lua_unlock(L);
		return res;
	}

	export function lua_xmove(from: LuaState.lua_State, to: LuaState.lua_State, n: number): void {
		let i: number;
		if (from === to) {
			return;
		}
		LuaLimits.lua_lock(to);
		api_checknelems(from, n);
		LuaLimits.api_check(from, LuaState.G(from) === LuaState.G(to));
		LuaLimits.api_check(from, LuaObject.TValue.minus(to.ci.top, to.top) >= n);
		from.top = LuaObject.TValue.minus(from.top, n);
		for (i = 0; i < n; i++) {
			const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
			top[0] = to.top;
			const ret = LuaObject.TValue.inc(top); //ref - StkId
			to.top = top[0];
			LuaObject.setobj2s(to, ret, LuaObject.TValue.plus(from.top, i));
		}
		LuaLimits.lua_unlock(to);
	}

	export function lua_setlevel(from: LuaState.lua_State, to: LuaState.lua_State): void {
		to.nCcalls = from.nCcalls;
	}

	export function lua_atpanic(L: LuaState.lua_State, panicf: Lua.lua_CFunction): Lua.lua_CFunction {
		let old: Lua.lua_CFunction;
		LuaLimits.lua_lock(L);
		old = LuaState.G(L).panic;
		LuaState.G(L).panic = panicf;
		LuaLimits.lua_unlock(L);
		return old;
	}

	export function lua_newthread(L: LuaState.lua_State): LuaState.lua_State {
		let L1: LuaState.lua_State;
		LuaLimits.lua_lock(L);
		LuaGC.luaC_checkGC(L);
		L1 = LuaState.luaE_newthread(L);
		LuaObject.setthvalue(L, L.top, L1);
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
		LuaConf.luai_userstatethread(L, L1);
		return L1;
	}

	//
	// ** basic stack manipulation
	//
	export function lua_gettop(L: LuaState.lua_State): number {
		return LuaLimits.cast_int(LuaObject.TValue.minus(L.top, L.base_));
	}

	export function lua_settop(L: LuaState.lua_State, idx: number): void {
		LuaLimits.lua_lock(L);
		if (idx >= 0) {
			LuaLimits.api_check(L, idx <= LuaObject.TValue.minus(L.stack_last, L.base_));
			while (LuaObject.TValue.lessThan(L.top, LuaObject.TValue.plus(L.base_, idx))) {
				const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
				top[0] = L.top;
				LuaObject.setnilvalue(LuaObject.TValue.inc(top)); //ref - StkId
				L.top = top[0];
			}
			L.top = LuaObject.TValue.plus(L.base_, idx);
		}
		else {
			LuaLimits.api_check(L, -(idx + 1) <= LuaObject.TValue.minus(L.top, L.base_));
			L.top = LuaObject.TValue.plus(L.top, idx + 1); // `subtract' index (index is negative)
		}
		LuaLimits.lua_unlock(L);
	}

	export function lua_remove(L: LuaState.lua_State, idx: number): void {
		let p: LuaObject.TValue; //StkId
		LuaLimits.lua_lock(L);
		p = index2adr(L, idx);
		api_checkvalidindex(L, p);
		while (LuaObject.TValue.lessThan((p = p.get(1)), L.top)) {
			LuaObject.setobjs2s(L, LuaObject.TValue.minus(p, 1), p);
		}
		const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		top[0] = L.top;
		//StkId
		LuaObject.TValue.dec(top); //ref
		L.top = top[0];
		LuaLimits.lua_unlock(L);
	}

	export function lua_insert(L: LuaState.lua_State, idx: number): void {
		let p: LuaObject.TValue; //StkId
		const q: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any); //StkId
		q[0] = new LuaObject.TValue();
		LuaLimits.lua_lock(L);
		p = index2adr(L, idx);
		api_checkvalidindex(L, p);
		for (q[0] = L.top; LuaObject.TValue.greaterThan(q[0], p); LuaObject.TValue.dec(q)) { //ref - StkId
			LuaObject.setobjs2s(L, q[0], LuaObject.TValue.minus(q[0], 1));
		}
		LuaObject.setobjs2s(L, p, L.top);
		LuaLimits.lua_unlock(L);
	}

	export function lua_replace(L: LuaState.lua_State, idx: number): void {
		let o: LuaObject.TValue; //StkId
		LuaLimits.lua_lock(L);
		// explicit test for incompatible code
		if (idx === Lua.LUA_ENVIRONINDEX && L.ci === L.base_ci[0]) {
			LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("no calling environment"));
		}
		api_checknelems(L, 1);
		o = index2adr(L, idx);
		api_checkvalidindex(L, o);
		if (idx === Lua.LUA_ENVIRONINDEX) {
			const func = LuaState.curr_func(L);
			LuaLimits.api_check(L, LuaObject.ttistable(LuaObject.TValue.minus(L.top, 1)));
			func.c.setEnv(LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1)));
			LuaGC.luaC_barrier(L, func, LuaObject.TValue.minus(L.top, 1));
		}
		else {
			LuaObject.setobj(L, o, LuaObject.TValue.minus(L.top, 1));
			if (idx < Lua.LUA_GLOBALSINDEX) { // function upvalue?
				LuaGC.luaC_barrier(L, LuaState.curr_func(L), LuaObject.TValue.minus(L.top, 1));
			}
		}
		const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		top[0] = L.top;
		//StkId
		LuaObject.TValue.dec(top); //ref
		L.top = top[0];
		LuaLimits.lua_unlock(L);
	}

	export function lua_pushvalue(L: LuaState.lua_State, idx: number): void {
		LuaLimits.lua_lock(L);
		LuaObject.setobj2s(L, L.top, index2adr(L, idx));
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	//
	// ** access functions (stack . C)
	//
	export function lua_type(L: LuaState.lua_State, idx: number): number {
		const o = index2adr(L, idx); //StkId
		return (o === LuaObject.luaO_nilobject) ? Lua.LUA_TNONE : LuaObject.ttype(o);
	}

	export function lua_typename(L: LuaState.lua_State, t: number): CLib.CharPtr {
		//UNUSED(L);
		return (t === Lua.LUA_TNONE) ? CLib.CharPtr.toCharPtr("no value") : LuaTM.luaT_typenames[t];
	}

	export function lua_iscfunction(L: LuaState.lua_State, idx: number): boolean {
		const o = index2adr(L, idx); //StkId
		return LuaObject.iscfunction(o);
	}

	export function lua_isnumber(L: LuaState.lua_State, idx: number): number {
		const n = new LuaObject.TValue();
		let o = index2adr(L, idx);
		const o_ref: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		o_ref[0] = o;
		const ret = LuaVM.tonumber(o_ref, n); //ref
		o = o_ref[0];
		return ret;
	}

	export function lua_isstring(L: LuaState.lua_State, idx: number): number {
		const t = lua_type(L, idx);
		return (t === Lua.LUA_TSTRING || t === Lua.LUA_TNUMBER) ? 1 : 0;
	}

	export function lua_isuserdata(L: LuaState.lua_State, idx: number): number {
		const o = index2adr(L, idx);
		return (LuaObject.ttisuserdata(o) || LuaObject.ttislightuserdata(o)) ? 1 : 0;
	}

	export function lua_rawequal(L: LuaState.lua_State, index1: number, index2: number): number {
		const o1 = index2adr(L, index1); //StkId
		const o2 = index2adr(L, index2); //StkId
		return (o1 === LuaObject.luaO_nilobject || o2 === LuaObject.luaO_nilobject) ? 0 : LuaObject.luaO_rawequalObj(o1, o2);
	}

	export function lua_equal(L: LuaState.lua_State, index1: number, index2: number): number {
		let o1: LuaObject.TValue, o2: LuaObject.TValue; //StkId
		let i: number;
		LuaLimits.lua_lock(L); // may call tag method
		o1 = index2adr(L, index1);
		o2 = index2adr(L, index2);
		i = (o1 === LuaObject.luaO_nilobject || o2 === LuaObject.luaO_nilobject) ? 0 : LuaVM.equalobj(L, o1, o2);
		LuaLimits.lua_unlock(L);
		return i;
	}

	export function lua_lessthan(L: LuaState.lua_State, index1: number, index2: number): number {
		let o1: LuaObject.TValue, o2: LuaObject.TValue; //StkId
		let i: number;
		LuaLimits.lua_lock(L); // may call tag method
		o1 = index2adr(L, index1);
		o2 = index2adr(L, index2);
		i = (o1 === LuaObject.luaO_nilobject || o2 === LuaObject.luaO_nilobject) ? 0 : LuaVM.luaV_lessthan(L, o1, o2);
		LuaLimits.lua_unlock(L);
		return i;
	}

	export function lua_tonumber(L: LuaState.lua_State, idx: number): number { //lua_Number
		const n = new LuaObject.TValue();
		let o = index2adr(L, idx);
		const o_ref: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		o_ref[0] = o;
		const ret = LuaVM.tonumber(o_ref, n); //ref
		o = o_ref[0];
		if (ret !== 0) {
			return LuaObject.nvalue(o);
		}
		else {
			return 0;
		}
	}

	export function lua_tointeger(L: LuaState.lua_State, idx: number): number { //lua_Integer - Int32
		const n = new LuaObject.TValue();
		let o = index2adr(L, idx);
		const o_ref: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		o_ref[0] = o;
		const ret = LuaVM.tonumber(o_ref, n); //ref
		o = o_ref[0];
		if (ret !== 0) {
			const res = Conv.newInts(1); //lua_Integer - Int32
			const num = LuaObject.nvalue(o); //lua_Number - Double
			LuaConf.lua_number2integer(res, num); //out
			return res[0];
		}
		else {
			return 0;
		}
	}

	export function lua_toboolean(L: LuaState.lua_State, idx: number): number {
		const o = index2adr(L, idx);
		return (LuaObject.l_isfalse(o) === 0) ? 1 : 0;
	}

	export function lua_tolstring(L: LuaState.lua_State, idx: number, len: number[]): CLib.CharPtr { //uint - out
		let o = index2adr(L, idx); //StkId
		if (!LuaObject.ttisstring(o)) {
			LuaLimits.lua_lock(L); // `luaV_tostring' may create a new string
			if (LuaVM.luaV_tostring(L, o) === 0) { // conversion failed?
				len[0] = 0;
				LuaLimits.lua_unlock(L);
				return null;
			}
			LuaGC.luaC_checkGC(L);
			o = index2adr(L, idx); // previous call may reallocate the stack
			LuaLimits.lua_unlock(L);
		}
		len[0] = LuaObject.tsvalue(o).len;
		return LuaObject.svalue(o);
	}

	export function lua_objlen(L: LuaState.lua_State, idx: number): number { //uint
		const o = index2adr(L, idx); //StkId
		switch (LuaObject.ttype(o)) {
			case Lua.LUA_TSTRING:
				return LuaObject.tsvalue(o).len;

			case Lua.LUA_TUSERDATA:
				return LuaObject.uvalue(o).len;

			case Lua.LUA_TTABLE:
				return LuaTable.luaH_getn(LuaObject.hvalue(o)); //(uint)

			case Lua.LUA_TNUMBER: {
				let l: number; //uint
				LuaLimits.lua_lock(L); // `luaV_tostring' may create a new string
				l = (LuaVM.luaV_tostring(L, o) !== 0 ? LuaObject.tsvalue(o).len : 0);
				LuaLimits.lua_unlock(L);
				return l;
			}

			default:
				return 0;
		}
	}

	export function lua_tocfunction(L: LuaState.lua_State, idx: number): Lua.lua_CFunction {
		const o = index2adr(L, idx); //StkId
		return (!LuaObject.iscfunction(o)) ? null : LuaObject.clvalue(o).c.f;
	}

	export function lua_touserdata(L: LuaState.lua_State, idx: number): any {
		const o = index2adr(L, idx); //StkId
		switch (LuaObject.ttype(o)) {
			case Lua.LUA_TUSERDATA: {
				return LuaObject.rawuvalue(o).user_data;
			}
			case Lua.LUA_TLIGHTUSERDATA: {
				return LuaObject.pvalue(o);
			}
			default: {
				return null;
			}
		}
	}

	export function lua_tothread(L: LuaState.lua_State, idx: number): LuaState.lua_State {
		const o = index2adr(L, idx); //StkId
		return (!LuaObject.ttisthread(o)) ? null : LuaObject.thvalue(o);
	}

	export function lua_topointer(L: LuaState.lua_State, idx: number): any {
		const o = index2adr(L, idx); //StkId
		switch (LuaObject.ttype(o)) {
			case Lua.LUA_TTABLE: {
				return LuaObject.hvalue(o);
			}
			case Lua.LUA_TFUNCTION: {
				return LuaObject.clvalue(o);
			}
			case Lua.LUA_TTHREAD: {
				return LuaObject.thvalue(o);
			}
			case Lua.LUA_TUSERDATA:
			case Lua.LUA_TLIGHTUSERDATA: {
				return lua_touserdata(L, idx);
			}
			default: {
				return null;
			}
		}
	}

	//
	// ** push functions (C . stack)
	//
	export function lua_pushnil(L: LuaState.lua_State): void {
		LuaLimits.lua_lock(L);
		LuaObject.setnilvalue(L.top);
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	export function lua_pushnumber(L: LuaState.lua_State, n: number): void { //lua_Number - Double
		LuaLimits.lua_lock(L);
		LuaObject.setnvalue(L.top, n);
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	export function lua_pushinteger(L: LuaState.lua_State, n: number): void { //lua_Integer - Int32
		LuaLimits.lua_lock(L);
		LuaObject.setnvalue(L.top, LuaLimits.cast_num(n));
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	export function lua_pushlstring(L: LuaState.lua_State, s: CLib.CharPtr, len: number): void { //uint
		LuaLimits.lua_lock(L);
		LuaGC.luaC_checkGC(L);
		LuaObject.setsvalue2s(L, L.top, LuaString.luaS_newlstr(L, s, len));
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	export function lua_pushstring(L: LuaState.lua_State, s: CLib.CharPtr): void {
		if (CLib.CharPtr.isEqual(s, null)) {
			lua_pushnil(L);
		}
		else {
			lua_pushlstring(L, s, CLib.strlen(s)); //(uint)
		}
	}

	export function lua_pushvfstring(L: LuaState.lua_State, fmt: CLib.CharPtr, argp: any[]): CLib.CharPtr {
		let ret: CLib.CharPtr;
		LuaLimits.lua_lock(L);
		LuaGC.luaC_checkGC(L);
		ret = LuaObject.luaO_pushvfstring(L, fmt, ...argp);
		LuaLimits.lua_unlock(L);
		return ret;
	}

	// Java had two overloads: lua_pushfstring(L, fmt) (which passed null)
	// and lua_pushfstring(L, fmt, Object... p).  Merged into one function.
	export function lua_pushfstring(L: LuaState.lua_State, fmt: CLib.CharPtr, ...p: any[]): CLib.CharPtr {
		let ret: CLib.CharPtr;
		LuaLimits.lua_lock(L);
		LuaGC.luaC_checkGC(L);
		ret = LuaObject.luaO_pushvfstring(L, fmt, ...p);
		LuaLimits.lua_unlock(L);
		return ret;
	}

	export function lua_pushcclosure(L: LuaState.lua_State, fn: Lua.lua_CFunction, n: number): void {
		let cl: LuaObject.Closure;
		LuaLimits.lua_lock(L);
		LuaGC.luaC_checkGC(L);
		api_checknelems(L, n);
		cl = LuaFunc.luaF_newCclosure(L, n, getcurrenv(L));
		cl.c.f = fn;
		L.top = LuaObject.TValue.minus(L.top, n);
		while (n-- !== 0) {
			LuaObject.setobj2n(L, cl.c.upvalue[n], LuaObject.TValue.plus(L.top, n));
		}
		LuaObject.setclvalue(L, L.top, cl);
		LuaLimits.lua_assert(LuaGC.iswhite(LuaState.obj2gco(cl)));
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	export function lua_pushboolean(L: LuaState.lua_State, b: number): void {
		LuaLimits.lua_lock(L);
		LuaObject.setbvalue(L.top, (b !== 0) ? 1 : 0); // ensure that true is 1
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	export function lua_pushlightuserdata(L: LuaState.lua_State, p: any): void {
		LuaLimits.lua_lock(L);
		LuaObject.setpvalue(L.top, p);
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	export function lua_pushthread(L: LuaState.lua_State): number {
		LuaLimits.lua_lock(L);
		LuaObject.setthvalue(L, L.top, L);
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
		return (LuaState.G(L).mainthread === L) ? 1 : 0;
	}

	//
	// ** get functions (Lua . stack)
	//
	export function lua_gettable(L: LuaState.lua_State, idx: number): void {
		let t: LuaObject.TValue; //StkId
		LuaLimits.lua_lock(L);
		t = index2adr(L, idx);
		api_checkvalidindex(L, t);
		LuaVM.luaV_gettable(L, t, LuaObject.TValue.minus(L.top, 1), LuaObject.TValue.minus(L.top, 1));
		LuaLimits.lua_unlock(L);
	}

	export function lua_getfield(L: LuaState.lua_State, idx: number, k: CLib.CharPtr): void {
		let t: LuaObject.TValue; //StkId
		const key = new LuaObject.TValue();
		LuaLimits.lua_lock(L);
		t = index2adr(L, idx);
		api_checkvalidindex(L, t);
		LuaObject.setsvalue(L, key, LuaString.luaS_new(L, k));
		LuaVM.luaV_gettable(L, t, key, L.top);
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	export function lua_rawget(L: LuaState.lua_State, idx: number): void {
		let t: LuaObject.TValue; //StkId
		LuaLimits.lua_lock(L);
		t = index2adr(L, idx);
		LuaLimits.api_check(L, LuaObject.ttistable(t));
		LuaObject.setobj2s(L, LuaObject.TValue.minus(L.top, 1), LuaTable.luaH_get(LuaObject.hvalue(t), LuaObject.TValue.minus(L.top, 1)));
		LuaLimits.lua_unlock(L);
	}

	export function lua_rawgeti(L: LuaState.lua_State, idx: number, n: number): void {
		let o: LuaObject.TValue; //StkId
		LuaLimits.lua_lock(L);
		o = index2adr(L, idx);
		LuaLimits.api_check(L, LuaObject.ttistable(o));
		LuaObject.setobj2s(L, L.top, LuaTable.luaH_getnum(LuaObject.hvalue(o), n));
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	export function lua_createtable(L: LuaState.lua_State, narray: number, nrec: number): void {
		LuaLimits.lua_lock(L);
		LuaGC.luaC_checkGC(L);
		LuaObject.sethvalue(L, L.top, LuaTable.luaH_new(L, narray, nrec));
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	export function lua_getmetatable(L: LuaState.lua_State, objindex: number): number {
		let obj: LuaObject.TValue;
		let mt: LuaObject.Table = null;
		let res: number;
		LuaLimits.lua_lock(L);
		obj = index2adr(L, objindex);
		switch (LuaObject.ttype(obj)) {
			case Lua.LUA_TTABLE: {
				mt = LuaObject.hvalue(obj).metatable;
				break;
			}
			case Lua.LUA_TUSERDATA: {
				mt = LuaObject.uvalue(obj).metatable;
				break;
			}
			default: {
				mt = LuaState.G(L).mt[LuaObject.ttype(obj)];
				break;
			}
		}
		if (mt === null) {
			res = 0;
		}
		else {
			LuaObject.sethvalue(L, L.top, mt);
			api_incr_top(L);
			res = 1;
		}
		LuaLimits.lua_unlock(L);
		return res;
	}

	export function lua_getfenv(L: LuaState.lua_State, idx: number): void {
		let o: LuaObject.TValue; //StkId
		LuaLimits.lua_lock(L);
		o = index2adr(L, idx);
		api_checkvalidindex(L, o);
		switch (LuaObject.ttype(o)) {
			case Lua.LUA_TFUNCTION: {
				LuaObject.sethvalue(L, L.top, LuaObject.clvalue(o).c.getEnv());
				break;
			}
			case Lua.LUA_TUSERDATA: {
				LuaObject.sethvalue(L, L.top, LuaObject.uvalue(o).env);
				break;
			}
			case Lua.LUA_TTHREAD: {
				LuaObject.setobj2s(L, L.top, LuaState.gt(LuaObject.thvalue(o)));
				break;
			}
			default: {
				LuaObject.setnilvalue(L.top);
				break;
			}
		}
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
	}

	//
	// ** set functions (stack . Lua)
	//
	export function lua_settable(L: LuaState.lua_State, idx: number): void {
		let t: LuaObject.TValue; //StkId
		LuaLimits.lua_lock(L);
		api_checknelems(L, 2);
		t = index2adr(L, idx);
		api_checkvalidindex(L, t);
		LuaVM.luaV_settable(L, t, LuaObject.TValue.minus(L.top, 2), LuaObject.TValue.minus(L.top, 1));
		L.top = LuaObject.TValue.minus(L.top, 2); // pop index and value
		LuaLimits.lua_unlock(L);
	}

	export function lua_setfield(L: LuaState.lua_State, idx: number, k: CLib.CharPtr): void {
		let t: LuaObject.TValue; //StkId
		const key = new LuaObject.TValue();
		LuaLimits.lua_lock(L);
		api_checknelems(L, 1);
		t = index2adr(L, idx);
		api_checkvalidindex(L, t);
		LuaObject.setsvalue(L, key, LuaString.luaS_new(L, k));
		LuaVM.luaV_settable(L, t, key, LuaObject.TValue.minus(L.top, 1));
		const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		top[0] = L.top;
		//StkId
		LuaObject.TValue.dec(top); // pop value  - ref
		L.top = top[0];
		LuaLimits.lua_unlock(L);
	}

	export function lua_rawset(L: LuaState.lua_State, idx: number): void {
		let t: LuaObject.TValue; //StkId
		LuaLimits.lua_lock(L);
		api_checknelems(L, 2);
		t = index2adr(L, idx);
		LuaLimits.api_check(L, LuaObject.ttistable(t));
		LuaObject.setobj2t(L, LuaTable.luaH_set(L, LuaObject.hvalue(t), LuaObject.TValue.minus(L.top, 2)), LuaObject.TValue.minus(L.top, 1));
		LuaGC.luaC_barriert(L, LuaObject.hvalue(t), LuaObject.TValue.minus(L.top, 1));
		L.top = LuaObject.TValue.minus(L.top, 2);
		LuaLimits.lua_unlock(L);
	}

	export function lua_rawseti(L: LuaState.lua_State, idx: number, n: number): void {
		let o: LuaObject.TValue; //StkId
		LuaLimits.lua_lock(L);
		api_checknelems(L, 1);
		o = index2adr(L, idx);
		LuaLimits.api_check(L, LuaObject.ttistable(o));
		LuaObject.setobj2t(L, LuaTable.luaH_setnum(L, LuaObject.hvalue(o), n), LuaObject.TValue.minus(L.top, 1));
		LuaGC.luaC_barriert(L, LuaObject.hvalue(o), LuaObject.TValue.minus(L.top, 1));
		const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		top[0] = L.top;
		//StkId
		LuaObject.TValue.dec(top); //ref
		L.top = top[0];
		LuaLimits.lua_unlock(L);
	}

	export function lua_setmetatable(L: LuaState.lua_State, objindex: number): number {
		let obj: LuaObject.TValue;
		let mt: LuaObject.Table;
		LuaLimits.lua_lock(L);
		api_checknelems(L, 1);
		obj = index2adr(L, objindex);
		api_checkvalidindex(L, obj);
		if (LuaObject.ttisnil(LuaObject.TValue.minus(L.top, 1))) {
			mt = null;
		}
		else {
			LuaLimits.api_check(L, LuaObject.ttistable(LuaObject.TValue.minus(L.top, 1)));
			mt = LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1));
		}
		switch (LuaObject.ttype(obj)) {
			case Lua.LUA_TTABLE: {
				LuaObject.hvalue(obj).metatable = mt;
				if (mt !== null) {
					LuaGC.luaC_objbarriert(L, LuaObject.hvalue(obj), mt);
				}
				break;
			}
			case Lua.LUA_TUSERDATA: {
				LuaObject.uvalue(obj).metatable = mt;
				if (mt !== null) {
					LuaGC.luaC_objbarrier(L, LuaObject.rawuvalue(obj), mt);
				}
				break;
			}
			default: {
				LuaState.G(L).mt[LuaObject.ttype(obj)] = mt;
				break;
			}
		}
		const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		top[0] = L.top;
		//StkId
		LuaObject.TValue.dec(top); //ref
		L.top = top[0];
		LuaLimits.lua_unlock(L);
		return 1;
	}

	export function lua_setfenv(L: LuaState.lua_State, idx: number): number {
		let o: LuaObject.TValue; //StkId
		let res = 1;
		LuaLimits.lua_lock(L);
		api_checknelems(L, 1);
		o = index2adr(L, idx);
		api_checkvalidindex(L, o);
		LuaLimits.api_check(L, LuaObject.ttistable(LuaObject.TValue.minus(L.top, 1)));
		switch (LuaObject.ttype(o)) {
			case Lua.LUA_TFUNCTION: {
				LuaObject.clvalue(o).c.setEnv(LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1)));
				break;
			}
			case Lua.LUA_TUSERDATA: {
				LuaObject.uvalue(o).env = LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1));
				break;
			}
			case Lua.LUA_TTHREAD: {
				LuaObject.sethvalue(L, LuaState.gt(LuaObject.thvalue(o)), LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1)));
				break;
			}
			default: {
				res = 0;
				break;
			}
		}
		if (res !== 0) {
			LuaGC.luaC_objbarrier(L, LuaObject.gcvalue(o), LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1)));
		}
		const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		top[0] = L.top;
		//StkId
		LuaObject.TValue.dec(top); //ref
		L.top = top[0];
		LuaLimits.lua_unlock(L);
		return res;
	}

	//
	// ** `load' and `call' functions (run Lua code)
	//
	export function adjustresults(L: LuaState.lua_State, nres: number): void {
		if (nres === Lua.LUA_MULTRET && LuaObject.TValue.greaterEqual(L.top, L.ci.top)) {
			L.ci.top = L.top;
		}
	}

	export function checkresults(L: LuaState.lua_State, na: number, nr: number): void {
		LuaLimits.api_check(L, (nr) === Lua.LUA_MULTRET || (LuaObject.TValue.minus(L.ci.top, L.top) >= (nr) - (na)));
	}

	export function lua_call(L: LuaState.lua_State, nargs: number, nresults: number): void {
		let func: LuaObject.TValue; //StkId
		LuaLimits.lua_lock(L);
		api_checknelems(L, nargs + 1);
		checkresults(L, nargs, nresults);
		func = LuaObject.TValue.minus(L.top, (nargs + 1));
		LuaDo.luaD_call(L, func, nresults);
		adjustresults(L, nresults);
		LuaLimits.lua_unlock(L);
	}

	/*
	 ** Execute a protected call.
	 */
	export class CallS {
		/* data to `f_call' */
		public func: LuaObject.TValue; /*StkId*/
		public nresults: number;
	}

	function f_call(L: LuaState.lua_State, ud: any): void {
		const c = (ud instanceof CallS) ? ud : null;
		LuaDo.luaD_call(L, c.func, c.nresults);
	}

	export class f_call_delegate implements LuaDo.Pfunc {
		public exec(L: LuaState.lua_State, ud: any): void {
			f_call(L, ud);
		}
	}

	export function lua_pcall(L: LuaState.lua_State, nargs: number, nresults: number, errfunc: number): number {
		const c = new CallS();
		let status: number;
		let func: number; //ptrdiff_t - Int32
		LuaLimits.lua_lock(L);
		api_checknelems(L, nargs + 1);
		checkresults(L, nargs, nresults);
		if (errfunc === 0) {
			func = 0;
		}
		else {
			const o = index2adr(L, errfunc); //StkId
			api_checkvalidindex(L, o);
			func = LuaDo.savestack(L, o);
		}
		c.func = LuaObject.TValue.minus(L.top, (nargs + 1)); // function to be called
		c.nresults = nresults;
		status = LuaDo.luaD_pcall(L, new f_call_delegate(), c, LuaDo.savestack(L, c.func), func);
		adjustresults(L, nresults);
		LuaLimits.lua_unlock(L);
		return status;
	}

	/*
	 ** Execute a protected C call.
	 */
	export class CCallS {
		/* data to `f_Ccall' */
		public func: Lua.lua_CFunction;
		public ud: any;
	}

	function f_Ccall(L: LuaState.lua_State, ud: any): void {
		const c = (ud instanceof CCallS) ? ud : null;
		let cl: LuaObject.Closure;
		cl = LuaFunc.luaF_newCclosure(L, 0, getcurrenv(L));
		cl.c.f = c.func;
		LuaObject.setclvalue(L, L.top, cl); // push function
		api_incr_top(L);
		LuaObject.setpvalue(L.top, c.ud); // push only argument
		api_incr_top(L);
		LuaDo.luaD_call(L, LuaObject.TValue.minus(L.top, 2), 0);
	}

	export class f_Ccall_delegate implements LuaDo.Pfunc {
		public exec(L: LuaState.lua_State, ud: any): void {
			f_Ccall(L, ud);
		}
	}

	export function lua_cpcall(L: LuaState.lua_State, func: Lua.lua_CFunction, ud: any): number {
		const c = new CCallS();
		let status: number;
		LuaLimits.lua_lock(L);
		c.func = func;
		c.ud = ud;
		status = LuaDo.luaD_pcall(L, new f_Ccall_delegate(), c, LuaDo.savestack(L, L.top), 0);
		LuaLimits.lua_unlock(L);
		return status;
	}

	export function lua_load(L: LuaState.lua_State, reader: Lua.lua_Reader, data: any, chunkname: CLib.CharPtr): number {
		const z = new LuaZIO.ZIO();
		let status: number;
		LuaLimits.lua_lock(L);
		if (CLib.CharPtr.isEqual(chunkname, null)) {
			chunkname = CLib.CharPtr.toCharPtr("?");
		}
		LuaZIO.luaZ_init(L, z, reader, data);
		status = LuaDo.luaD_protectedparser(L, z, chunkname);
		LuaLimits.lua_unlock(L);
		return status;
	}

	export function lua_dump(L: LuaState.lua_State, writer: Lua.lua_Writer, data: any): number {
		let status: number;
		let o: LuaObject.TValue;
		LuaLimits.lua_lock(L);
		api_checknelems(L, 1);
		o = LuaObject.TValue.minus(L.top, 1);
		if (LuaObject.isLfunction(o)) {
			status = LuaDump.luaU_dump(L, LuaObject.clvalue(o).l.p, writer, data, 0);
		}
		else {
			status = 1;
		}
		LuaLimits.lua_unlock(L);
		return status;
	}

	export function lua_status(L: LuaState.lua_State): number {
		return L.status;
	}

	//
	// ** Garbage-collection function
	//
	export function lua_gc(L: LuaState.lua_State, what: number, data: number): number {
		let res = 0;
		let g: LuaState.global_State;
		LuaLimits.lua_lock(L);
		g = LuaState.G(L);
		switch (what) {
			case Lua.LUA_GCSTOP: {
				g.GCthreshold = LuaLimits.MAX_LUMEM;
				break;
			}
			case Lua.LUA_GCRESTART: {
				g.GCthreshold = g.totalbytes;
				break;
			}
			case Lua.LUA_GCCOLLECT: {
				LuaGC.luaC_fullgc(L);
				break;
			}
			case Lua.LUA_GCCOUNT: {
				// GC values are expressed in Kbytes: #bytes/2^10
				res = LuaLimits.cast_int(g.totalbytes >> 10);
				break;
			}
			case Lua.LUA_GCCOUNTB: {
				res = LuaLimits.cast_int(g.totalbytes & 0x3ff);
				break;
			}
			case Lua.LUA_GCSTEP: {
				const a = Conv.toLong(data) << 10; //lu_mem - UInt32 - lu_mem - UInt32
				if (a <= g.totalbytes) {
					g.GCthreshold = (g.totalbytes - a); //(uint)
				}
				else {
					g.GCthreshold = 0;
				}
				while (g.GCthreshold <= g.totalbytes) {
					LuaGC.luaC_step(L);
					if (g.gcstate === LuaGC.GCSpause) {
						// end of cycle?
						res = 1; // signal it
						break;
					}
				}
				break;
			}
			case Lua.LUA_GCSETPAUSE: {
				res = g.gcpause;
				g.gcpause = data;
				break;
			}
			case Lua.LUA_GCSETSTEPMUL: {
				res = g.gcstepmul;
				g.gcstepmul = data;
				break;
			}
			default: {
				res = -1; // invalid option
				break;
			}
		}
		LuaLimits.lua_unlock(L);
		return res;
	}

	//
	// ** miscellaneous functions
	//
	export function lua_error(L: LuaState.lua_State): number {
		LuaLimits.lua_lock(L);
		api_checknelems(L, 1);
		LuaDebug.luaG_errormsg(L);
		LuaLimits.lua_unlock(L);
		return 0; // to avoid warnings
	}

	export function lua_next(L: LuaState.lua_State, idx: number): number {
		let t: LuaObject.TValue; //StkId
		let more: number;
		LuaLimits.lua_lock(L);
		t = index2adr(L, idx);
		LuaLimits.api_check(L, LuaObject.ttistable(t));
		more = LuaTable.luaH_next(L, LuaObject.hvalue(t), LuaObject.TValue.minus(L.top, 1));
		if (more !== 0) {
			api_incr_top(L);
		}
		else { // no more elements
			const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
			top[0] = L.top;
			//StkId
			LuaObject.TValue.dec(top); // remove key  - ref
			L.top = top[0];
		}
		LuaLimits.lua_unlock(L);
		return more;
	}

	export function lua_concat(L: LuaState.lua_State, n: number): void {
		LuaLimits.lua_lock(L);
		api_checknelems(L, n);
		if (n >= 2) {
			LuaGC.luaC_checkGC(L);
			LuaVM.luaV_concat(L, n, LuaLimits.cast_int(LuaObject.TValue.minus(L.top, L.base_)) - 1); //FIXME:
			L.top = LuaObject.TValue.minus(L.top, (n - 1));
		}
		else if (n === 0) {
			// push empty string
			LuaObject.setsvalue2s(L, L.top, LuaString.luaS_newlstr(L, CLib.CharPtr.toCharPtr(""), 0));
			api_incr_top(L);
		}
		// else n == 1; nothing to do
		LuaLimits.lua_unlock(L);
	}

	export function lua_getallocf(L: LuaState.lua_State, ud: any[]): Lua.lua_Alloc { //ref
		let f: Lua.lua_Alloc;
		LuaLimits.lua_lock(L);
		if (ud[0] !== null) {
			ud[0] = LuaState.G(L).ud;
		}
		f = LuaState.G(L).frealloc;
		LuaLimits.lua_unlock(L);
		return f;
	}

	export function lua_setallocf(L: LuaState.lua_State, f: Lua.lua_Alloc, ud: any): void {
		LuaLimits.lua_lock(L);
		LuaState.G(L).ud = ud;
		LuaState.G(L).frealloc = f;
		LuaLimits.lua_unlock(L);
	}

	// Java overloads (int size) and (ClassType t) merged into one function.
	export function lua_newuserdata(L: LuaState.lua_State, sizeOrT: number | ClassType): any { //uint
		let u: LuaObject.Udata;
		LuaLimits.lua_lock(L);
		LuaGC.luaC_checkGC(L);
		if (typeof sizeOrT === "number") {
			u = LuaString.luaS_newudata(L, sizeOrT, getcurrenv(L));
		}
		else {
			u = LuaString.luaS_newudata(L, sizeOrT, getcurrenv(L));
		}
		LuaObject.setuvalue(L, L.top, u);
		api_incr_top(L);
		LuaLimits.lua_unlock(L);
		return u.user_data;
	}

	function aux_upvalue(fi: LuaObject.TValue, n: number, val: LuaObject.TValue[]): CLib.CharPtr { //ref - StkId
		let f: LuaObject.Closure;
		if (!LuaObject.ttisfunction(fi)) {
			return null;
		}
		f = LuaObject.clvalue(fi);
		if (f.c.getIsC() !== 0) {
			if (!(1 <= n && n <= f.c.getNupvalues())) {
				return null;
			}
			val[0] = f.c.upvalue[n - 1];
			return CLib.CharPtr.toCharPtr("");
		}
		else {
			const p = f.l.p;
			if (!(1 <= n && n <= p.sizeupvalues)) {
				return null;
			}
			val[0] = f.l.upvals[n - 1].v;
			return LuaObject.getstr(p.upvalues[n - 1]);
		}
	}

	export function lua_getupvalue(L: LuaState.lua_State, funcindex: number, n: number): CLib.CharPtr {
		let name: CLib.CharPtr;
		let val = new LuaObject.TValue();
		LuaLimits.lua_lock(L);
		const val_ref: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		val_ref[0] = val;
		name = aux_upvalue(index2adr(L, funcindex), n, val_ref); //ref
		val = val_ref[0];
		if (CLib.CharPtr.isNotEqual(name, null)) {
			LuaObject.setobj2s(L, L.top, val);
			api_incr_top(L);
		}
		LuaLimits.lua_unlock(L);
		return name;
	}

	export function lua_setupvalue(L: LuaState.lua_State, funcindex: number, n: number): CLib.CharPtr {
		let name: CLib.CharPtr;
		let val = new LuaObject.TValue();
		let fi: LuaObject.TValue; //StkId
		LuaLimits.lua_lock(L);
		fi = index2adr(L, funcindex);
		api_checknelems(L, 1);
		const val_ref: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		val_ref[0] = val;
		name = aux_upvalue(fi, n, val_ref); //ref
		val = val_ref[0];
		if (CLib.CharPtr.isNotEqual(name, null)) {
			const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
			top[0] = L.top;
			//StkId
			LuaObject.TValue.dec(top); //ref
			L.top = top[0];
			LuaObject.setobj(L, val, L.top);
			LuaGC.luaC_barrier(L, LuaObject.clvalue(fi), L.top);
		}
		LuaLimits.lua_unlock(L);
		return name;
	}
}
