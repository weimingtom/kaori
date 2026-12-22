// Java LuaDump.java
namespace LuaDump {
	export class DumpState {
		L: LuaState.lua_State = null;
		writer: Lua.lua_Writer = null;
		data: any = null;
		strip: number = 0;
		status: number = 0;
	}

	export function DumpMem(b: any, D: DumpState, t: ClassType): void {
		const bytes = t.ObjToBytes(b);
		const ch = Conv.newChars(bytes.length);
		for (let i = 0; i < bytes.length; i++) {
			ch[i] = Conv.toChar(bytes[i]);
		}
		const str = CLib.CharPtr.toCharPtr(ch);
		DumpBlock(str, str.chars.length, D);
	}

	export function DumpMem_int(b: number[], n: number, D: DumpState, t: ClassType): void {
		ClassType.Assert(b.length === n);
		for (let i = 0; i < n; i++) {
			DumpMem(b[i], D, t);
		}
	}

	export function DumpMem_long(b: number[], n: number, D: DumpState, t: ClassType): void {
		ClassType.Assert(b.length === n);
		for (let i = 0; i < n; i++) {
			DumpMem(b[i], D, t);
		}
	}

	export function DumpVar(x: any, D: DumpState, t: ClassType): void {
		DumpMem(x, D, t);
	}

	function DumpBlock(b: CLib.CharPtr, size: number, D: DumpState): void {
		if (D.status === 0) {
			LuaLimits.lua_unlock(D.L);
			D.status = D.writer.exec(D.L, b, size, D.data);
			LuaLimits.lua_lock(D.L);
		}
	}

	function DumpChar(y: number, D: DumpState): void {
		const x = Conv.toChar(y);
		DumpVar(x, D, new ClassType(ClassType.TYPE_CHAR));
	}

	function DumpInt(x: number, D: DumpState): void {
		DumpVar(x, D, new ClassType(ClassType.TYPE_INT));
	}

	function DumpNumber(x: number, D: DumpState): void {
		DumpVar(x, D, new ClassType(ClassType.TYPE_DOUBLE));
	}

	function DumpVector_int(b: number[], n: number, D: DumpState, t: ClassType): void {
		DumpInt(n, D);
		DumpMem_int(b, n, D, t);
	}

	function DumpVector_long(b: number[], n: number, D: DumpState, t: ClassType): void {
		DumpInt(n, D);
		DumpMem_long(b, n, D, t);
	}

	function DumpString(s: LuaObject.TString, D: DumpState): void {
		if (s == null || CLib.CharPtr.isEqual(LuaObject.getstr(s), null)) {
			const size = 0; //uint
			DumpVar(size, D, new ClassType(ClassType.TYPE_INT));
		}
		else {
			const size = s.getTsv().len + 1; // include trailing '\0'
			DumpVar(size, D, new ClassType(ClassType.TYPE_INT));
			DumpBlock(LuaObject.getstr(s), size, D);
		}
	}

	function DumpCode(f: LuaObject.Proto, D: DumpState): void {
		DumpVector_long(f.code, f.sizecode, D, new ClassType(ClassType.TYPE_LONG));
	}

	function DumpConstants(f: LuaObject.Proto, D: DumpState): void {
		let i: number;
		let n = f.sizek;
		DumpInt(n, D);
		for (i = 0; i < n; i++) {
			const o = f.k[i];
			DumpChar(LuaObject.ttype(o), D);
			switch (LuaObject.ttype(o)) {
				case Lua.LUA_TNIL: {
					break;
				}
				case Lua.LUA_TBOOLEAN: {
					DumpChar(LuaObject.bvalue(o), D);
					break;
				}
				case Lua.LUA_TNUMBER: {
					DumpNumber(LuaObject.nvalue(o), D);
					break;
				}
				case Lua.LUA_TSTRING: {
					DumpString(LuaObject.rawtsvalue(o), D);
					break;
				}
				default: {
					LuaLimits.lua_assert(0); // cannot happen
					break;
				}
			}
		}
		n = f.sizep;
		DumpInt(n, D);
		for (i = 0; i < n; i++) {
			DumpFunction(f.p[i], f.source, D);
		}
	}

	function DumpDebug(f: LuaObject.Proto, D: DumpState): void {
		let i: number;
		let n = (D.strip !== 0) ? 0 : f.sizelineinfo;
		DumpVector_int(f.lineinfo, n, D, new ClassType(ClassType.TYPE_INT));
		n = (D.strip !== 0) ? 0 : f.sizelocvars;
		DumpInt(n, D);
		for (i = 0; i < n; i++) {
			DumpString(f.locvars[i].varname, D);
			DumpInt(f.locvars[i].startpc, D);
			DumpInt(f.locvars[i].endpc, D);
		}
		n = (D.strip !== 0) ? 0 : f.sizeupvalues;
		DumpInt(n, D);
		for (i = 0; i < n; i++) {
			DumpString(f.upvalues[i], D);
		}
	}

	function DumpFunction(f: LuaObject.Proto, p: LuaObject.TString, D: DumpState): void {
		DumpString(((f.source === p) || (D.strip !== 0)) ? null : f.source, D);
		DumpInt(f.linedefined, D);
		DumpInt(f.lastlinedefined, D);
		DumpChar(f.nups, D);
		DumpChar(f.numparams, D);
		DumpChar(f.is_vararg, D);
		DumpChar(f.maxstacksize, D);
		DumpCode(f, D);
		DumpConstants(f, D);
		DumpDebug(f, D);
	}

	function DumpHeader(D: DumpState): void {
		const h = CLib.CharPtr.toCharPtr(Conv.newChars(LuaUndump.LUAC_HEADERSIZE));
		LuaUndump.luaU_header(h);
		DumpBlock(h, LuaUndump.LUAC_HEADERSIZE, D);
	}

	// dump Lua function as precompiled chunk
	export function luaU_dump(L: LuaState.lua_State, f: LuaObject.Proto, w: Lua.lua_Writer, data: any, strip: number): number {
		const D = new DumpState();
		D.L = L;
		D.writer = w;
		D.data = data;
		D.strip = strip;
		D.status = 0;
		DumpHeader(D);
		DumpFunction(f, null, D);
		return D.status;
	}
}
