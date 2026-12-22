// Java LuaString.java
namespace LuaString {
	export function sizestring(s: LuaObject.TString): number {
		return (Conv.toInt(s.len) + 1) * CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CHAR));
	}

	export function sizeudata(u: LuaObject.Udata): number {
		return Conv.toInt(u.len);
	}

	export function luaS_new(L: LuaState.lua_State, s: CLib.CharPtr): LuaObject.TString {
		return luaS_newlstr(L, s, CLib.strlen(s));
	}

	export function luaS_newliteral(L: LuaState.lua_State, s: CLib.CharPtr): LuaObject.TString {
		return luaS_newlstr(L, s, CLib.strlen(s));
	}

	export function luaS_fix(s: LuaObject.TString): void {
		const marked = s.getTsv().marked;
		const marked_ref = [marked];
		LuaGC.l_setbit(marked_ref, LuaGC.FIXEDBIT);
		s.getTsv().marked = marked_ref[0];
	}

	export function luaS_resize(L: LuaState.lua_State, newsize: number): void {
		if (LuaState.G(L).gcstate === LuaGC.GCSsweepstring) {
			return; // cannot resize during GC traverse
		}

		const newhash: any[] = new Array<any>(newsize).fill(null);
		LuaMem.AddTotalBytes(L, newsize * CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_GCOBJECTREF)));

		const tb = LuaState.G(L).strt;
		for (let i = 0; i < newsize; i++) {
			newhash[i] = null;
		}

		// rehash
		for (let i = 0; i < tb.size; i++) {
			let p: any = tb.hash[i];
			while (p != null) {
				const next = p.getGch().next; // save next
				const h = LuaState.gco2ts(p).hash; //uint - int
				const h1 = Conv.toInt(CLib.lmod(h, newsize)); // new position
				LuaLimits.lua_assert(Conv.toInt(h % newsize) === CLib.lmod(h, newsize));
				p.getGch().next = newhash[h1]; // chain it
				newhash[h1] = p;
				p = next;
			}
		}
		if (tb.hash != null) {
			LuaMem.SubtractTotalBytes(L, tb.hash.length * CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_GCOBJECTREF)));
		}
		tb.size = newsize;
		tb.hash = newhash;
	}

	export function newlstr(L: LuaState.lua_State, str: CLib.CharPtr, l: number, h: number): LuaObject.TString {
		if (l + 1 > LuaLimits.MAX_SIZET / CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CHAR))) {
			LuaMem.luaM_toobig(L);
		}
		const ts = new LuaObject.TString(CLib.CharPtr.toCharPtr(Conv.newChars(l + 1)));
		LuaMem.AddTotalBytes(L, Conv.toInt(l + 1) * CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CHAR)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TSTRING)));
		ts.getTsv().len = l;
		ts.getTsv().hash = h;
		ts.getTsv().marked = LuaGC.luaC_white(LuaState.G(L));
		ts.getTsv().tt = Lua.LUA_TSTRING;
		ts.getTsv().reserved = 0;
		CLib.memcpy_char(ts.str.chars, str.chars, str.index, Conv.toInt(l));
		ts.str.set(l, 0); // ending 0
		const tb = LuaState.G(L).strt;
		h = Conv.toInt(CLib.lmod(h, tb.size));
		ts.getTsv().next = tb.hash[Conv.toInt(h)]; // chain new entry
		tb.hash[Conv.toInt(h)] = LuaState.obj2gco(ts);
		tb.nuse++;
		if ((tb.nuse > Conv.toInt(tb.size)) && (tb.size <= LuaLimits.MAX_INT / 2)) {
			luaS_resize(L, tb.size * 2); // too crowded
		}
		return ts;
	}

	export function luaS_newlstr(L: LuaState.lua_State, str: CLib.CharPtr, l: number): LuaObject.TString {
		// NOTE: h is an unsigned 32-bit value in the Java code (masked with
		// 0xffffffffL).  JavaScript numbers are doubles, so keep it unsigned
		// explicitly and use a logical shift for `h >> 2'.
		let h = Conv.u32(l);
		const step = (l >> 5) + 1;
		for (let l1 = l; l1 >= step; l1 -= step) {
			h = Conv.u32(h ^ (Conv.u32((h << 5) + (h >>> 2)) + Conv.toByte(str.get(l1 - 1))));
		}
		for (let o = LuaState.G(L).strt.hash[Conv.toInt(CLib.lmod(h, LuaState.G(L).strt.size))]; o != null; o = o.getGch().next) {
			const ts = LuaState.rawgco2ts(o);
			if (ts.getTsv().len === l && (CLib.memcmp(str, LuaObject.getstr(ts), l) === 0)) {
				if (LuaGC.isdead(LuaState.G(L), o)) {
					LuaGC.changewhite(o);
				}
				return ts;
			}
		}
		const res = newlstr(L, str, l, h);
		return res;
	}

	export function luaS_newudata(L: LuaState.lua_State, s: number, e: LuaObject.Table): LuaObject.Udata;
	export function luaS_newudata(L: LuaState.lua_State, t: ClassType, e: LuaObject.Table): LuaObject.Udata;
	export function luaS_newudata(L: LuaState.lua_State, sOrT: number | ClassType, e: LuaObject.Table): LuaObject.Udata {
		const u = new LuaObject.Udata();
		u.uv.marked = LuaGC.luaC_white(LuaState.G(L)); // is not finalized
		u.uv.tt = Lua.LUA_TUSERDATA;
		u.uv.metatable = null;
		u.uv.env = e;
		if (typeof sOrT === "number") {
			u.uv.len = sOrT;
			u.user_data = Conv.newInts(sOrT);
		}
		else {
			u.uv.len = 0;
			u.user_data = LuaMem.luaM_realloc_(L, sOrT);
			LuaMem.AddTotalBytes(L, CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_UDATA)));
		}
		u.uv.next = LuaState.G(L).mainthread.next;
		LuaState.G(L).mainthread.next = LuaState.obj2gco(u);
		return u;
	}
}
