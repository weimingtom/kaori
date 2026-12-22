// Java Lua.java
namespace Lua {
	export const LUA_VERSION = "Lua 5.1";
	export const LUA_RELEASE = "Lua 5.1.4";
	export const LUA_VERSION_NUM = 501;
	export const LUA_COPYRIGHT = "Copyright (C) 1994-2008 Lua.org, PUC-Rio";
	export const LUA_AUTHORS = "R. Ierusalimschy, L. H. de Figueiredo & W. Celes";

	// mark for precompiled code (`<esc>Lua')
	export const LUA_SIGNATURE = "\u001bLua";

	// option for multiple returns in `lua_pcall' and `lua_call'
	export const LUA_MULTRET = (-1);

	// pseudo-indices
	export const LUA_REGISTRYINDEX = (-10000);
	export const LUA_ENVIRONINDEX = (-10001);
	export const LUA_GLOBALSINDEX = (-10002);
	export function lua_upvalueindex(i: number): number {
		return LUA_GLOBALSINDEX - i;
	}

	// thread status; 0 is OK
	export const LUA_YIELD = 1;
	export const LUA_ERRRUN = 2;
	export const LUA_ERRSYNTAX = 3;
	export const LUA_ERRMEM = 4;
	export const LUA_ERRERR = 5;

	export interface lua_CFunction {
		exec(L: LuaState.lua_State): number;
	}

	export interface lua_Reader {
		exec(L: LuaState.lua_State, ud: any, sz: number[]): CLib.CharPtr;
	}

	// functions that read/write blocks when loading/dumping Lua chunks
	export interface lua_Writer {
		exec(L: LuaState.lua_State, p: CLib.CharPtr, sz: number, ud: any): number;
	}

	export interface lua_Alloc {
		exec(t: ClassType): any;
	}

	// basic types
	export const LUA_TNONE = -1;

	export const LUA_TNIL = 0;
	export const LUA_TBOOLEAN = 1;
	export const LUA_TLIGHTUSERDATA = 2;
	export const LUA_TNUMBER = 3;
	export const LUA_TSTRING = 4;
	export const LUA_TTABLE = 5;
	export const LUA_TFUNCTION = 6;
	export const LUA_TUSERDATA = 7;
	export const LUA_TTHREAD = 8;

	// minimum Lua stack available to a C function
	export const LUA_MINSTACK = 20;

	// garbage-collection function and options
	export const LUA_GCSTOP = 0;
	export const LUA_GCRESTART = 1;
	export const LUA_GCCOLLECT = 2;
	export const LUA_GCCOUNT = 3;
	export const LUA_GCCOUNTB = 4;
	export const LUA_GCSTEP = 5;
	export const LUA_GCSETPAUSE = 6;
	export const LUA_GCSETSTEPMUL = 7;

	// some useful macros
	export function lua_pop(L: LuaState.lua_State, n: number): void {
		LuaAPI.lua_settop(L, -(n) - 1);
	}

	export function lua_newtable(L: LuaState.lua_State): void {
		LuaAPI.lua_createtable(L, 0, 0);
	}

	export function lua_register(L: LuaState.lua_State, n: CLib.CharPtr, f: lua_CFunction): void {
		lua_pushcfunction(L, f);
		lua_setglobal(L, n);
	}

	export function lua_pushcfunction(L: LuaState.lua_State, f: lua_CFunction): void {
		LuaAPI.lua_pushcclosure(L, f, 0);
	}

	export function lua_strlen(L: LuaState.lua_State, i: number): number {
		return LuaAPI.lua_objlen(L, i);
	}

	export function lua_isfunction(L: LuaState.lua_State, n: number): boolean {
		return LuaAPI.lua_type(L, n) === LUA_TFUNCTION;
	}

	export function lua_istable(L: LuaState.lua_State, n: number): boolean {
		return LuaAPI.lua_type(L, n) === LUA_TTABLE;
	}

	export function lua_islightuserdata(L: LuaState.lua_State, n: number): boolean {
		return LuaAPI.lua_type(L, n) === LUA_TLIGHTUSERDATA;
	}

