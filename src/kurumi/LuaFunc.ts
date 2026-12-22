// Java LuaFunc.java
namespace LuaFunc {
	export function sizeCclosure(n: number): number {
		return CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CCLOSURE)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TVALUE)) * (n - 1);
	}

	export function sizeLclosure(n: number): number {
		return CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LCLOSURE)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TVALUE)) * (n - 1);
	}

	export function luaF_newCclosure(L: LuaState.lua_State, nelems: number, e: LuaObject.Table): LuaObject.Closure {
		const c = LuaMem.luaM_new_Closure(L, new ClassType(ClassType.TYPE_CLOSURE));
		LuaMem.AddTotalBytes(L, sizeCclosure(nelems));
		LuaGC.luaC_link(L, LuaState.obj2gco(c), Conv.toByte(Lua.LUA_TFUNCTION));
		c.c.setIsC(Conv.toByte(1));
		c.c.setEnv(e);
		c.c.setNupvalues(LuaLimits.cast_byte(nelems));
		c.c.upvalue = new Array<LuaObject.TValue>(nelems).fill(null);
		for (let i = 0; i < nelems; i++) {
			c.c.upvalue[i] = new LuaObject.TValue();
		}
		return c;
	}

	export function luaF_newLclosure(L: LuaState.lua_State, nelems: number, e: LuaObject.Table): LuaObject.Closure {
		const c = LuaMem.luaM_new_Closure(L, new ClassType(ClassType.TYPE_CLOSURE));
		LuaMem.AddTotalBytes(L, sizeLclosure(nelems));
		LuaGC.luaC_link(L, LuaState.obj2gco(c), Conv.toByte(Lua.LUA_TFUNCTION));
		c.l.setIsC(Conv.toByte(0));
		c.l.setEnv(e);
		c.l.setNupvalues(LuaLimits.cast_byte(nelems));
		c.l.upvals = new Array<LuaObject.UpVal>(nelems).fill(null);
		for (let i = 0; i < nelems; i++) {
			c.l.upvals[i] = new LuaObject.UpVal();
		}
		let n = nelems;
		while (n-- > 0) {
			c.l.upvals[n] = null;
		}
		return c;
	}

	export function luaF_newupval(L: LuaState.lua_State): LuaObject.UpVal {
		const uv = LuaMem.luaM_new_UpVal(L, new ClassType(ClassType.TYPE_UPVAL));
		LuaGC.luaC_link(L, LuaState.obj2gco(uv), Conv.toByte(LuaObject.LUA_TUPVAL));
		uv.v = uv.u.value;
		LuaObject.setnilvalue(uv.v);
		return uv;
	}

	export function luaF_findupval(L: LuaState.lua_State, level: LuaObject.TValue): LuaObject.UpVal {
		const g = LuaState.G(L);
		let pp: LuaState.GCObjectRef = new LuaState.OpenValRef(L);
		let p: LuaObject.UpVal;
		while (pp.get() != null && LuaObject.TValue.greaterEqual((p = LuaState.ngcotouv(pp.get())).v, level)) {
			LuaLimits.lua_assert(p.v !== p.u.value);
			if (p.v === level) {
				// found a corresponding upvalue?
				if (LuaGC.isdead(g, LuaState.obj2gco(p))) { // is it dead?
					LuaGC.changewhite(LuaState.obj2gco(p)); // ressurect it
				}
				return p;
			}
			pp = new LuaState.NextRef(p);
		}
		const uv = LuaMem.luaM_new_UpVal(L, new ClassType(ClassType.TYPE_UPVAL)); // not found: create a new one
		uv.tt = LuaObject.LUA_TUPVAL;
		uv.marked = LuaGC.luaC_white(g);
		uv.v = level; // current value lives in the stack
		uv.next = pp.get(); // chain it in the proper position
		pp.set(LuaState.obj2gco(uv));
		uv.u.l.prev = g.uvhead; // double link it in `uvhead' list
		uv.u.l.next = g.uvhead.u.l.next;
		uv.u.l.next.u.l.prev = uv;
		g.uvhead.u.l.next = uv;
		LuaLimits.lua_assert(uv.u.l.next.u.l.prev === uv && uv.u.l.prev.u.l.next === uv);
		return uv;
	}

	function unlinkupval(uv: LuaObject.UpVal): void {
		LuaLimits.lua_assert(uv.u.l.next.u.l.prev === uv && uv.u.l.prev.u.l.next === uv);
		uv.u.l.next.u.l.prev = uv.u.l.prev; // remove from `uvhead' list
		uv.u.l.prev.u.l.next = uv.u.l.next;
	}

	export function luaF_freeupval(L: LuaState.lua_State, uv: LuaObject.UpVal): void {
		if (uv.v !== uv.u.value) { // is it open?
			unlinkupval(uv); // remove from open list
		}
		LuaMem.luaM_free_UpVal(L, uv, new ClassType(ClassType.TYPE_UPVAL)); // free upvalue
	}

	export function luaF_close(L: LuaState.lua_State, level: LuaObject.TValue): void {
		let uv: LuaObject.UpVal;
		const g = LuaState.G(L);
		while (L.openupval != null && LuaObject.TValue.greaterEqual((uv = LuaState.ngcotouv(L.openupval)).v, level)) {
			const o = LuaState.obj2gco(uv);
			LuaLimits.lua_assert(!LuaGC.isblack(o) && uv.v !== uv.u.value);
			L.openupval = uv.next; // remove from `open' list
			if (LuaGC.isdead(g, o)) {
				luaF_freeupval(L, uv); // free upvalue
			}
			else {
				unlinkupval(uv);
				LuaObject.setobj(L, uv.u.value, uv.v);
				uv.v = uv.u.value; // now current value lives here
				LuaGC.luaC_linkupval(L, uv); // link upvalue into `gcroot' list
			}
		}
	}

	export function luaF_newproto(L: LuaState.lua_State): LuaObject.Proto {
		const f = LuaMem.luaM_new_Proto(L, new ClassType(ClassType.TYPE_PROTO));
		LuaGC.luaC_link(L, LuaState.obj2gco(f), Conv.toByte(LuaObject.LUA_TPROTO));
		f.k = null;
		f.sizek = 0;
		f.p = null;
		f.sizep = 0;
		f.code = null;
		f.sizecode = 0;
		f.sizelineinfo = 0;
		f.sizeupvalues = 0;
		f.nups = 0;
		f.upvalues = null;
		f.numparams = 0;
		f.is_vararg = 0;
		f.maxstacksize = 0;
		f.lineinfo = null;
		f.sizelocvars = 0;
		f.locvars = null;
		f.linedefined = 0;
		f.lastlinedefined = 0;
		f.source = null;
		return f;
	}

	export function luaF_freeproto(L: LuaState.lua_State, f: LuaObject.Proto): void {
		LuaMem.luaM_freearray_long(L, f.code, new ClassType(ClassType.TYPE_LONG));
		LuaMem.luaM_freearray_Proto(L, f.p, new ClassType(ClassType.TYPE_PROTO));
		LuaMem.luaM_freearray_TValue(L, f.k, new ClassType(ClassType.TYPE_TVALUE));
		LuaMem.luaM_freearray_int(L, f.lineinfo, new ClassType(ClassType.TYPE_INT32));
		LuaMem.luaM_freearray_LocVar(L, f.locvars, new ClassType(ClassType.TYPE_LOCVAR));
		LuaMem.luaM_freearray_TString(L, f.upvalues, new ClassType(ClassType.TYPE_TSTRING));
		LuaMem.luaM_free_Proto(L, f, new ClassType(ClassType.TYPE_PROTO));
	}

	// we have a gc, so nothing to do
	export function luaF_freeclosure(L: LuaState.lua_State, c: LuaObject.Closure): void {
		const size = (c.c.getIsC() !== 0) ? sizeCclosure(c.c.getNupvalues()) : sizeLclosure(c.l.getNupvalues());
		LuaMem.SubtractTotalBytes(L, size);
	}

	export function luaF_getlocalname(f: LuaObject.Proto, local_number: number, pc: number): CLib.CharPtr {
		for (let i = 0; i < f.sizelocvars && f.locvars[i].startpc <= pc; i++) {
			if (pc < f.locvars[i].endpc) {
				// is variable active?
				local_number--;
				if (local_number === 0) {
					return LuaObject.getstr(f.locvars[i].varname);
				}
			}
		}
		return null; // not found
	}
}
