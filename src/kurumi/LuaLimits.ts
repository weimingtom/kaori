// Java LuaLimits.java
//
// ** $Id: llimits.h,v 1.69.1.1 2007/12/27 13:02:25 roberto Exp $
// ** Limits, basic types, and some other `installation-dependent' definitions
// ** See Copyright Notice in lua.h

namespace LuaLimits {
	//typedef LUAI_UINT32 lu_int32;
	//typedef LUAI_UMEM lu_mem;
	//typedef LUAI_MEM l_mem;

	// chars used as small naturals (so that `char' is reserved for characters)
	//typedef unsigned char lu_byte;

	export const MAX_SIZET = 2147483647 - 2; //uint - uint

	export const MAX_LUMEM = 2147483647 - 2; //UInt32 - lu_mem - lu_mem - UInt32

	export const MAX_INT = 2147483647 - 2; // maximum value of an int (-2 for safety)  - Int32

	//
	// ** conversion of pointer to integer
	// ** this is for hashing only; there is no problem if the integer
	// ** cannot hold the whole pointer value
	//
	///#define IntPoint(p)  ((uint)(lu_mem)(p))

	// type to ensure maximum alignment
	//typedef LUAI_USER_ALIGNMENT_T L_Umaxalign;

	// result of a `usual argument conversion' over lua_Number
	//typedef LUAI_UACNUMBER l_uacNumber;

	// internal assertions for in-house debugging

	///#if lua_assert

	// The Java port keeps the non-debug versions of the assertion helpers:
	// lua_assert is a no-op, check_exp simply returns its expression, and
	// api_check forwards to lua_assert.

	//[Conditional("DEBUG")]
	export function lua_assert(c: any): void {

	}

	export function check_exp(c: any, e: any): any {
		return e;
	}

	///#endif

	//[Conditional("DEBUG")]
	export function api_check(o: any, e: any): void {
		lua_assert(e);
	}

	///#define UNUSED(x)	((void)(x))	/* to avoid warnings */

	// Java has cast_byte(int), cast_byte(long), cast_byte(boolean) and
	// cast_byte(double); all numeric types map to number here.
	export function cast_byte(i: any): number { //lu_byte
		if (typeof i === "boolean") return i ? 1 : 0; //lu_byte - lu_byte
		return Conv.toByte(i); //lu_byte
	}

	// Java has cast_int(int), cast_int(long), cast_int(boolean),
	// cast_int(double) and cast_int(Object).
	export function cast_int(i: any): number {
		if (typeof i === "boolean") return i ? 1 : 0;
		if (typeof i === "number") return Conv.toInt(i);
		ClassType.Assert(false, "Can't convert int.");
		return ClassType.ConvertToInt32_object(i);
	}

	export function cast_int_instruction(i: number): number { //Instruction - UInt32
		return ClassType.ConvertToInt32(i);
	}

	// Java has cast_num(int), cast_num(long), cast_num(boolean) and
	// cast_num(Object).
	export function cast_num(i: any): number { //lua_Number
		if (typeof i === "boolean") return i ? 1 : 0; //lua_Number - lua_Number
		if (typeof i === "number") return Number(i); //lua_Number
		//FIXME:
		ClassType.Assert(false, "Can't convert number.");
		return ClassType.ConvertToSingle(i);
	}

	//
	// ** type for virtual-machine instructions
	// ** must be an unsigned with (at least) 4 bytes (see details in lopcodes.h)
	//
	//typedef lu_int32 Instruction;

	// maximum stack for a Lua function
	export const MAXSTACK = 250;

	// minimum size for the string table (must be power of 2)
	export const MINSTRTABSIZE = 32;

	// minimum size for string buffer
	export const LUA_MINBUFFER = 32;

	///#if !lua_lock
	export function lua_lock(L: LuaState.lua_State): void {

	}
	export function lua_unlock(L: LuaState.lua_State): void {

	}
	///#endif

	///#if !luai_threadyield
	export function luai_threadyield(L: LuaState.lua_State): void {
		lua_unlock(L);
		lua_lock(L);
	}
	///#endif

	//
	// ** macro to control inclusion of some hard tests on stack reallocation
	//
	///#ifndef HARDSTACKTESTS
	///#define condhardstacktests(x)	((void)0)
	///#else
	///#define condhardstacktests(x)	x
	///#endif
}
