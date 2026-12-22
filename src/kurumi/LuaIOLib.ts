// Java LuaIOLib.java
//
// ** $Id: liolib.c,v 2.73.1.3 2008/01/18 17:47:43 roberto Exp $
// ** Standard I/O (and system) library
// ** See Copyright Notice in lua.h
//

namespace LuaIOLib {
	export class FilePtr {
		public file: StreamProxy;
	}

	export const IO_INPUT = 1;
	export const IO_OUTPUT = 2;

	const fnames: string[] = ["input", "output"];

	function pushresult(L: LuaState.lua_State, i: number, filename: CLib.CharPtr): number {
		const en = CLib.errno(); // calls to Lua API may change this value
		if (i !== 0) {
			LuaAPI.lua_pushboolean(L, 1);
			return 1;
		}
		else {
			LuaAPI.lua_pushnil(L);
			if (CLib.CharPtr.isNotEqual(filename, null)) {
				LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s: %s"), filename, CLib.strerror(en));
			}
			else {
				LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s"), CLib.strerror(en));
			}
			LuaAPI.lua_pushinteger(L, en);
			return 3;
		}
	}

	function fileerror(L: LuaState.lua_State, arg: number, filename: CLib.CharPtr): void {
		LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s: %s"), filename, CLib.strerror(CLib.errno()));
		LuaAuxLib.luaL_argerror(L, arg, Lua.lua_tostring(L, -1));
	}

	export function tofilep(L: LuaState.lua_State): FilePtr {
		return LuaAuxLib.luaL_checkudata(L, 1, CLib.CharPtr.toCharPtr(LuaLib.LUA_FILEHANDLE)) as FilePtr;
	}

