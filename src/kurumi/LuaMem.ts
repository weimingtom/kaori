// Java LuaMem.java
//
// ** $Id: lmem.c,v 1.70.1.1 2007/12/27 13:02:25 roberto Exp $
// ** Interface to Memory Manager
// ** See Copyright Notice in lua.h
//
namespace LuaMem {
	export const MEMERRMSG = "not enough memory";

	//-------------------------------

	export function luaM_reallocv_char(L: LuaState.lua_State, block: number[], new_size: number, t: ClassType): number[] {
		return luaM_realloc__char(L, block, new_size, t) as number[];
	}

	export function luaM_reallocv_TValue(L: LuaState.lua_State, block: LuaObject.TValue[], new_size: number, t: ClassType): LuaObject.TValue[] {
		return luaM_realloc__TValue(L, block, new_size, t) as LuaObject.TValue[];
	}

	export function luaM_reallocv_TString(L: LuaState.lua_State, block: LuaObject.TString[], new_size: number, t: ClassType): LuaObject.TString[] {
		return luaM_realloc__TString(L, block, new_size, t) as LuaObject.TString[];
	}

	export function luaM_reallocv_CallInfo(L: LuaState.lua_State, block: LuaState.CallInfo[], new_size: number, t: ClassType): LuaState.CallInfo[] {
		return luaM_realloc__CallInfo(L, block, new_size, t) as LuaState.CallInfo[];
	}

	export function luaM_reallocv_long(L: LuaState.lua_State, block: number[], new_size: number, t: ClassType): number[] {
		return luaM_realloc__long(L, block, new_size, t) as number[];
	}

	export function luaM_reallocv_int(L: LuaState.lua_State, block: number[], new_size: number, t: ClassType): number[] {
		return luaM_realloc__int(L, block, new_size, t) as number[];
	}

	export function luaM_reallocv_Proto(L: LuaState.lua_State, block: LuaObject.Proto[], new_size: number, t: ClassType): LuaObject.Proto[] {
		return luaM_realloc__Proto(L, block, new_size, t) as LuaObject.Proto[];
	}

	export function luaM_reallocv_LocVar(L: LuaState.lua_State, block: LuaObject.LocVar[], new_size: number, t: ClassType): LuaObject.LocVar[] {
		return luaM_realloc__LocVar(L, block, new_size, t) as LuaObject.LocVar[];
	}

	export function luaM_reallocv_Node(L: LuaState.lua_State, block: LuaObject.Node[], new_size: number, t: ClassType): LuaObject.Node[] {
		return luaM_realloc__Node(L, block, new_size, t) as LuaObject.Node[];
	}

	export function luaM_reallocv_GCObject(L: LuaState.lua_State, block: LuaState.GCObject[], new_size: number, t: ClassType): LuaState.GCObject[] {
		return luaM_realloc__GCObject(L, block, new_size, t) as LuaState.GCObject[];
	}

	//-------------------------------

	///#define luaM_freemem(L, b, s)	luaM_realloc_(L, (b), (s), 0)
	///#define luaM_free(L, b)		luaM_realloc_(L, (b), sizeof(*(b)), 0)
	//public static void luaM_freearray(lua_State L, object b, int n, Type t) { luaM_reallocv(L, b, n, 0, Marshal.SizeOf(b)); }

	// C# has it's own gc, so nothing to do here...in theory...
	export function luaM_freemem_Udata(L: LuaState.lua_State, b: LuaObject.Udata, t: ClassType): void {
		luaM_realloc__Udata(L, [b], 0, t);
	}

	export function luaM_freemem_TString(L: LuaState.lua_State, b: LuaObject.TString, t: ClassType): void {
		luaM_realloc__TString(L, [b], 0, t);
	}

	//-------------------------------

	export function luaM_free_Table(L: LuaState.lua_State, b: LuaObject.Table, t: ClassType): void {
		luaM_realloc__Table(L, [b], 0, t);
	}

	export function luaM_free_UpVal(L: LuaState.lua_State, b: LuaObject.UpVal, t: ClassType): void {
		luaM_realloc__UpVal(L, [b], 0, t);
	}

	export function luaM_free_Proto(L: LuaState.lua_State, b: LuaObject.Proto, t: ClassType): void {
		luaM_realloc__Proto(L, [b], 0, t);
	}

	//-------------------------------

	export function luaM_freearray_long(L: LuaState.lua_State, b: number[], t: ClassType): void {
		luaM_reallocv_long(L, b, 0, t);
	}

