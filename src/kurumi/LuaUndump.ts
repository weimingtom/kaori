// Java LuaUndump.java
namespace LuaUndump {
	// for header of binary files -- this is Lua 5.1
	export const LUAC_VERSION = 0x51;

	// for header of binary files -- this is the official format
	export const LUAC_FORMAT = 0;

	// size of header of binary files
	export const LUAC_HEADERSIZE = 12;

	export class LoadState {
		L: LuaState.lua_State = null;
		Z: LuaZIO.ZIO = null;
		b: LuaZIO.Mbuffer = null;
		name: CLib.CharPtr = null;
	}

	export function IF(c: any, s: string): void {
	}

	function error(S: LoadState, why: CLib.CharPtr): void {
		LuaObject.luaO_pushfstring(S.L, CLib.CharPtr.toCharPtr("%s: %s in precompiled chunk"), S.name, why);
		LuaDo.luaD_throw(S.L, Lua.LUA_ERRSYNTAX);
	}

	export function LoadMem(S: LoadState, t: ClassType): any;
	export function LoadMem(S: LoadState, t: ClassType, n: number): any;
	export function LoadMem(S: LoadState, t: ClassType, n?: number): any {
		if (n === undefined) {
			const size = t.GetMarshalSizeOf();
			const str = CLib.CharPtr.toCharPtr(Conv.newChars(size));
			LoadBlock(S, str, size);
			const bytes = Conv.newInts(str.chars.length);
			for (let i = 0; i < str.chars.length; i++) {
				bytes[i] = Conv.toByte(str.chars[i]);
			}
			const b = t.bytesToObj(bytes);
			return b;
		}
		const array: any[] = new Array<any>(n).fill(null);
		for (let i = 0; i < n; i++) {
			array[i] = LoadMem(S, t);
		}
		return t.ToArray(array);
	}

	export function LoadByte(S: LoadState): number {
		return Conv.toByte(LoadChar(S));
	}

	export function LoadVar(S: LoadState, t: ClassType): any {
		return LoadMem(S, t);
	}

	export function LoadVector(S: LoadState, t: ClassType, n: number): any {
		return LoadMem(S, t, n);
	}

	function LoadBlock(S: LoadState, b: CLib.CharPtr, size: number): void {
		const r = LuaZIO.luaZ_read(S.Z, b, size);
		IF(r !== 0, "unexpected end");
	}

	function LoadChar(S: LoadState): number {
		return Conv.toChar(LoadVar(S, new ClassType(ClassType.TYPE_CHAR)));
	}

	function LoadInt(S: LoadState): number {
		const x = Conv.toInt(LoadVar(S, new ClassType(ClassType.TYPE_INT)));
		IF(x < 0, "bad integer");
		return x;
	}

	function LoadNumber(S: LoadState): number {
		return Number(LoadVar(S, new ClassType(ClassType.TYPE_DOUBLE)));
	}

	function LoadString(S: LoadState): LuaObject.TString {
		const size = Conv.toInt(LoadVar(S, new ClassType(ClassType.TYPE_INT)));
		if (size === 0) {
			return null;
		}
		else {
			const s = LuaZIO.luaZ_openspace(S.L, S.b, size);
			LoadBlock(S, s, Conv.toInt(size));
			return LuaString.luaS_newlstr(S.L, s, size - 1); // remove trailing '\0'
		}
	}

	function LoadCode(S: LoadState, f: LuaObject.Proto): void {
		const n = LoadInt(S);
		f.code = LuaMem.luaM_newvector_long(S.L, n, new ClassType(ClassType.TYPE_LONG));
		f.sizecode = n;
		f.code = LoadVector(S, new ClassType(ClassType.TYPE_LONG), n) as number[];
	}

	function LoadConstants(S: LoadState, f: LuaObject.Proto): void {
		let i: number;
		let n = LoadInt(S);
		f.k = LuaMem.luaM_newvector_TValue(S.L, n, new ClassType(ClassType.TYPE_TVALUE));
		f.sizek = n;
		for (i = 0; i < n; i++) {
			LuaObject.setnilvalue(f.k[i]);
		}
		for (i = 0; i < n; i++) {
			const o = f.k[i];
			const t = LoadChar(S);
			switch (t) {
				case Lua.LUA_TNIL: {
					LuaObject.setnilvalue(o);
					break;
				}
				case Lua.LUA_TBOOLEAN: {
					LuaObject.setbvalue(o, LoadChar(S));
					break;
				}
				case Lua.LUA_TNUMBER: {
					LuaObject.setnvalue(o, LoadNumber(S));
					break;
				}
				case Lua.LUA_TSTRING: {
					LuaObject.setsvalue2n(S.L, o, LoadString(S));
					break;
				}
				default: {
					error(S, CLib.CharPtr.toCharPtr("bad constant"));
					break;
				}
			}
		}
		n = LoadInt(S);
		f.p = LuaMem.luaM_newvector_Proto(S.L, n, new ClassType(ClassType.TYPE_PROTO));
		f.sizep = n;
		for (i = 0; i < n; i++) {
			f.p[i] = null;
		}
		for (i = 0; i < n; i++) {
			f.p[i] = LoadFunction(S, f.source);
		}
	}