	function io_type(L: LuaState.lua_State): number {
		let ud: any;
		LuaAuxLib.luaL_checkany(L, 1);
		ud = LuaAPI.lua_touserdata(L, 1);
		LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, CLib.CharPtr.toCharPtr(LuaLib.LUA_FILEHANDLE));
		if (ud === null || (LuaAPI.lua_getmetatable(L, 1) === 0) || (LuaAPI.lua_rawequal(L, -2, -1) === 0)) {
			LuaAPI.lua_pushnil(L); // not a file
		}
		else if (((ud instanceof FilePtr ? ud : null) as FilePtr).file === null) {
			Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("closed file"));
		}
		else {
			Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("file"));
		}
		return 1;
	}

	function tofile(L: LuaState.lua_State): StreamProxy {
		const f = tofilep(L);
		if (f.file === null) {
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("attempt to use a closed file"));
		}
		return f.file;
	}

	//
	// ** When creating file files, always creates a `closed' file file
	// ** before opening the actual file; so, if there is a memory error, the
	// ** file is not left opened.
	//
	function newfile(L: LuaState.lua_State): FilePtr {
		const pf = LuaAPI.lua_newuserdata(L, new ClassType(ClassType.TYPE_FILEPTR)) as FilePtr; //FilePtr
		pf.file = null; // file file is currently `closed'
		LuaAuxLib.luaL_getmetatable(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_FILEHANDLE));
		LuaAPI.lua_setmetatable(L, -2);
		return pf;
	}

	//
	// ** function to (not) close the standard files stdin, stdout, and stderr
	//
	function io_noclose(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnil(L);
		Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("cannot close standard file"));
		return 2;
	}

	//
	// ** function to close 'popen' files
	//
	function io_pclose(L: LuaState.lua_State): number {
		const p = tofilep(L);
		const ok = (LuaConf.lua_pclose(L, p.file) === 0) ? 1 : 0;
		p.file = null;
		return pushresult(L, ok, null);
	}

	//
	// ** function to close regular files
	//
	function io_fclose(L: LuaState.lua_State): number {
		const p = tofilep(L);
		const ok = (CLib.fclose(p.file) === 0) ? 1 : 0;
		p.file = null;
		return pushresult(L, ok, null);
	}

	function aux_close(L: LuaState.lua_State): number {
		LuaAPI.lua_getfenv(L, 1);
		LuaAPI.lua_getfield(L, -1, CLib.CharPtr.toCharPtr("__close"));
		return (LuaAPI.lua_tocfunction(L, -1)).exec(L);
	}

	function io_close(L: LuaState.lua_State): number {
		if (Lua.lua_isnone(L, 1)) {
			LuaAPI.lua_rawgeti(L, Lua.LUA_ENVIRONINDEX, IO_OUTPUT);
		}
		tofile(L); // make sure argument is a file
		return aux_close(L);
	}

	function io_gc(L: LuaState.lua_State): number {
		const f = tofilep(L).file;
		// ignore closed files
		if (f !== null) {
			aux_close(L);
		}
		return 0;
	}

	function io_tostring(L: LuaState.lua_State): number {
		const f = tofilep(L).file;
		if (f === null) {
			Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("file (closed)"));
		}
		else {
			LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("file (%p)"), f);
		}
		return 1;
	}

	function io_open(L: LuaState.lua_State): number {
		const filename = LuaAuxLib.luaL_checkstring(L, 1);
		const mode = LuaAuxLib.luaL_optstring(L, 2, CLib.CharPtr.toCharPtr("r"));
		const pf = newfile(L);
		pf.file = CLib.fopen(filename, mode);
		return (pf.file === null) ? pushresult(L, 0, filename) : 1;
	}

	//
	// ** this function has a separated environment, which defines the
	// ** correct __close for 'popen' files
	//
	function io_popen(L: LuaState.lua_State): number {
		const filename = LuaAuxLib.luaL_checkstring(L, 1);
		const mode = LuaAuxLib.luaL_optstring(L, 2, CLib.CharPtr.toCharPtr("r"));
		const pf = newfile(L);
		pf.file = LuaConf.lua_popen(L, filename, mode);
		return (pf.file === null) ? pushresult(L, 0, filename) : 1;
	}

	function io_tmpfile(L: LuaState.lua_State): number {
		const pf = newfile(L);
		pf.file = CLib.tmpfile();
		return (pf.file === null) ? pushresult(L, 0, null) : 1;
	}

	function getiofile(L: LuaState.lua_State, findex: number): StreamProxy {
		let f: StreamProxy;
		LuaAPI.lua_rawgeti(L, Lua.LUA_ENVIRONINDEX, findex);
		const tempVar = LuaAPI.lua_touserdata(L, -1);
		f = ((tempVar instanceof FilePtr ? tempVar : null) as FilePtr).file;
		if (f === null) {
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("standard %s file is closed"), fnames[findex - 1]);
		}
		return f;
	}

	function g_iofile(L: LuaState.lua_State, f: number, mode: CLib.CharPtr): number {
		if (!Lua.lua_isnoneornil(L, 1)) {
			const filename = Lua.lua_tostring(L, 1);
			if (CLib.CharPtr.isNotEqual(filename, null)) {
				const pf = newfile(L);
				pf.file = CLib.fopen(filename, mode);
				if (pf.file === null) {
					fileerror(L, 1, filename);
				}
			}
			else {
				tofile(L); // check that it's a valid file file
				LuaAPI.lua_pushvalue(L, 1);
			}
			LuaAPI.lua_rawseti(L, Lua.LUA_ENVIRONINDEX, f);
		}
		// return current value
		LuaAPI.lua_rawgeti(L, Lua.LUA_ENVIRONINDEX, f);
		return 1;
	}

	function io_input(L: LuaState.lua_State): number {
		return g_iofile(L, IO_INPUT, CLib.CharPtr.toCharPtr("r"));
	}

	function io_output(L: LuaState.lua_State): number {
		return g_iofile(L, IO_OUTPUT, CLib.CharPtr.toCharPtr("w"));
	}

	function aux_lines(L: LuaState.lua_State, idx: number, toclose: number): void {
		LuaAPI.lua_pushvalue(L, idx);
		LuaAPI.lua_pushboolean(L, toclose); // close/not close file when finished
		LuaAPI.lua_pushcclosure(L, new LuaIOLib_delegate("io_readline"), 2);
	}

	function f_lines(L: LuaState.lua_State): number {
		tofile(L); // check that it's a valid file file
		aux_lines(L, 1, 0);
		return 1;
	}

	function io_lines(L: LuaState.lua_State): number {
		if (Lua.lua_isnoneornil(L, 1)) {
			// no arguments?
			// will iterate over default input
			LuaAPI.lua_rawgeti(L, Lua.LUA_ENVIRONINDEX, IO_INPUT);
			return f_lines(L);
		}
		else {
			const filename = LuaAuxLib.luaL_checkstring(L, 1);
			const pf = newfile(L);
			pf.file = CLib.fopen(filename, CLib.CharPtr.toCharPtr("r"));
			if (pf.file === null) {
				fileerror(L, 1, filename);
			}
			aux_lines(L, LuaAPI.lua_gettop(L), 1);
			return 1;
		}
	}

	//
	// ** {======================================================
	// ** READ
	// ** =======================================================
	//

	function read_number(L: LuaState.lua_State, f: StreamProxy): number {
		//lua_Number d;
		const parms: any[] = [0.0];
		if (CLib.fscanf(f, CLib.CharPtr.toCharPtr(LuaConf.LUA_NUMBER_SCAN), parms) === 1) {
			LuaAPI.lua_pushnumber(L, Number(parms[0]));
			return 1;
		}
		else {
			return 0; // read fails
		}
	}

	function test_eof(L: LuaState.lua_State, f: StreamProxy): number {
		const c = CLib.getc(f);
		CLib.ungetc(c, f);
		LuaAPI.lua_pushlstring(L, null, 0);
		return (c !== CLib.EOF) ? 1 : 0;
	}

	function read_line(L: LuaState.lua_State, f: StreamProxy): number {
		const b = new LuaAuxLib.luaL_Buffer();
		LuaAuxLib.luaL_buffinit(L, b);
		for (; ;) {
			let l: number; //uint
			const p = LuaAuxLib.luaL_prepbuffer(b);
			if (CLib.CharPtr.isEqual(CLib.fgets(p, f), null)) {
				// eof?
				LuaAuxLib.luaL_pushresult(b); // close buffer
				return (LuaAPI.lua_objlen(L, -1) > 0) ? 1 : 0; // check whether read something
			}
			l = Conv.toInt(CLib.strlen(p)); //uint
			if (l === 0 || p.get(l - 1) !== 10) {
				LuaAuxLib.luaL_addsize(b, Conv.toInt(l));
			}
			else {
				LuaAuxLib.luaL_addsize(b, Conv.toInt(l - 1)); // do not include `eol'
				LuaAuxLib.luaL_pushresult(b); // close buffer
				return 1; // read at least an `eol'
			}
		}
	}

	function read_chars(L: LuaState.lua_State, f: StreamProxy, n: number): number { //uint
		let rlen: number; // how much to read  - uint
		let nr: number; // number of chars actually read  - uint
		const b = new LuaAuxLib.luaL_Buffer();
		LuaAuxLib.luaL_buffinit(L, b);
		rlen = LuaConf.LUAL_BUFFERSIZE; // try to read that much each time
		do {
			const p = LuaAuxLib.luaL_prepbuffer(b);
			if (rlen > n) {
				rlen = n; // cannot read more than asked
			}
			nr = Conv.toInt(CLib.fread(p, CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CHAR)), Conv.toInt(rlen), f)); //typeof(char) - uint
			LuaAuxLib.luaL_addsize(b, Conv.toInt(nr));
			n -= nr; // still have to read `n' chars
		} while (n > 0 && nr === rlen); // until end of count or eof
		LuaAuxLib.luaL_pushresult(b); // close buffer
		return (n === 0 || LuaAPI.lua_objlen(L, -1) > 0) ? 1 : 0;
	}

	function g_read(L: LuaState.lua_State, f: StreamProxy, first: number): number {
		let nargs = LuaAPI.lua_gettop(L) - 1;
		let success: number;
		let n: number;
		CLib.clearerr(f);
		if (nargs === 0) {
			// no arguments?
			success = read_line(L, f);
			n = first + 1; // to return 1 result
		}
		else {
			// ensure stack space for all results and for auxlib's buffer
			LuaAuxLib.luaL_checkstack(L, nargs + Lua.LUA_MINSTACK, CLib.CharPtr.toCharPtr("too many arguments"));
			success = 1;
			for (n = first; (nargs-- !== 0) && (success !== 0); n++) {
				if (LuaAPI.lua_type(L, n) === Lua.LUA_TNUMBER) {
					const l = Conv.toInt(LuaAPI.lua_tointeger(L, n)); //uint - uint
					success = (l === 0) ? test_eof(L, f) : read_chars(L, f, l);
				}
				else {
					const p = Lua.lua_tostring(L, n);
					LuaAuxLib.luaL_argcheck(L, CLib.CharPtr.isNotEqual(p, null) && (p.get(0) === 42), n, "invalid option");
					switch (p.get(1)) {
						case 110: { // number
								success = read_number(L, f);
								break;
							}
						case 108: { // line
								success = read_line(L, f);
								break;
							}
						case 97: { // file
							read_chars(L, f, 0xffffffff); // read MAX_uint chars (C: ~((uint)0))
								success = 1; // always success
								break;
							}
						default: {
								return LuaAuxLib.luaL_argerror(L, n, CLib.CharPtr.toCharPtr("invalid format"));
							}
					}
				}
			}
		}
		if (CLib.ferror(f) !== 0) {
			return pushresult(L, 0, null);
		}
		if (success === 0) {
			Lua.lua_pop(L, 1); // remove last result
			LuaAPI.lua_pushnil(L); // push nil instead
		}
		return n - first;
	}

	function io_read(L: LuaState.lua_State): number {
		return g_read(L, getiofile(L, IO_INPUT), 1);
	}

	function f_read(L: LuaState.lua_State): number {
		return g_read(L, tofile(L), 2);
	}

	function io_readline(L: LuaState.lua_State): number {
		const tempVar = LuaAPI.lua_touserdata(L, Lua.lua_upvalueindex(1));
		const f = ((tempVar instanceof FilePtr ? tempVar : null) as FilePtr).file;
		let sucess: number;
		if (f === null) { // file is already closed?
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("file is already closed"));
		}
		sucess = read_line(L, f);
		if (CLib.ferror(f) !== 0) {
			return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("%s"), CLib.strerror(CLib.errno()));
		}
		if (sucess !== 0) {
			return 1;
		}
		else {
			// EOF
			if (LuaAPI.lua_toboolean(L, Lua.lua_upvalueindex(2)) !== 0) {
				// generator created file?
				LuaAPI.lua_settop(L, 0);
				LuaAPI.lua_pushvalue(L, Lua.lua_upvalueindex(1));
				aux_close(L); // close it
			}
			return 0;
		}
	}

	// }======================================================

	function g_write(L: LuaState.lua_State, f: StreamProxy, arg: number): number {
		let nargs = LuaAPI.lua_gettop(L) - 1;
		let status = 1;
		for (; (nargs--) !== 0; arg++) {
			if (LuaAPI.lua_type(L, arg) === Lua.LUA_TNUMBER) {
				// optimization: could be done exactly as for strings
				status = ((status !== 0) && (CLib.fprintf(f, CLib.CharPtr.toCharPtr(LuaConf.LUA_NUMBER_FMT), LuaAPI.lua_tonumber(L, arg)) > 0)) ? 1 : 0;
			}
			else {
				const l = Conv.newInts(1); //uint
				const s = LuaAuxLib.luaL_checklstring(L, arg, l); //out
				status = ((status !== 0) && (CLib.fwrite(s, CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CHAR)), Conv.toInt(l[0]), f) === l[0])) ? 1 : 0; //typeof(char)
			}
		}
		return pushresult(L, status, null);
	}

	function io_write(L: LuaState.lua_State): number {
		return g_write(L, getiofile(L, IO_OUTPUT), 1);
	}

	function f_write(L: LuaState.lua_State): number {
		return g_write(L, tofile(L), 2);
	}

	function f_seek(L: LuaState.lua_State): number {
		const mode = [
			CLib.SEEK_SET,
			CLib.SEEK_CUR,
			CLib.SEEK_END
		];
		const modenames: CLib.CharPtr[] = [
			CLib.CharPtr.toCharPtr("set"),
			CLib.CharPtr.toCharPtr("cur"),
			CLib.CharPtr.toCharPtr("end"),
			null
		];
		const f = tofile(L);
		let op = LuaAuxLib.luaL_checkoption(L, 2, CLib.CharPtr.toCharPtr("cur"), modenames);
		const offset = LuaAuxLib.luaL_optlong(L, 3, 0);
		op = CLib.fseek(f, offset, mode[op]);
		if (op !== 0) {
			return pushresult(L, 0, null); // error
		}
		else {
			LuaAPI.lua_pushinteger(L, CLib.ftell(f));
			return 1;
		}
	}

	function f_setvbuf(L: LuaState.lua_State): number {
		const modenames: CLib.CharPtr[] = [
			CLib.CharPtr.toCharPtr("no"),
			CLib.CharPtr.toCharPtr("full"),
			CLib.CharPtr.toCharPtr("line"),
			null
		];
		const mode = [CLib._IONBF, CLib._IOFBF, CLib._IOLBF];
		const f = tofile(L);
		const op = LuaAuxLib.luaL_checkoption(L, 2, null, modenames);
		const sz = LuaAuxLib.luaL_optinteger(L, 3, LuaConf.LUAL_BUFFERSIZE); //lua_Integer - Int32
		const res = CLib.setvbuf(f, null, mode[op], Conv.toInt(sz)); //uint
		return pushresult(L, (res === 0) ? 1 : 0, null);
	}

	function io_flush(L: LuaState.lua_State): number {
		let result = 1;
		try {
			getiofile(L, IO_OUTPUT).Flush();
		}
		catch (e) {
			result = 0;
		}
		return pushresult(L, result, null);
	}

	function f_flush(L: LuaState.lua_State): number {
		let result = 1;
		try {
			tofile(L).Flush();
		}
		catch (e) {
			result = 0;
		}
		return pushresult(L, result, null);
	}

	// The delegate class is declared before `iolib' / `flib' because those
	// static initializers construct it.
	export class LuaIOLib_delegate implements Lua.lua_CFunction {
		private name: string;

		constructor(name: string) {
			this.name = name;
		}

		public exec(L: LuaState.lua_State): number {
			if (this.name === "io_close") {
				return io_close(L);
			}
			else if (this.name === "io_flush") {
				return io_flush(L);
			}
			else if (this.name === "io_input") {
				return io_input(L);
			}
			else if (this.name === "io_lines") {
				return io_lines(L);
			}
			else if (this.name === "io_open") {
				return io_open(L);
			}
			else if (this.name === "io_output") {
				return io_output(L);
			}
			else if (this.name === "io_popen") {
				return io_popen(L);
			}
			else if (this.name === "io_read") {
				return io_read(L);
			}
			else if (this.name === "io_tmpfile") {
				return io_tmpfile(L);
			}
			else if (this.name === "io_type") {
				return io_type(L);
			}
			else if (this.name === "io_write") {
				return io_write(L);
			}
			else if (this.name === "f_flush") {
				return f_flush(L);
			}
			else if (this.name === "f_lines") {
				return f_lines(L);
			}
			else if (this.name === "f_read") {
				return f_read(L);
			}
			else if (this.name === "f_seek") {
				return f_seek(L);
			}
			else if (this.name === "f_setvbuf") {
				return f_setvbuf(L);
			}
			else if (this.name === "f_write") {
				return f_write(L);
			}
			else if (this.name === "io_gc") {
				return io_gc(L);
			}
			else if (this.name === "io_tostring") {
				return io_tostring(L);
			}
			else if (this.name === "io_fclose") {
				return io_fclose(L);
			}
			else if (this.name === "io_noclose") {
				return io_noclose(L);
			}
			else if (this.name === "io_pclose") {
				return io_pclose(L);
			}
			else if (this.name === "io_readline") {
				return io_readline(L);
			}
			else {
				return 0;
			}
		}
	}

	const iolib: LuaAuxLib.luaL_Reg[] = [
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("close"), new LuaIOLib_delegate("io_close")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("flush"), new LuaIOLib_delegate("io_flush")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("input"), new LuaIOLib_delegate("io_input")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("lines"), new LuaIOLib_delegate("io_lines")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("open"), new LuaIOLib_delegate("io_open")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("output"), new LuaIOLib_delegate("io_output")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("popen"), new LuaIOLib_delegate("io_popen")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("read"), new LuaIOLib_delegate("io_read")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("tmpfile"), new LuaIOLib_delegate("io_tmpfile")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("type"), new LuaIOLib_delegate("io_type")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("write"), new LuaIOLib_delegate("io_write")),
		new LuaAuxLib.luaL_Reg(null, null)
	];

	const flib: LuaAuxLib.luaL_Reg[] = [
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("close"), new LuaIOLib_delegate("io_close")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("flush"), new LuaIOLib_delegate("f_flush")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("lines"), new LuaIOLib_delegate("f_lines")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("read"), new LuaIOLib_delegate("f_read")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("seek"), new LuaIOLib_delegate("f_seek")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("setvbuf"), new LuaIOLib_delegate("f_setvbuf")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("write"), new LuaIOLib_delegate("f_write")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("__gc"), new LuaIOLib_delegate("io_gc")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("__tostring"), new LuaIOLib_delegate("io_tostring")),
		new LuaAuxLib.luaL_Reg(null, null)
	];

	function createmeta(L: LuaState.lua_State): void {
		LuaAuxLib.luaL_newmetatable(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_FILEHANDLE)); // create metatable for file files
		LuaAPI.lua_pushvalue(L, -1); // push metatable
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("__index")); // metatable.__index = metatable
		LuaAuxLib.luaL_register(L, null, flib); // file methods
	}

	function createstdfile(L: LuaState.lua_State, f: StreamProxy, k: number, fname: CLib.CharPtr): void {
		newfile(L).file = f;
		if (k > 0) {
			LuaAPI.lua_pushvalue(L, -1);
			LuaAPI.lua_rawseti(L, Lua.LUA_ENVIRONINDEX, k);
		}
		LuaAPI.lua_pushvalue(L, -2); // copy environment
		LuaAPI.lua_setfenv(L, -2); // set it
		LuaAPI.lua_setfield(L, -3, fname);
	}

	function newfenv(L: LuaState.lua_State, cls: Lua.lua_CFunction): void {
		LuaAPI.lua_createtable(L, 0, 1);
		Lua.lua_pushcfunction(L, cls);
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("__close"));
	}

	export function luaopen_io(L: LuaState.lua_State): number {
		createmeta(L);
		// create (private) environment (with fields IO_INPUT, IO_OUTPUT, __close)
		newfenv(L, new LuaIOLib_delegate("io_fclose"));
		LuaAPI.lua_replace(L, Lua.LUA_ENVIRONINDEX);
		// open library
		LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_IOLIBNAME), iolib);
		// create (and set) default files
		newfenv(L, new LuaIOLib_delegate("io_noclose")); // close function for default files
		createstdfile(L, CLib.stdin, IO_INPUT, CLib.CharPtr.toCharPtr("stdin"));
		createstdfile(L, CLib.stdout, IO_OUTPUT, CLib.CharPtr.toCharPtr("stdout"));
		createstdfile(L, CLib.stderr, 0, CLib.CharPtr.toCharPtr("stderr"));
		Lua.lua_pop(L, 1); // pop environment for default files
		LuaAPI.lua_getfield(L, -1, CLib.CharPtr.toCharPtr("popen"));
		newfenv(L, new LuaIOLib_delegate("io_pclose")); // create environment for 'popen'
		LuaAPI.lua_setfenv(L, -2); // set fenv for 'popen'
		Lua.lua_pop(L, 1); // pop 'popen'
		return 1;
	}
}