	export function luaM_freearray_Proto(L: LuaState.lua_State, b: LuaObject.Proto[], t: ClassType): void {
		luaM_reallocv_Proto(L, b, 0, t);
	}

	export function luaM_freearray_TValue(L: LuaState.lua_State, b: LuaObject.TValue[], t: ClassType): void {
		luaM_reallocv_TValue(L, b, 0, t);
	}

	export function luaM_freearray_int(L: LuaState.lua_State, b: number[], t: ClassType): void {
		luaM_reallocv_int(L, b, 0, t);
	}

	export function luaM_freearray_LocVar(L: LuaState.lua_State, b: LuaObject.LocVar[], t: ClassType): void {
		luaM_reallocv_LocVar(L, b, 0, t);
	}

	export function luaM_freearray_TString(L: LuaState.lua_State, b: LuaObject.TString[], t: ClassType): void {
		luaM_reallocv_TString(L, b, 0, t);
	}

	export function luaM_freearray_Node(L: LuaState.lua_State, b: LuaObject.Node[], t: ClassType): void {
		luaM_reallocv_Node(L, b, 0, t);
	}

	export function luaM_freearray_CallInfo(L: LuaState.lua_State, b: LuaState.CallInfo[], t: ClassType): void {
		luaM_reallocv_CallInfo(L, b, 0, t);
	}

	export function luaM_freearray_GCObject(L: LuaState.lua_State, b: LuaState.GCObject[], t: ClassType): void {
		luaM_reallocv_GCObject(L, b, 0, t);
	}

	//-------------------------------

	//public static T luaM_malloc<T>(lua_State L, ClassType t)
	//{
	//	return (T)luaM_realloc_<T>(L, t);
	//}

	export function luaM_new_Proto(L: LuaState.lua_State, t: ClassType): LuaObject.Proto {
		return luaM_realloc__Proto(L, t) as LuaObject.Proto;
	}

	export function luaM_new_Closure(L: LuaState.lua_State, t: ClassType): LuaObject.Closure {
		return luaM_realloc__Closure(L, t) as LuaObject.Closure;
	}

	export function luaM_new_UpVal(L: LuaState.lua_State, t: ClassType): LuaObject.UpVal {
		return luaM_realloc__UpVal(L, t) as LuaObject.UpVal;
	}

	export function luaM_new_lua_State(L: LuaState.lua_State, t: ClassType): LuaState.lua_State {
		return luaM_realloc__lua_State(L, t) as LuaState.lua_State;
	}

	export function luaM_new_Table(L: LuaState.lua_State, t: ClassType): LuaObject.Table {
		return luaM_realloc__Table(L, t) as LuaObject.Table;
	}

	//-------------------------------

	export function luaM_newvector_long(L: LuaState.lua_State, n: number, t: ClassType): number[] {
		return luaM_reallocv_long(L, null, n, t);
	}

	export function luaM_newvector_TString(L: LuaState.lua_State, n: number, t: ClassType): LuaObject.TString[] {
		return luaM_reallocv_TString(L, null, n, t);
	}

	export function luaM_newvector_LocVar(L: LuaState.lua_State, n: number, t: ClassType): LuaObject.LocVar[] {
		return luaM_reallocv_LocVar(L, null, n, t);
	}

	export function luaM_newvector_int(L: LuaState.lua_State, n: number, t: ClassType): number[] {
		return luaM_reallocv_int(L, null, n, t);
	}

	export function luaM_newvector_Proto(L: LuaState.lua_State, n: number, t: ClassType): LuaObject.Proto[] {
		return luaM_reallocv_Proto(L, null, n, t);
	}

	export function luaM_newvector_TValue(L: LuaState.lua_State, n: number, t: ClassType): LuaObject.TValue[] {
		return luaM_reallocv_TValue(L, null, n, t);
	}

	export function luaM_newvector_CallInfo(L: LuaState.lua_State, n: number, t: ClassType): LuaState.CallInfo[] {
		return luaM_reallocv_CallInfo(L, null, n, t);
	}

	export function luaM_newvector_Node(L: LuaState.lua_State, n: number, t: ClassType): LuaObject.Node[] {
		return luaM_reallocv_Node(L, null, n, t);
	}

	//-------------------------------