	export function lua_isnil(L: LuaState.lua_State, n: number): boolean {
		return LuaAPI.lua_type(L, n) === LUA_TNIL;
	}

	export function lua_isboolean(L: LuaState.lua_State, n: number): boolean {
		return LuaAPI.lua_type(L, n) === LUA_TBOOLEAN;
	}

	export function lua_isthread(L: LuaState.lua_State, n: number): boolean {
		return LuaAPI.lua_type(L, n) === LUA_TTHREAD;
	}

	export function lua_isnone(L: LuaState.lua_State, n: number): boolean {
		return LuaAPI.lua_type(L, n) === LUA_TNONE;
	}

	export function lua_isnoneornil(L: LuaState.lua_State, n: number): boolean {
		return LuaAPI.lua_type(L, Conv.toInt(n)) <= 0;
	}

	export function lua_pushliteral(L: LuaState.lua_State, s: CLib.CharPtr): void {
		//TODO: Implement use using lua_pushlstring instead of lua_pushstring
		//lua_pushlstring(L, "" s, (sizeof(s)/GetUnmanagedSize(typeof(char)))-1)
		LuaAPI.lua_pushstring(L, s);
	}

	export function lua_setglobal(L: LuaState.lua_State, s: CLib.CharPtr): void {
		LuaAPI.lua_setfield(L, LUA_GLOBALSINDEX, s);
	}

	export function lua_getglobal(L: LuaState.lua_State, s: CLib.CharPtr): void {
		LuaAPI.lua_getfield(L, LUA_GLOBALSINDEX, s);
	}

	export function lua_tostring(L: LuaState.lua_State, i: number): CLib.CharPtr {
		const blah = [0]; //uint
		return LuaAPI.lua_tolstring(L, i, blah);
	}

	////#define lua_open()	luaL_newstate()
	export function lua_open(): LuaState.lua_State {
		return LuaAuxLib.luaL_newstate();
	}

	////#define lua_getregistry(L)	lua_pushvalue(L, LUA_REGISTRYINDEX)
	export function lua_getregistry(L: LuaState.lua_State): void {
		LuaAPI.lua_pushvalue(L, LUA_REGISTRYINDEX);
	}

	////#define lua_getgccount(L)	lua_gc(L, LUA_GCCOUNT, 0)
	export function lua_getgccount(L: LuaState.lua_State): number {
		return LuaAPI.lua_gc(L, LUA_GCCOUNT, 0);
	}

	// Event codes
	export const LUA_HOOKCALL = 0;
	export const LUA_HOOKRET = 1;
	export const LUA_HOOKLINE = 2;
	export const LUA_HOOKCOUNT = 3;
	export const LUA_HOOKTAILRET = 4;

	// Event masks
	export const LUA_MASKCALL = (1 << LUA_HOOKCALL);
	export const LUA_MASKRET = (1 << LUA_HOOKRET);
	export const LUA_MASKLINE = (1 << LUA_HOOKLINE);
	export const LUA_MASKCOUNT = (1 << LUA_HOOKCOUNT);

	/* Functions to be called by the debuger in specific events */
	export interface lua_Hook {
		exec(L: LuaState.lua_State, ar: Lua.lua_Debug): void;
	}

	export class lua_Debug {
		event_: number = 0;
		name: CLib.CharPtr = null; /* (n) */
		namewhat: CLib.CharPtr = null; /* (n) `global', `local', `field', `method' */
		what: CLib.CharPtr = null; /* (S) `Lua', `C', `main', `tail' */
		source: CLib.CharPtr = null; /* (S) */
		currentline: number = 0; /* (l) */
		nups: number = 0; /* (u) number of upvalues */
		linedefined: number = 0; /* (S) */
		lastlinedefined: number = 0; /* (S) */
		short_src: CLib.CharPtr = CLib.CharPtr.toCharPtr(Conv.newChars(LuaConf.LUA_IDSIZE)); /* (S) */
		/* private part */
		i_ci: number = 0; /* active function */
	}
}
