// Java LuaConf.java
//
// ** $Id: luaconf.h,v 1.82.1.7 2008/02/11 16:25:08 roberto Exp $
// ** Configuration file for Lua
// ** See Copyright Notice in lua.h
namespace LuaConf {
	export const CATCH_EXCEPTIONS = false;

	// Names of the environment variables that Lua checks to set its paths.
	export const LUA_PATH = "LUA_PATH";
	export const LUA_CPATH = "LUA_CPATH";
	export const LUA_INIT = "LUA_INIT";

	// Default paths used to look for Lua libraries and C libraries (Windows build).
	export const LUA_LDIR = "!\\lua\\";
	export const LUA_CDIR = "!\\";
	export const LUA_PATH_DEFAULT = ".\\?.lua;" + LUA_LDIR + "?.lua;" + LUA_LDIR + "?\\init.lua;" + LUA_CDIR + "?.lua;" + LUA_CDIR + "?\\init.lua";
	export const LUA_CPATH_DEFAULT = ".\\?.dll;" + LUA_CDIR + "?.dll;" + LUA_CDIR + "loadall.dll";

	// Directory separator (for submodules).
	export const LUA_DIRSEP = "\\";

	// Character that separates templates in a path, and marks used in templates.
	export const LUA_PATHSEP = ";";
	export const LUA_PATH_MARK = "?";
	export const LUA_EXECDIR = "!";
	export const LUA_IGMARK = "-";

	// LUA_QL describes how error messages quote program elements.
	export function LUA_QL(x: string): CLib.CharPtr {
		return CLib.CharPtr.toCharPtr("'" + x + "'");
	}

	export function getLUA_QS(): CLib.CharPtr {
		return LUA_QL("%s");
	}

	// Maximum size for the description of the source of a function.
	export const LUA_IDSIZE = 60;

	// Detects whether the standard input is a 'tty'.
	export function lua_stdin_is_tty(): number {
		return 1;
	} // assume stdin is a tty

	// Default prompts used by stand-alone Lua.
	export const LUA_PROMPT = "> ";
	export const LUA_PROMPT2 = ">> ";

	// Default name for the stand-alone Lua program.
	export const LUA_PROGNAME = "lua";

	// Maximum length for an input line in the stand-alone interpreter.
	export const LUA_MAXINPUT = 512;

	// Show a prompt and then read a line from the standard input.
	export function lua_readline(L: LuaState.lua_State, b: CLib.CharPtr, p: CLib.CharPtr): boolean {
		CLib.fputs(p, CLib.stdout);
		CLib.fflush(CLib.stdout); // show prompt
		return (CLib.CharPtr.isNotEqual(CLib.fgets(b, CLib.stdin), null)); // get line
	}

	// Save a read line in a "history".
	export function lua_saveline(L: LuaState.lua_State, idx: number): void {

	}

	// Free a line read by lua_readline.
	export function lua_freeline(L: LuaState.lua_State, b: CLib.CharPtr): void {

	}

	// Default pause between garbage-collector cycles (percentage).
	export const LUAI_GCPAUSE = 200; // 200% (wait memory to double before next GC)

	// Default speed of garbage collection relative to memory allocation (percentage).
	export const LUAI_GCMUL = 200; // GC runs 'twice the speed' of memory allocation

	// The assert macro used by the Lua-C API.
	export function luai_apicheck(L: LuaState.lua_State, o: boolean): void;
	export function luai_apicheck(L: LuaState.lua_State, o: number): void;
	export function luai_apicheck(L: LuaState.lua_State, o: any): void {

	}

	// Number of bits in an int.
	export const LUAI_BITSINT = 32;

	// Limit on the number of nested calls.
	export const LUAI_MAXCALLS = 20000;

	// Limit on the number of Lua stack slots that a C function can use.
	export const LUAI_MAXCSTACK = 8000;

	// Maximum depth for nested C calls (short) and syntactical nested non-terminals.
	export const LUAI_MAXCCALLS = 200;

	// Maximum number of local variables per function (must be smaller than 250).
	export const LUAI_MAXVARS = 200;

	// Maximum number of upvalues per function (must be smaller than 250).
	export const LUAI_MAXUPVALUES = 60;

	// Buffer size used by the lauxlib buffer system.
	export const LUAL_BUFFERSIZE = 1024; // BUFSIZ; todo: check this - mjf

	// LUA_NUMBER is the type of numbers in Lua.
	export const LUA_NUMBER_SCAN = "%lf";
	export const LUA_NUMBER_FMT = "%.14g";

	// Converts a number to a string.
	export function lua_number2str(n: number): CLib.CharPtr {
		// Lua 5.1 formats numbers with LUA_NUMBER_FMT ("%.14g").
		return CLib.CharPtr.toCharPtr(Tools.sprintf(LuaConf.LUA_NUMBER_FMT, n));
	}

	// Maximum size of the number-to-string conversion.
	export const LUAI_MAXNUMBER2STR = 32; // 16 digits, sign, point, and \0

	const number_chars = "0123456789+-eE.";