	export function luaM_growvector_long(L: LuaState.lua_State, v: number[][], nelems: number, size: number[], limit: number, e: CLib.CharPtr, t: ClassType): void { //ref - ref
		if (nelems + 1 > size[0]) {
			v[0] = luaM_growaux__long(L, v, size, limit, e, t) as number[]; //ref - ref
		}
	}

	export function luaM_growvector_Proto(L: LuaState.lua_State, v: LuaObject.Proto[][], nelems: number, size: number[], limit: number, e: CLib.CharPtr, t: ClassType): void { //ref - ref
		if (nelems + 1 > size[0]) {
			v[0] = luaM_growaux__Proto(L, v, size, limit, e, t) as LuaObject.Proto[]; //ref - ref
		}
	}

	export function luaM_growvector_TString(L: LuaState.lua_State, v: LuaObject.TString[][], nelems: number, size: number[], limit: number, e: CLib.CharPtr, t: ClassType): void { //ref - ref
		if (nelems + 1 > size[0]) {
			v[0] = luaM_growaux__TString(L, v, size, limit, e, t) as LuaObject.TString[]; //ref - ref
		}
	}

	export function luaM_growvector_TValue(L: LuaState.lua_State, v: LuaObject.TValue[][], nelems: number, size: number[], limit: number, e: CLib.CharPtr, t: ClassType): void { //ref - ref
		if (nelems + 1 > size[0]) {
			v[0] = luaM_growaux__TValue(L, v, size, limit, e, t) as LuaObject.TValue[]; //ref - ref
		}
	}

	export function luaM_growvector_LocVar(L: LuaState.lua_State, v: LuaObject.LocVar[][], nelems: number, size: number[], limit: number, e: CLib.CharPtr, t: ClassType): void { //ref - ref
		if (nelems + 1 > size[0]) {
			v[0] = luaM_growaux__LocVar(L, v, size, limit, e, t) as LuaObject.LocVar[]; //ref - ref
		}
	}

	export function luaM_growvector_int(L: LuaState.lua_State, v: number[][], nelems: number, size: number[], limit: number, e: CLib.CharPtr, t: ClassType): void { //ref - ref
		if (nelems + 1 > size[0]) {
			v[0] = luaM_growaux__int(L, v, size, limit, e, t) as number[]; //ref - ref
		}
	}

	//-------------------------------

	export function luaM_reallocvector_char(L: LuaState.lua_State, v: number[][], oldn: number, n: number, t: ClassType): number[] { //ref
		ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
		v[0] = luaM_reallocv_char(L, v[0], n, t);
		return v[0];
	}

	export function luaM_reallocvector_TValue(L: LuaState.lua_State, v: LuaObject.TValue[][], oldn: number, n: number, t: ClassType): LuaObject.TValue[] { //ref
		ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
		v[0] = luaM_reallocv_TValue(L, v[0], n, t);
		return v[0];
	}

	export function luaM_reallocvector_TString(L: LuaState.lua_State, v: LuaObject.TString[][], oldn: number, n: number, t: ClassType): LuaObject.TString[] { //ref
		ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
		v[0] = luaM_reallocv_TString(L, v[0], n, t);
		return v[0];
	}

	export function luaM_reallocvector_CallInfo(L: LuaState.lua_State, v: LuaState.CallInfo[][], oldn: number, n: number, t: ClassType): LuaState.CallInfo[] { //ref
		ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
		v[0] = luaM_reallocv_CallInfo(L, v[0], n, t);
		return v[0];
	}

	export function luaM_reallocvector_long(L: LuaState.lua_State, v: number[][], oldn: number, n: number, t: ClassType): number[] { //ref
		ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
		v[0] = luaM_reallocv_long(L, v[0], n, t);
		return v[0];
	}

	export function luaM_reallocvector_int(L: LuaState.lua_State, v: number[][], oldn: number, n: number, t: ClassType): number[] { //ref
		ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
		v[0] = luaM_reallocv_int(L, v[0], n, t);
		return v[0];
	}

	export function luaM_reallocvector_Proto(L: LuaState.lua_State, v: LuaObject.Proto[][], oldn: number, n: number, t: ClassType): LuaObject.Proto[] { //ref
		ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
		v[0] = luaM_reallocv_Proto(L, v[0], n, t);
		return v[0];
	}

	export function luaM_reallocvector_LocVar(L: LuaState.lua_State, v: LuaObject.LocVar[][], oldn: number, n: number, t: ClassType): LuaObject.LocVar[] { //ref
		ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
		v[0] = luaM_reallocv_LocVar(L, v[0], n, t);
		return v[0];
	}

