// Java LuaLoadLib.java
//
// ** $Id: loadlib.c,v 1.52.1.3 2008/08/06 13:29:28 roberto Exp $
// ** Dynamic library loader for Lua
// ** See Copyright Notice in lua.h
// **
// ** This module contains an implementation of loadlib for Unix systems
// ** that have dlfcn, an implementation for Darwin (Mac OS X), an
// ** implementation for Windows, and a stub for other systems.
//
namespace LuaLoadLib {
	// prefix for open functions in C libraries
	export const LUA_POF = "luaopen_";

	// separator for open functions in C libraries
	export const LUA_OFSEP = "_";

	export const LIBPREFIX = "LOADLIB: ";

	export const POF = LUA_POF;
	export const LIB_FAIL = "open";

	// error codes for ll_loadfunc
	export const ERRLIB = 1;
	export const ERRFUNC = 2;

	export function setprogdir(L: LuaState.lua_State): void {
		const buff = CLib.CharPtr.toCharPtr(StreamProxy.GetCurrentDirectory());
		LuaAuxLib.luaL_gsub(L, Lua.lua_tostring(L, -1), CLib.CharPtr.toCharPtr(LuaConf.LUA_EXECDIR), buff);
		LuaAPI.lua_remove(L, -2); // remove original string
	}

	///#else
	//
	// ** {======================================================
	// ** Fallback for other systems
	// ** =======================================================

	///#undef LIB_FAIL
	///#define LIB_FAIL	"absent"

	export const DLMSG = "dynamic libraries not enabled; check your Lua installation";

	export function ll_unloadlib(lib: any): void {
		//(void)lib;  /* to avoid warnings */
	}