	function LoadDebug(S: LoadState, f: LuaObject.Proto): void {
		let i: number;
		let n = LoadInt(S);
		f.lineinfo = LuaMem.luaM_newvector_int(S.L, n, new ClassType(ClassType.TYPE_INT));
		f.sizelineinfo = n;
		f.lineinfo = LoadVector(S, new ClassType(ClassType.TYPE_INT), n) as number[];
		n = LoadInt(S);
		f.locvars = LuaMem.luaM_newvector_LocVar(S.L, n, new ClassType(ClassType.TYPE_LOCVAR));
		f.sizelocvars = n;
		for (i = 0; i < n; i++) {
			f.locvars[i].varname = null;
		}
		for (i = 0; i < n; i++) {
			f.locvars[i].varname = LoadString(S);
			f.locvars[i].startpc = LoadInt(S);
			f.locvars[i].endpc = LoadInt(S);
		}
		n = LoadInt(S);
		f.upvalues = LuaMem.luaM_newvector_TString(S.L, n, new ClassType(ClassType.TYPE_TSTRING));
		f.sizeupvalues = n;
		for (i = 0; i < n; i++) {
			f.upvalues[i] = null;
		}
		for (i = 0; i < n; i++) {
			f.upvalues[i] = LoadString(S);
		}
	}

	function LoadFunction(S: LoadState, p: LuaObject.TString): LuaObject.Proto {
		if (++S.L.nCcalls > LuaConf.LUAI_MAXCCALLS) {
			error(S, CLib.CharPtr.toCharPtr("code too deep"));
		}
		const f = LuaFunc.luaF_newproto(S.L);
		LuaObject.setptvalue2s(S.L, S.L.top, f);
		LuaDo.incr_top(S.L);
		f.source = LoadString(S);
		if (f.source == null) {
			f.source = p;
		}
		f.linedefined = LoadInt(S);
		f.lastlinedefined = LoadInt(S);
		f.nups = LoadByte(S);
		f.numparams = LoadByte(S);
		f.is_vararg = LoadByte(S);
		f.maxstacksize = LoadByte(S);
		LoadCode(S, f);
		LoadConstants(S, f);
		LoadDebug(S, f);
		IF(LuaDebug.luaG_checkcode(f) === 0 ? 1 : 0, "bad code");
		const top: LuaObject.TValue[] = [S.L.top];
		LuaObject.TValue.dec(top);
		S.L.top = top[0];
		S.L.nCcalls--;
		return f;
	}

	function LoadHeader(S: LoadState): void {
		const h = CLib.CharPtr.toCharPtr(Conv.newChars(LUAC_HEADERSIZE));
		const s = CLib.CharPtr.toCharPtr(Conv.newChars(LUAC_HEADERSIZE));
		luaU_header(h);
		LoadBlock(S, s, LUAC_HEADERSIZE);
		IF(CLib.memcmp(h, s, LUAC_HEADERSIZE) !== 0, "bad header");
	}

	// load precompiled chunk
	export function luaU_undump(L: LuaState.lua_State, Z: LuaZIO.ZIO, buff: LuaZIO.Mbuffer, name: CLib.CharPtr): LuaObject.Proto {
		const S = new LoadState();
		if (name.get(0) === 64 /* '@' */ || name.get(0) === 61 /* '=' */) {
			S.name = CLib.CharPtr.plus(name, 1);
		}
		else if (name.get(0) === Lua.LUA_SIGNATURE.charCodeAt(0)) {
			S.name = CLib.CharPtr.toCharPtr("binary string");
		}
		else {
			S.name = name;
		}
		S.L = L;
		S.Z = Z;
		S.b = buff;
		LoadHeader(S);
		return LoadFunction(S, LuaString.luaS_newliteral(L, CLib.CharPtr.toCharPtr("=?")));
	}

	// make header
	export function luaU_header(h: CLib.CharPtr): void {
		h = new CLib.CharPtr(h);
		const x = 1;
		CLib.memcpy(h, CLib.CharPtr.toCharPtr(Lua.LUA_SIGNATURE), Lua.LUA_SIGNATURE.length);
		h = h.add(Lua.LUA_SIGNATURE.length);
		h.set(0, Conv.toChar(LUAC_VERSION));
		h.inc();
		h.set(0, Conv.toChar(LUAC_FORMAT));
		h.inc();
		h.set(0, Conv.toChar(x)); // endianness
		h.inc();
		h.set(0, Conv.toChar(ClassType.SizeOfInt()));
		h.inc();
		h.set(0, Conv.toChar(ClassType.SizeOfLong()));
		h.inc();
		h.set(0, Conv.toChar(ClassType.SizeOfLong()));
		h.inc();
		h.set(0, Conv.toChar(ClassType.SizeOfDouble()));
		h.inc();
		h.set(0, Conv.toChar(0)); // always 0 on this build
	}
}