	//-------------------------------

//
//		 ** About the realloc function:
//		 ** void * frealloc (void *ud, void *ptr, uint osize, uint nsize);
//		 ** (`osize' is the old size, `nsize' is the new size)
//		 **
//		 ** Lua ensures that (ptr == null) iff (osize == 0).
//		 **
//		 ** * frealloc(ud, null, 0, x) creates a new block of size `x'
//		 **
//		 ** * frealloc(ud, p, x, 0) frees the block `p'
//		 ** (in this specific case, frealloc must return null).
//		 ** particularly, frealloc(ud, null, 0, 0) does nothing
//		 ** (which is equivalent to free(null) in ANSI C)
//		 **
//		 ** frealloc returns null if it cannot create or reallocate the area
//		 ** (any reallocation to an equal or smaller size cannot fail!)
//
	export const MINSIZEARRAY = 4;

	export function luaM_growaux__long(L: LuaState.lua_State, block: number[][], size: number[], limit: number, errormsg: CLib.CharPtr, t: ClassType): number[] { //ref - ref
		let newblock: number[];
		let newsize: number;
		if (size[0] >= Conv.toInt(limit / 2)) {
			// cannot double it?
			if (size[0] >= limit) { // cannot grow even a little?
				LuaDebug.luaG_runerror(L, errormsg);
			}
			newsize = limit; // still have at least one free place
		}
		else {
			newsize = size[0] * 2;
			if (newsize < MINSIZEARRAY) {
				newsize = MINSIZEARRAY; // minimum size
			}
		}
		newblock = luaM_reallocv_long(L, block[0], newsize, t);
		size[0] = newsize; // update only when everything else is OK
		return newblock;
	}

	export function luaM_growaux__Proto(L: LuaState.lua_State, block: LuaObject.Proto[][], size: number[], limit: number, errormsg: CLib.CharPtr, t: ClassType): LuaObject.Proto[] { //ref - ref
		let newblock: LuaObject.Proto[];
		let newsize: number;
		if (size[0] >= Conv.toInt(limit / 2)) {
			// cannot double it?
			if (size[0] >= limit) { // cannot grow even a little?
				LuaDebug.luaG_runerror(L, errormsg);
			}
			newsize = limit; // still have at least one free place
		}
		else {
			newsize = size[0] * 2;
			if (newsize < MINSIZEARRAY) {
				newsize = MINSIZEARRAY; // minimum size
			}
		}
		newblock = luaM_reallocv_Proto(L, block[0], newsize, t);
		size[0] = newsize; // update only when everything else is OK
		return newblock;
	}

	export function luaM_growaux__TString(L: LuaState.lua_State, block: LuaObject.TString[][], size: number[], limit: number, errormsg: CLib.CharPtr, t: ClassType): LuaObject.TString[] { //ref - ref
		let newblock: LuaObject.TString[];
		let newsize: number;
		if (size[0] >= Conv.toInt(limit / 2)) {
			// cannot double it?
			if (size[0] >= limit) { // cannot grow even a little?
				LuaDebug.luaG_runerror(L, errormsg);
			}
			newsize = limit; // still have at least one free place
		}
		else {
			newsize = size[0] * 2;
			if (newsize < MINSIZEARRAY) {
				newsize = MINSIZEARRAY; // minimum size
			}
		}
		newblock = luaM_reallocv_TString(L, block[0], newsize, t);
		size[0] = newsize; // update only when everything else is OK
		return newblock;
	}

	export function luaM_growaux__TValue(L: LuaState.lua_State, block: LuaObject.TValue[][], size: number[], limit: number, errormsg: CLib.CharPtr, t: ClassType): LuaObject.TValue[] { //ref - ref
		let newblock: LuaObject.TValue[];
		let newsize: number;
		if (size[0] >= Conv.toInt(limit / 2)) {
			// cannot double it?
			if (size[0] >= limit) { // cannot grow even a little?
				LuaDebug.luaG_runerror(L, errormsg);
			}
			newsize = limit; // still have at least one free place
		}
		else {
			newsize = size[0] * 2;
			if (newsize < MINSIZEARRAY) {
				newsize = MINSIZEARRAY; // minimum size
			}
		}
		newblock = luaM_reallocv_TValue(L, block[0], newsize, t);
		size[0] = newsize; // update only when everything else is OK
		return newblock;
	}