	export function ll_load(L: LuaState.lua_State, path: CLib.CharPtr): any {
		//(void)path;  /* to avoid warnings */
		Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr(DLMSG));
		return null;
	}

	export function ll_sym(L: LuaState.lua_State, lib: any, sym: CLib.CharPtr): Lua.lua_CFunction {
		//(void)lib; (void)sym;  /* to avoid warnings */
		Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr(DLMSG));
		return null;
	}

	// }======================================================
	///#endif

	function ll_register(L: LuaState.lua_State, path: CLib.CharPtr): any {
		// todo: the whole usage of plib here is wrong, fix it - mjf
		//void **plib;
		let plib: any = null;
		LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s%s"), LIBPREFIX, path);
		LuaAPI.lua_gettable(L, Lua.LUA_REGISTRYINDEX); // check library in registry?
		if (!Lua.lua_isnil(L, -1)) { // is there an entry?
			plib = LuaAPI.lua_touserdata(L, -1);
		}
		else {
			// no entry yet; create one
			Lua.lua_pop(L, 1);
			//plib = lua_newuserdata(L, (uint)Marshal.SizeOf(plib));
			//plib[0] = null;
			LuaAuxLib.luaL_getmetatable(L, CLib.CharPtr.toCharPtr("_LOADLIB"));
			LuaAPI.lua_setmetatable(L, -2);
			LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s%s"), LIBPREFIX, path);
			LuaAPI.lua_pushvalue(L, -2);
			LuaAPI.lua_settable(L, Lua.LUA_REGISTRYINDEX);
		}
		return plib;
	}

	//
	// ** __gc tag method: calls library's `ll_unloadlib' function with the lib
	// ** handle
	//
	function gctm(L: LuaState.lua_State): number {
		let lib: any = LuaAuxLib.luaL_checkudata(L, 1, CLib.CharPtr.toCharPtr("_LOADLIB"));
		if (lib !== null) {
			ll_unloadlib(lib);
		}
		lib = null; // mark library as closed
		return 0;
	}

	function ll_loadfunc(L: LuaState.lua_State, path: CLib.CharPtr, sym: CLib.CharPtr): number {
		let reg: any = ll_register(L, path);
		if (reg === null) {
			reg = ll_load(L, path);
		}
		if (reg === null) {
			return ERRLIB; // unable to load library
		}
		else {
			const f: Lua.lua_CFunction = ll_sym(L, reg, sym);
			if (f === null) {
				return ERRFUNC; // unable to find function
			}
			Lua.lua_pushcfunction(L, f);
			return 0; // return function
		}
	}

	function ll_loadlib(L: LuaState.lua_State): number {
		const path = LuaAuxLib.luaL_checkstring(L, 1);
		const init = LuaAuxLib.luaL_checkstring(L, 2);
		const stat = ll_loadfunc(L, path, init);
		if (stat === 0) { // no errors?
			return 1; // return the loaded function
		}
		else { // error; error message is on stack top
			LuaAPI.lua_pushnil(L);
			LuaAPI.lua_insert(L, -2);
			LuaAPI.lua_pushstring(L, (stat === ERRLIB) ? CLib.CharPtr.toCharPtr(LIB_FAIL) : CLib.CharPtr.toCharPtr("init"));
			return 3; // return nil, error message, and where
		}
	}

	//
	// ** {======================================================
	// ** 'require' function
	// ** =======================================================

	function readable(filename: CLib.CharPtr): number {
		const f: StreamProxy = CLib.fopen(filename, CLib.CharPtr.toCharPtr("r")); // try to open file
		if (f === null) { // open failed
			return 0;
		}
		CLib.fclose(f);
		return 1;
	}

	function pushnexttemplate(L: LuaState.lua_State, path: CLib.CharPtr): CLib.CharPtr {
		let l: CLib.CharPtr;
		while (path.get(0) === LuaConf.LUA_PATHSEP.charCodeAt(0)) {
			path = path.next(); // skip separators
		}
		if (path.get(0) === 0) {
			return null; // no more templates
		}
		l = CLib.strchr(path, LuaConf.LUA_PATHSEP.charCodeAt(0)); // find next separator
		if (CLib.CharPtr.isEqual(l, null)) {
			l = CLib.CharPtr.plus(path, CLib.strlen(path));
		}
		LuaAPI.lua_pushlstring(L, path, CLib.CharPtr.minus(l, path)); // template  - (uint)
		return l;
	}

	function findfile(L: LuaState.lua_State, name: CLib.CharPtr, pname: CLib.CharPtr): CLib.CharPtr {
		let path: CLib.CharPtr;
		name = LuaAuxLib.luaL_gsub(L, name, CLib.CharPtr.toCharPtr("."), CLib.CharPtr.toCharPtr(LuaConf.LUA_DIRSEP));
		LuaAPI.lua_getfield(L, Lua.LUA_ENVIRONINDEX, pname);
		path = Lua.lua_tostring(L, -1);
		if (CLib.CharPtr.isEqual(path, null)) {
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("package.%s") + " must be a string"), pname);
		}
		Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("")); // error accumulator
		while (CLib.CharPtr.isNotEqual((path = pushnexttemplate(L, path)), null)) {
			let filename: CLib.CharPtr;
			filename = LuaAuxLib.luaL_gsub(L, Lua.lua_tostring(L, -1), CLib.CharPtr.toCharPtr(LuaConf.LUA_PATH_MARK), name);
			LuaAPI.lua_remove(L, -2); // remove path template
			if (readable(filename) !== 0) { // does file exist and is readable?
				return filename; // return that file name
			}
			LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("\n\tno file " + LuaConf.getLUA_QS()), filename);
			LuaAPI.lua_remove(L, -2); // remove file name
			LuaAPI.lua_concat(L, 2); // add entry to possible error message
		}
		return null; // not found
	}

	function loaderror(L: LuaState.lua_State, filename: CLib.CharPtr): void {
		LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("error loading module " + LuaConf.getLUA_QS() + " from file " + LuaConf.getLUA_QS() + ":\n\t%s"), Lua.lua_tostring(L, 1), filename, Lua.lua_tostring(L, -1));
	}

	function loader_Lua(L: LuaState.lua_State): number {
		let filename: CLib.CharPtr;
		const name = LuaAuxLib.luaL_checkstring(L, 1);
		filename = findfile(L, name, CLib.CharPtr.toCharPtr("path"));
		if (CLib.CharPtr.isEqual(filename, null)) {
			return 1; // library not found in this path
		}
		if (LuaAuxLib.luaL_loadfile(L, filename) !== 0) {
			loaderror(L, filename);
		}
		return 1; // library loaded successfully
	}

	function mkfuncname(L: LuaState.lua_State, modname: CLib.CharPtr): CLib.CharPtr {
		let funcname: CLib.CharPtr;
		const mark = CLib.strchr(modname, LuaConf.LUA_IGMARK.charCodeAt(0));
		if (CLib.CharPtr.isNotEqual(mark, null)) {
			modname = CLib.CharPtr.plus(mark, 1);
		}
		funcname = LuaAuxLib.luaL_gsub(L, modname, CLib.CharPtr.toCharPtr("."), CLib.CharPtr.toCharPtr(LUA_OFSEP));
		funcname = LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr(POF + "%s"), funcname);
		LuaAPI.lua_remove(L, -2); // remove 'gsub' result
		return funcname;
	}

	function loader_C(L: LuaState.lua_State): number {
		let funcname: CLib.CharPtr;
		const name = LuaAuxLib.luaL_checkstring(L, 1);
		const filename = findfile(L, name, CLib.CharPtr.toCharPtr("cpath"));
		if (CLib.CharPtr.isEqual(filename, null)) {
			return 1; // library not found in this path
		}
		funcname = mkfuncname(L, name);
		if (ll_loadfunc(L, filename, funcname) !== 0) {
			loaderror(L, filename);
		}
		return 1; // library loaded successfully
	}

	function loader_Croot(L: LuaState.lua_State): number {
		let funcname: CLib.CharPtr;
		let filename: CLib.CharPtr;
		const name = LuaAuxLib.luaL_checkstring(L, 1);
		const p = CLib.strchr(name, 46); // '.'
		let stat: number;
		if (CLib.CharPtr.isEqual(p, null)) {
			return 0; // is root
		}
		LuaAPI.lua_pushlstring(L, name, CLib.CharPtr.minus(p, name)); //(uint)
		filename = findfile(L, Lua.lua_tostring(L, -1), CLib.CharPtr.toCharPtr("cpath"));
		if (CLib.CharPtr.isEqual(filename, null)) {
			return 1; // root not found
		}
		funcname = mkfuncname(L, name);
		if ((stat = ll_loadfunc(L, filename, funcname)) !== 0) {
			if (stat !== ERRFUNC) {
				loaderror(L, filename); // real error
			}
			LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("\n\tno module " + LuaConf.getLUA_QS() + " in file " + LuaConf.getLUA_QS()), name, filename);
			return 1; // function not found
		}
		return 1;
	}

	function loader_preload(L: LuaState.lua_State): number {
		const name = LuaAuxLib.luaL_checkstring(L, 1);
		LuaAPI.lua_getfield(L, Lua.LUA_ENVIRONINDEX, CLib.CharPtr.toCharPtr("preload"));
		if (!Lua.lua_istable(L, -1)) {
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("package.preload") + " must be a table"));
		}
		LuaAPI.lua_getfield(L, -1, name);
		if (Lua.lua_isnil(L, -1)) { // not found?
			LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("\n\tno field package.preload['%s']"), name);
		}
		return 1;
	}

	export let sentinel: any = {};

	export function ll_require(L: LuaState.lua_State): number {
		const name = LuaAuxLib.luaL_checkstring(L, 1);
		let i: number;
		LuaAPI.lua_settop(L, 1); // _LOADED table will be at index 2
		LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, CLib.CharPtr.toCharPtr("_LOADED"));
		LuaAPI.lua_getfield(L, 2, name);
		if (LuaAPI.lua_toboolean(L, -1) !== 0) {
			// is it there?
			if (LuaAPI.lua_touserdata(L, -1) === sentinel) { // check loops
				LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("loop or previous error loading module " + LuaConf.getLUA_QS()), name);
			}
			return 1; // package is already loaded
		}
		// else must load it; iterate over available loaders
		LuaAPI.lua_getfield(L, Lua.LUA_ENVIRONINDEX, CLib.CharPtr.toCharPtr("loaders"));
		if (!Lua.lua_istable(L, -1)) {
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("package.loaders") + " must be a table"));
		}
		Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("")); // error message accumulator
		for (i = 1; ; i++) {
			LuaAPI.lua_rawgeti(L, -2, i); // get a loader
			if (Lua.lua_isnil(L, -1)) {
				LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("module " + LuaConf.getLUA_QS() + " not found:%s"), name, Lua.lua_tostring(L, -2));
			}
			LuaAPI.lua_pushstring(L, name);
			LuaAPI.lua_call(L, 1, 1); // call it
			if (Lua.lua_isfunction(L, -1)) { // did it find module?
				break; // module loaded successfully
			}
			else if (LuaAPI.lua_isstring(L, -1) !== 0) { // loader returned error message?
				LuaAPI.lua_concat(L, 2); // accumulate it
			}
			else {
				Lua.lua_pop(L, 1);
			}
		}
		LuaAPI.lua_pushlightuserdata(L, sentinel);
		LuaAPI.lua_setfield(L, 2, name); // _LOADED[name] = sentinel
		LuaAPI.lua_pushstring(L, name); // pass name as argument to module
		LuaAPI.lua_call(L, 1, 1); // run loaded module
		if (!Lua.lua_isnil(L, -1)) { // non-nil return?
			LuaAPI.lua_setfield(L, 2, name); // _LOADED[name] = returned value
		}
		LuaAPI.lua_getfield(L, 2, name);
		if (LuaAPI.lua_touserdata(L, -1) === sentinel) {
			// module did not set a value?
			LuaAPI.lua_pushboolean(L, 1); // use true as result
			LuaAPI.lua_pushvalue(L, -1); // extra copy to be returned
			LuaAPI.lua_setfield(L, 2, name); // _LOADED[name] = true
		}
		return 1;
	}

	// }======================================================

	//
	// ** {======================================================
	// ** 'module' function
	// ** =======================================================

	function setfenv(L: LuaState.lua_State): void {
		const ar = new Lua.lua_Debug();
		if (LuaDebug.lua_getstack(L, 1, ar) === 0 || LuaDebug.lua_getinfo(L, CLib.CharPtr.toCharPtr("f"), ar) === 0 || LuaAPI.lua_iscfunction(L, -1)) { // get calling function
			LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("module") + " not called from a Lua function"));
		}
		LuaAPI.lua_pushvalue(L, -2);
		LuaAPI.lua_setfenv(L, -2);
		Lua.lua_pop(L, 1);
	}

	function dooptions(L: LuaState.lua_State, n: number): void {
		let i: number;
		for (i = 2; i <= n; i++) {
			LuaAPI.lua_pushvalue(L, i); // get option (a function)
			LuaAPI.lua_pushvalue(L, -2); // module
			LuaAPI.lua_call(L, 1, 0);
		}
	}

	function modinit(L: LuaState.lua_State, modname: CLib.CharPtr): void {
		let dot: CLib.CharPtr;
		LuaAPI.lua_pushvalue(L, -1);
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("_M")); // module._M = module
		LuaAPI.lua_pushstring(L, modname);
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("_NAME"));
		dot = CLib.strrchr(modname, 46); // look for last dot in module name
		if (CLib.CharPtr.isEqual(dot, null)) {
			dot = modname;
		}
		else {
			dot = dot.next();
		}
		// set _PACKAGE as package name (full module name minus last part)
		LuaAPI.lua_pushlstring(L, modname, CLib.CharPtr.minus(dot, modname)); //(uint)
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("_PACKAGE"));
	}

	function ll_module(L: LuaState.lua_State): number {
		const modname = LuaAuxLib.luaL_checkstring(L, 1);
		const loaded = LuaAPI.lua_gettop(L) + 1; // index of _LOADED table
		LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, CLib.CharPtr.toCharPtr("_LOADED"));
		LuaAPI.lua_getfield(L, loaded, modname); // get _LOADED[modname]
		if (!Lua.lua_istable(L, -1)) {
			// not found?
			Lua.lua_pop(L, 1); // remove previous result
			// try global variable (and create one if it does not exist)
			if (CLib.CharPtr.isNotEqual(LuaAuxLib.luaL_findtable(L, Lua.LUA_GLOBALSINDEX, modname, 1), null)) {
				return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("name conflict for module " + LuaConf.getLUA_QS()), modname);
			}
			LuaAPI.lua_pushvalue(L, -1);
			LuaAPI.lua_setfield(L, loaded, modname); // _LOADED[modname] = new table
		}
		// check whether table already has a _NAME field
		LuaAPI.lua_getfield(L, -1, CLib.CharPtr.toCharPtr("_NAME"));
		if (!Lua.lua_isnil(L, -1)) { // is table an initialized module?
			Lua.lua_pop(L, 1);
		}
		else {
			// no; initialize it
			Lua.lua_pop(L, 1);
			modinit(L, modname);
		}
		LuaAPI.lua_pushvalue(L, -1);
		setfenv(L);
		dooptions(L, loaded - 1);
		return 0;
	}

	function ll_seeall(L: LuaState.lua_State): number {
		LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
		if (LuaAPI.lua_getmetatable(L, 1) === 0) {
			LuaAPI.lua_createtable(L, 0, 1); // create new metatable
			LuaAPI.lua_pushvalue(L, -1);
			LuaAPI.lua_setmetatable(L, 1);
		}
		LuaAPI.lua_pushvalue(L, Lua.LUA_GLOBALSINDEX);
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("__index")); // mt.__index = _G
		return 0;
	}

	// }======================================================

	// auxiliary mark (for internal use)
	export const AUXMARK = String.fromCharCode(1);

	function setpath(L: LuaState.lua_State, fieldname: CLib.CharPtr, envname: CLib.CharPtr, def: CLib.CharPtr): void {
		let path = CLib.getenv(envname);
		if (CLib.CharPtr.isEqual(path, null)) { // no environment variable?
			LuaAPI.lua_pushstring(L, def); // use default
		}
		else {
			// replace ";;" by ";AUXMARK;" and then AUXMARK by default path
			path = LuaAuxLib.luaL_gsub(L, path, CLib.CharPtr.toCharPtr(LuaConf.LUA_PATHSEP + LuaConf.LUA_PATHSEP), CLib.CharPtr.toCharPtr(LuaConf.LUA_PATHSEP + AUXMARK + LuaConf.LUA_PATHSEP));
			LuaAuxLib.luaL_gsub(L, path, CLib.CharPtr.toCharPtr(AUXMARK), def);
			LuaAPI.lua_remove(L, -2);
		}
		setprogdir(L);
		LuaAPI.lua_setfield(L, -2, fieldname);
	}

	//
	// The delegate class is declared before the static arrays (`pk_funcs`,
	// `ll_funcs`, `loaders`) because those arrays construct it at
	// namespace-initialisation time.  Its methods may call the functions
	// above; function declarations are hoisted inside the namespace.
	//
	export class LuaLoadLib_delegate implements Lua.lua_CFunction {
		private name: string;

		constructor(name: string) {
			this.name = name;
		}

		public exec(L: LuaState.lua_State): number {
			if (("ll_loadlib") === this.name) {
				return ll_loadlib(L);
			}
			else if (("ll_seeall") === this.name) {
				return ll_seeall(L);
			}
			else if (("ll_module") === this.name) {
				return ll_module(L);
			}
			else if (("ll_require") === this.name) {
				return ll_require(L);
			}
			else if (("loader_preload") === this.name) {
				return loader_preload(L);
			}
			else if (("loader_Lua") === this.name) {
				return loader_Lua(L);
			}
			else if (("loader_C") === this.name) {
				return loader_C(L);
			}
			else if (("loader_Croot") === this.name) {
				return loader_Croot(L);
			}
			else if (("gctm") === this.name) {
				return gctm(L);
			}
			else {
				return 0;
			}
		}
	}

	const pk_funcs: LuaAuxLib.luaL_Reg[] = [
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("loadlib"), new LuaLoadLib_delegate("ll_loadlib")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("seeall"), new LuaLoadLib_delegate("ll_seeall")),
		new LuaAuxLib.luaL_Reg(null, null)
	];

	const ll_funcs: LuaAuxLib.luaL_Reg[] = [
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("module"), new LuaLoadLib_delegate("ll_module")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("require"), new LuaLoadLib_delegate("ll_require")),
		new LuaAuxLib.luaL_Reg(null, null)
	];

	export const loaders: Lua.lua_CFunction[] = [new LuaLoadLib_delegate("loader_preload"), new LuaLoadLib_delegate("loader_Lua"), new LuaLoadLib_delegate("loader_C"), new LuaLoadLib_delegate("loader_Croot"), null];

	export function luaopen_package(L: LuaState.lua_State): number {
		let i: number;
		// create new type _LOADLIB
		LuaAuxLib.luaL_newmetatable(L, CLib.CharPtr.toCharPtr("_LOADLIB"));
		Lua.lua_pushcfunction(L, new LuaLoadLib_delegate("gctm"));
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("__gc"));
		// create `package' table
		LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_LOADLIBNAME), pk_funcs);
		///#if LUA_COMPAT_LOADLIB
		//			lua_getfield(L, -1, "loadlib");
		//			lua_setfield(L, LUA_GLOBALSINDEX, "loadlib");
		///#endif
		LuaAPI.lua_pushvalue(L, -1);
		LuaAPI.lua_replace(L, Lua.LUA_ENVIRONINDEX);
		// create `loaders' table
		LuaAPI.lua_createtable(L, 0, loaders.length - 1);
		// fill it with pre-defined loaders
		for (i = 0; loaders[i] !== null; i++) {
			Lua.lua_pushcfunction(L, loaders[i]);
			LuaAPI.lua_rawseti(L, -2, i + 1);
		}
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("loaders")); // put it in field `loaders'
		setpath(L, CLib.CharPtr.toCharPtr("path"), CLib.CharPtr.toCharPtr(LuaConf.LUA_PATH), CLib.CharPtr.toCharPtr(LuaConf.LUA_PATH_DEFAULT)); // set field `path'
		setpath(L, CLib.CharPtr.toCharPtr("cpath"), CLib.CharPtr.toCharPtr(LuaConf.LUA_CPATH), CLib.CharPtr.toCharPtr(LuaConf.LUA_CPATH_DEFAULT)); // set field `cpath'
		// store config information
		Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_DIRSEP + "\n" + LuaConf.LUA_PATHSEP + "\n" + LuaConf.LUA_PATH_MARK + "\n" + LuaConf.LUA_EXECDIR + "\n" + LuaConf.LUA_IGMARK));
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("config"));
		// set field `loaded'
		LuaAuxLib.luaL_findtable(L, Lua.LUA_REGISTRYINDEX, CLib.CharPtr.toCharPtr("_LOADED"), 2);
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("loaded"));
		// set field `preload'
		Lua.lua_newtable(L);
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("preload"));
		LuaAPI.lua_pushvalue(L, Lua.LUA_GLOBALSINDEX);
		LuaAuxLib.luaL_register(L, null, ll_funcs); // open lib into global table
		Lua.lua_pop(L, 1);
		return 1; // return 'package' table
	}
}