	// Converts a string to a number.
	export function lua_str2number(s: CLib.CharPtr, end: CLib.CharPtr[]): number { //out
		end[0] = new CLib.CharPtr(s.chars, s.index);
		let str = "";
		while (end[0].get(0) === 32) {
			end[0] = end[0].next();
		}
		while (number_chars.indexOf(String.fromCharCode(end[0].get(0))) >= 0) {
			str += String.fromCharCode(end[0].get(0));
			end[0] = end[0].next();
		}

		const isSuccess: boolean[] = new Array<boolean>(1).fill(false);
		const result: number = ClassType.ConvertToDouble(str, isSuccess);
		if (isSuccess[0] === false) {
			end[0] = new CLib.CharPtr(s.chars, s.index);
		}
		return result;
	}

	// The luai_num* macros define the primitive operations over numbers.
	export interface op_delegate {
		/*lua_Number*/
		/*lua_Number*/
		/*lua_Number*/
		exec(a: number, b: number): number;
	}

	export function luai_numadd(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
		return ((a) + (b));
	}

	export class luai_numadd_delegate implements op_delegate {
		exec(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
			return luai_numadd(a, b);
		}
	}

	export function luai_numsub(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
		return ((a) - (b));
	}

	export class luai_numsub_delegate implements op_delegate {
		exec(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
			return luai_numsub(a, b);
		}
	}

	export function luai_nummul(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
		return ((a) * (b));
	}

	export class luai_nummul_delegate implements op_delegate {
		exec(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
			return luai_nummul(a, b);
		}
	}

	export function luai_numdiv(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
		return ((a) / (b));
	}

	export class luai_numdiv_delegate implements op_delegate {
		exec(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
			return luai_numdiv(a, b);
		}
	}

	export function luai_nummod(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
		return ((a) - Math.floor((a) / (b)) * (b));
	}

	export class luai_nummod_delegate implements op_delegate {
		exec(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
			return luai_nummod(a, b);
		}
	}

	export function luai_numpow(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
		return (Math.pow(a, b));
	}

	export class luai_numpow_delegate implements op_delegate {
		exec(a: number, b: number): number { //lua_Number - lua_Number - lua_Number
			return luai_numpow(a, b);
		}
	}

	export function luai_numunm(a: number): number { //lua_Number - lua_Number
		return (-(a));
	}

	export function luai_numeq(a: number, b: number): boolean { //lua_Number - lua_Number
		return ((a) === (b));
	}

	export function luai_numlt(a: number, b: number): boolean { //lua_Number - lua_Number
		return ((a) < (b));
	}

	export function luai_numle(a: number, b: number): boolean { //lua_Number - lua_Number
		return ((a) <= (b));
	}

	export function luai_numisnan(a: number): boolean { //lua_Number
		return ClassType.isNaN(a); //lua_Number
	}

	// lua_number2int is a macro to convert lua_Number to int.
	// lua_number2integer is a macro to convert lua_Number to lua_Integer.
	export function lua_number2int(i: number[], d: number): void { //lua_Number - out
		i[0] = Conv.toInt(d);
	}

	//private
	export function lua_number2integer(i: number[], n: number): void { //lua_Number - out
		i[0] = Conv.toInt(n);
	}

	// LUAI_THROW/LUAI_TRY define how Lua does exception handling.
	export class LuaException extends Error {
		L: LuaState.lua_State;
		c: LuaDo.lua_longjmp;

		constructor(L: LuaState.lua_State, c: LuaDo.lua_longjmp) {
			super();
			this.L = L;
			this.c = c;
		}
	}

	// C++ exceptions
	export function LUAI_THROW(L: LuaState.lua_State, c: LuaDo.lua_longjmp): void {
		throw new LuaException(L, c);
	}

	export function LUAI_TRY(L: LuaState.lua_State, c: LuaDo.lua_longjmp, a: any): void {
		if (c.status === 0) {
			c.status = -1;
		}
	}

	// Maximum number of captures that a pattern can do during pattern-matching.
	export const LUA_MAXCAPTURES = 32;

	// lua_popen spawns a new process connected to the current one through
	// the file streams.  (Not supported by this build.)
	export function lua_popen(L: LuaState.lua_State, c: CLib.CharPtr, m: CLib.CharPtr): StreamProxy {
		LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LUA_QL("popen") + " not supported"));
		return null;
	}

	export function lua_pclose(L: LuaState.lua_State, file: StreamProxy): number {
		return 0;
	}

	// LUAI_EXTRASPACE allows user-specific data just before a lua_State.
	export const LUAI_EXTRASPACE = 0;

	// luai_userstate* allow user-specific actions on threads.
	export function luai_userstateopen(L: LuaState.lua_State): void {

	}
	export function luai_userstateclose(L: LuaState.lua_State): void {

	}
	export function luai_userstatethread(L: LuaState.lua_State, L1: LuaState.lua_State): void {

	}
	export function luai_userstatefree(L: LuaState.lua_State): void {

	}
	export function luai_userstateresume(L: LuaState.lua_State, n: number): void {

	}
	export function luai_userstateyield(L: LuaState.lua_State, n: number): void {

	}

	// Length modifier for integer conversions in 'string.format'.
	export const LUA_INTFRMLEN = "l";
}