	export function luaM_growaux__LocVar(L: LuaState.lua_State, block: LuaObject.LocVar[][], size: number[], limit: number, errormsg: CLib.CharPtr, t: ClassType): LuaObject.LocVar[] { //ref - ref
		let newblock: LuaObject.LocVar[];
		let newsize: number;
		if (size[0] >= Conv.toInt(limit / 2)) {
			// cannot double it?
			if (size[0] >= limit) { // cannot grow even a little?
				LuaDebug.luaG_runerror(L, errormsg);
			}
			newsize = limit; // still have at least one free place
		}
		else {
			newsize = size[0] * 2;
			if (newsize < MINSIZEARRAY) {
				newsize = MINSIZEARRAY; // minimum size
			}
		}
		newblock = luaM_reallocv_LocVar(L, block[0], newsize, t);
		size[0] = newsize; // update only when everything else is OK
		return newblock;
	}

	export function luaM_growaux__int(L: LuaState.lua_State, block: number[][], size: number[], limit: number, errormsg: CLib.CharPtr, t: ClassType): number[] { //ref - ref
		let newblock: number[];
		let newsize: number;
		if (size[0] >= Conv.toInt(limit / 2)) {
			// cannot double it?
			if (size[0] >= limit) { // cannot grow even a little?
				LuaDebug.luaG_runerror(L, errormsg);
			}
			newsize = limit; // still have at least one free place
		}
		else {
			newsize = size[0] * 2;
			if (newsize < MINSIZEARRAY) {
				newsize = MINSIZEARRAY; // minimum size
			}
		}
		newblock = luaM_reallocv_int(L, block[0], newsize, t);
		size[0] = newsize; // update only when everything else is OK
		return newblock;
	}

	//-------------------------------

	export function luaM_toobig(L: LuaState.lua_State): any {
		LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("memory allocation error: block too big"));
		return null; // to avoid warnings
	}

//
//		 ** generic allocation routine.
//
	export function luaM_realloc_(L: LuaState.lua_State, t: ClassType): any {
		const unmanaged_size = Conv.toInt(CLib.GetUnmanagedSize(t));
		const nsize = unmanaged_size;
		const new_obj = t.Alloc();
		AddTotalBytes(L, nsize);
		return new_obj;
	}

	// Java overloads luaM_realloc__Proto(L, t) and
	// luaM_realloc__Proto(L, old_block, new_size, t) merged into one function.
	export function luaM_realloc__Proto(L: LuaState.lua_State, t: ClassType): any;
	export function luaM_realloc__Proto(L: LuaState.lua_State, old_block: LuaObject.Proto[], new_size: number, t: ClassType): any;
	export function luaM_realloc__Proto(L: LuaState.lua_State, arg1: any, arg2?: number, arg3?: ClassType): any {
		if (arg1 instanceof ClassType) {
			const ts: ClassType = arg1;
			const unmanaged_size = Conv.toInt(ts.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
			const nsize = unmanaged_size;
			const new_obj = ts.Alloc() as LuaObject.Proto; //System.Activator.CreateInstance(typeof(T));
			AddTotalBytes(L, nsize);
			return new_obj;
		}
		const old_block: LuaObject.Proto[] = arg1;
		const new_size: number = arg2;
		const t: ClassType = arg3;
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newArray<LuaObject.Proto>(new_size, null as any);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = t.Alloc() as LuaObject.Proto; // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) {
			for (let i = 0; i < new_size; i++) {
				const elem: LuaObject.ArrayElement = (new_block[i] instanceof LuaObject.ArrayElement) ? (new_block[i] as LuaObject.ArrayElement) : null;
				ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
				elem.set_index(i);
				elem.set_array(new_block);
			}
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function luaM_realloc__char(L: LuaState.lua_State, old_block: number[], new_size: number, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newChars(new_size);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = Conv.toChar(t.Alloc()); // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) { // FIXME:not necessary
			// new_block holds chars; no ArrayElement indexing.
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function luaM_realloc__TValue(L: LuaState.lua_State, old_block: LuaObject.TValue[], new_size: number, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newArray<LuaObject.TValue>(new_size, null as any);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = t.Alloc() as LuaObject.TValue; // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) {
			for (let i = 0; i < new_size; i++) {
				const elem: LuaObject.ArrayElement = (new_block[i] instanceof LuaObject.ArrayElement) ? (new_block[i] as LuaObject.ArrayElement) : null;
				ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
				elem.set_index(i);
				elem.set_array(new_block);
			}
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function luaM_realloc__TString(L: LuaState.lua_State, old_block: LuaObject.TString[], new_size: number, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newArray<LuaObject.TString>(new_size, null as any);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = t.Alloc() as LuaObject.TString; // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) {
			for (let i = 0; i < new_size; i++) {
				const elem: LuaObject.ArrayElement = (new_block[i] instanceof LuaObject.ArrayElement) ? (new_block[i] as LuaObject.ArrayElement) : null;
				ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
				elem.set_index(i);
				elem.set_array(new_block);
			}
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function luaM_realloc__Udata(L: LuaState.lua_State, old_block: LuaObject.Udata[], new_size: number, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newArray<LuaObject.Udata>(new_size, null as any);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = t.Alloc() as LuaObject.Udata; // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) {
			for (let i = 0; i < new_size; i++) {
				const elem: LuaObject.ArrayElement = (new_block[i] instanceof LuaObject.ArrayElement) ? (new_block[i] as LuaObject.ArrayElement) : null;
				ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
				elem.set_index(i);
				elem.set_array(new_block);
			}
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function luaM_realloc__CallInfo(L: LuaState.lua_State, old_block: LuaState.CallInfo[], new_size: number, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newArray<LuaState.CallInfo>(new_size, null as any);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = t.Alloc() as LuaState.CallInfo; // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) {
			for (let i = 0; i < new_size; i++) {
				const elem: LuaObject.ArrayElement = (new_block[i] instanceof LuaObject.ArrayElement) ? (new_block[i] as LuaObject.ArrayElement) : null;
				ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
				elem.set_index(i);
				elem.set_array(new_block);
			}
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function luaM_realloc__long(L: LuaState.lua_State, old_block: number[], new_size: number, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newInts(new_size);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = Conv.toLong(t.Alloc()); // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) { //FIXME: not necessary
			// new_block holds longs; no ArrayElement indexing.
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function luaM_realloc__int(L: LuaState.lua_State, old_block: number[], new_size: number, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newInts(new_size);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = Conv.toInt(t.Alloc()); // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) { //FIXME: not necessary
			// new_block holds ints; no ArrayElement indexing.
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function luaM_realloc__LocVar(L: LuaState.lua_State, old_block: LuaObject.LocVar[], new_size: number, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newArray<LuaObject.LocVar>(new_size, null as any);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = t.Alloc() as LuaObject.LocVar; // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) {
			// LocVar is not an ArrayElement in the TS hierarchy; CanIndex(TYPE_LOCVAR)
			// is false, so this matches the Java check and is unreachable at runtime.
			for (let i = 0; i < new_size; i++) {
				const elem: LuaObject.ArrayElement = (new_block[i] instanceof LuaObject.ArrayElement) ? (new_block[i] as unknown as LuaObject.ArrayElement) : null;
				ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
				elem.set_index(i);
				elem.set_array(new_block);
			}
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function luaM_realloc__Node(L: LuaState.lua_State, old_block: LuaObject.Node[], new_size: number, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newArray<LuaObject.Node>(new_size, null as any);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = t.Alloc() as LuaObject.Node; // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) {
			for (let i = 0; i < new_size; i++) {
				const elem: LuaObject.ArrayElement = (new_block[i] instanceof LuaObject.ArrayElement) ? (new_block[i] as LuaObject.ArrayElement) : null;
				ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
				elem.set_index(i);
				elem.set_array(new_block);
			}
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function luaM_realloc__GCObject(L: LuaState.lua_State, old_block: LuaState.GCObject[], new_size: number, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newArray<LuaState.GCObject>(new_size, null as any);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = t.Alloc() as LuaState.GCObject; // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) {
			for (let i = 0; i < new_size; i++) {
				const elem: LuaObject.ArrayElement = (new_block[i] instanceof LuaObject.ArrayElement) ? (new_block[i] as LuaObject.ArrayElement) : null;
				ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
				elem.set_index(i);
				elem.set_array(new_block);
			}
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function CanIndex(t: ClassType): boolean {
		return t.CanIndex();
	}

	export function AddTotalBytes(L: LuaState.lua_State, num_bytes: number): void {
		LuaState.G(L).totalbytes += Conv.toInt(num_bytes); //uint
	}

	export function SubtractTotalBytes(L: LuaState.lua_State, num_bytes: number): void {
		LuaState.G(L).totalbytes -= Conv.toInt(num_bytes); //uint
	}

	//static void AddTotalBytes(lua_State L, uint num_bytes) {G(L).totalbytes += num_bytes;}
	//static void SubtractTotalBytes(lua_State L, uint num_bytes) {G(L).totalbytes -= num_bytes;}

	export function luaM_realloc__Closure(L: LuaState.lua_State, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const nsize = unmanaged_size;
		const new_obj = t.Alloc() as LuaObject.Closure; //System.Activator.CreateInstance(typeof(T));
		AddTotalBytes(L, nsize);
		return new_obj;
	}

	// Java overloads luaM_realloc__UpVal(L, t) and
	// luaM_realloc__UpVal(L, old_block, new_size, t) merged into one function.
	export function luaM_realloc__UpVal(L: LuaState.lua_State, t: ClassType): any;
	export function luaM_realloc__UpVal(L: LuaState.lua_State, old_block: LuaObject.UpVal[], new_size: number, t: ClassType): any;
	export function luaM_realloc__UpVal(L: LuaState.lua_State, arg1: any, arg2?: number, arg3?: ClassType): any {
		if (arg1 instanceof ClassType) {
			const ts: ClassType = arg1;
			const unmanaged_size = Conv.toInt(ts.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
			const nsize = unmanaged_size;
			const new_obj = ts.Alloc() as LuaObject.UpVal; //System.Activator.CreateInstance(typeof(T));
			AddTotalBytes(L, nsize);
			return new_obj;
		}
		const old_block: LuaObject.UpVal[] = arg1;
		const new_size: number = arg2;
		const t: ClassType = arg3;
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newArray<LuaObject.UpVal>(new_size, null as any);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = t.Alloc() as LuaObject.UpVal; // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) {
			for (let i = 0; i < new_size; i++) {
				const elem: LuaObject.ArrayElement = (new_block[i] instanceof LuaObject.ArrayElement) ? (new_block[i] as LuaObject.ArrayElement) : null;
				ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
				elem.set_index(i);
				elem.set_array(new_block);
			}
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}

	export function luaM_realloc__lua_State(L: LuaState.lua_State, t: ClassType): any {
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const nsize = unmanaged_size;
		const new_obj = t.Alloc() as LuaState.lua_State; //System.Activator.CreateInstance(typeof(T));
		AddTotalBytes(L, nsize);
		return new_obj;
	}

	// Java overloads luaM_realloc__Table(L, t) and
	// luaM_realloc__Table(L, old_block, new_size, t) merged into one function.
	export function luaM_realloc__Table(L: LuaState.lua_State, t: ClassType): any;
	export function luaM_realloc__Table(L: LuaState.lua_State, old_block: LuaObject.Table[], new_size: number, t: ClassType): any;
	export function luaM_realloc__Table(L: LuaState.lua_State, arg1: any, arg2?: number, arg3?: ClassType): any {
		if (arg1 instanceof ClassType) {
			const ts: ClassType = arg1;
			const unmanaged_size = Conv.toInt(ts.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
			const nsize = unmanaged_size;
			const new_obj = ts.Alloc() as LuaObject.Table; //System.Activator.CreateInstance(typeof(T));
			AddTotalBytes(L, nsize);
			return new_obj;
		}
		const old_block: LuaObject.Table[] = arg1;
		const new_size: number = arg2;
		const t: ClassType = arg3;
		const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
		const old_size = (old_block === null) ? 0 : old_block.length;
		const osize = old_size * unmanaged_size;
		const nsize = new_size * unmanaged_size;
		const new_block = Conv.newArray<LuaObject.Table>(new_size, null as any);
		for (let i = 0; i < Math.min(old_size, new_size); i++) {
			new_block[i] = old_block[i];
		}
		for (let i = old_size; i < new_size; i++) {
			new_block[i] = t.Alloc() as LuaObject.Table; // System.Activator.CreateInstance(typeof(T));
		}
		if (CanIndex(t)) {
			for (let i = 0; i < new_size; i++) {
				const elem: LuaObject.ArrayElement = (new_block[i] instanceof LuaObject.ArrayElement) ? (new_block[i] as LuaObject.ArrayElement) : null;
				ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
				elem.set_index(i);
				elem.set_array(new_block);
			}
		}
		SubtractTotalBytes(L, osize);
		AddTotalBytes(L, nsize);
		return new_block;
	}
}
