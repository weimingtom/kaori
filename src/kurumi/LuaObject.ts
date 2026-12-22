//
// ** $Id: lobject.c,v 2.22.1.1 2007/12/27 13:02:25 roberto Exp $
// ** Some generic functions over Lua objects
// ** See Copyright Notice in lua.h
//

namespace LuaObject {
	// Shared GC hierarchy: LuaObject.ArrayElement/CommonHeader/GCheader are
	// aliases of the classes defined in GC.
	export import ArrayElement = GC.ArrayElement;
	export import CommonHeader = GC.CommonHeader;
	export import GCheader = GC.GCheader;

	// tags for values visible from Lua
	export const LAST_TAG = Lua.LUA_TTHREAD;

	export const NUM_TAGS = (LAST_TAG + 1);

	// ** Extra tags for non-values
	export const LUA_TPROTO = (LAST_TAG + 1);
	export const LUA_TUPVAL = (LAST_TAG + 2);
	export const LUA_TDEADKEY = (LAST_TAG + 3);

	/*
	 ** Union of all Lua values
	 */
	export class Value /*struct ValueCls*/
	{
		public gc: any = null;
		public p: any = null;
		public n: number = 0;  /*lua_Number*/
		public b: number = 0;

		constructor(copy?: Value) {
			if (copy != null) {
				this.gc = copy.gc;
				this.p = copy.p;
				this.n = copy.n;
				this.b = copy.b;
			}
		}

		copyFrom(copy: Value): void {
			this.gc = copy.gc;
			this.p = copy.p;
			this.n = copy.n;
			this.b = copy.b;
		}
	}

	// ** Tagged Values

	///#define TValuefields	Value value; int tt

	export class TValue extends GC.ArrayElement {
		private values: TValue[] = null;
		private index: number = -1;

		public value: Value = new Value();
		public tt: number = 0;

		public set_index(index: number): void {
			this.index = index;
		}

		public set_array(array: any): void {
			this.values = array as TValue[];
			ClassType.Assert(this.values != null);
		}

		//TValue this[int offset] get
		public get(offset: number): TValue {
			return this.values[this.index + offset];
		}

		//TValue this[uint offset] get
		//public TValue get(uint offset)
		//{
		//	return this.values[this.index + (int)offset];
		//}

		public static plus(value: TValue | number, offset: number | TValue): TValue {
			let tv: TValue;
			let ofs: number;
			if (typeof value === "number") {
				tv = offset as TValue;
				ofs = value;
			}
			else {
				tv = value;
				ofs = offset as number;
			}
			return tv.values[tv.index + ofs];
		}

		public static minus(value: TValue, arg: any): any {
			if (typeof arg === "number") {
				return value.values[value.index - arg];
			}
			else if (Array.isArray(arg)) {
				ClassType.Assert(value.values === (arg as TValue[]));
				return value.index;
			}
			else {
				const b = arg as TValue;
				ClassType.Assert(value.values === b.values);
				return value.index - b.index;
			}
		}

		public static lessThan(a: TValue, b: TValue): boolean {
			ClassType.Assert(a.values === b.values);
			return a.index < b.index;
		}

		//operator <=
		public static lessEqual(a: TValue, b: TValue): boolean {
			ClassType.Assert(a.values === b.values);
			return a.index <= b.index;
		}

		//operator >
		public static greaterThan(a: TValue, b: TValue): boolean {
			ClassType.Assert(a.values === b.values);
			return a.index > b.index;
		}

		//operator >=
		public static greaterEqual(a: TValue, b: TValue): boolean {
			ClassType.Assert(a.values === b.values);
			return a.index >= b.index;
		}

		public static inc(/*ref*/ value: TValue[]): TValue {
			value[0] = value[0].get(1);
			return value[0].get(-1);
		}

		public static dec(/*ref*/ value: TValue[]): TValue {
			value[0] = value[0].get(-1);
			return value[0].get(1);
		}

		//implicit operator int
		public static toInt(value: TValue): number {
			return value.index;
		}

		constructor(a?: TValue | Value, b?: number) {
			super();
			if (a instanceof TValue) {
				this.values = a.values;
				this.index = a.index;
				this.value = new Value(a.value); // todo: do a shallow copy here
				this.tt = a.tt;
			}
			else if (a instanceof Value) {
				this.values = null;
				this.index = 0;
				this.value = new Value(a);
				this.tt = b;
			}
			else {
				this.values = null;
				this.index = 0;
				this.value = new Value();
				this.tt = 0;
			}
		}
	}

	// Macros to test type
	export function ttisnil(o: TValue): boolean {
		return (ttype(o) === Lua.LUA_TNIL);
	}

	export function ttisnumber(o: TValue): boolean {
		return (ttype(o) === Lua.LUA_TNUMBER);
	}

	export function ttisstring(o: TValue): boolean {
		return (ttype(o) === Lua.LUA_TSTRING);
	}

	export function ttistable(o: TValue): boolean {
		return (ttype(o) === Lua.LUA_TTABLE);
	}

	export function ttisfunction(o: TValue): boolean {
		return (ttype(o) === Lua.LUA_TFUNCTION);
	}

	export function ttisboolean(o: TValue): boolean {
		return (ttype(o) === Lua.LUA_TBOOLEAN);
	}

	export function ttisuserdata(o: TValue): boolean {
		return (ttype(o) === Lua.LUA_TUSERDATA);
	}

	export function ttisthread(o: TValue): boolean {
		return (ttype(o) === Lua.LUA_TTHREAD);
	}

	export function ttislightuserdata(o: TValue): boolean {
		return (ttype(o) === Lua.LUA_TLIGHTUSERDATA);
	}

	// Macros to access values
	export function ttype(o: TValue): number;
	export function ttype(o: CommonHeader): number;
	export function ttype(o: any): number {
		return o.tt;
	}

	export function gcvalue(o: TValue): LuaState.GCObject {
		return LuaLimits.check_exp(iscollectable(o), o.value.gc) as LuaState.GCObject;
	}

	export function pvalue(o: TValue): any {
		return LuaLimits.check_exp(ttislightuserdata(o), o.value.p);
	}

	export function nvalue(o: TValue): number { //lua_Number
		return LuaLimits.check_exp(ttisnumber(o), o.value.n) as number;
	}

	export function rawtsvalue(o: TValue): TString {
		return LuaLimits.check_exp(ttisstring(o), o.value.gc.getTs()) as TString;
	}

	export function tsvalue(o: TValue): TString_tsv {
		return rawtsvalue(o).getTsv();
	}

	export function rawuvalue(o: TValue): Udata {
		return LuaLimits.check_exp(ttisuserdata(o), o.value.gc.getU()) as Udata;
	}

	export function uvalue(o: TValue): Udata_uv {
		return rawuvalue(o).uv;
	}

	export function clvalue(o: TValue): Closure {
		return LuaLimits.check_exp(ttisfunction(o), o.value.gc.getCl()) as Closure;
	}

	export function hvalue(o: TValue): Table {
		return LuaLimits.check_exp(ttistable(o), o.value.gc.getH()) as Table;
	}

	export function bvalue(o: TValue): number {
		return LuaLimits.check_exp(ttisboolean(o), o.value.b) as number;
	}

	export function thvalue(o: TValue): LuaState.lua_State {
		return LuaLimits.check_exp(ttisthread(o), o.value.gc.getTh()) as LuaState.lua_State;
	}

	export function l_isfalse(o: TValue): number {
		return (ttisnil(o) || (ttisboolean(o) && bvalue(o) === 0)) ? 1 : 0;
	}

	// ** for internal debug only

	export function checkconsistency(obj: TValue): void {
		LuaLimits.lua_assert(!iscollectable(obj) || (ttype(obj) === obj.value.gc.getGch().tt));
	}

	export function checkliveness(g: LuaState.global_State, obj: TValue): void {
		LuaLimits.lua_assert(!iscollectable(obj) || ((ttype(obj) === obj.value.gc.getGch().tt) && !LuaGC.isdead(g, obj.value.gc)));
	}

	// Macros to set values
	export function setnilvalue(obj: TValue): void {
		obj.tt = Lua.LUA_TNIL;
	}

	export function setnvalue(obj: TValue, x: number): void { //lua_Number
		obj.value.n = x;
		obj.tt = Lua.LUA_TNUMBER;
	}

	export function setpvalue(obj: TValue, x: any): void {
		obj.value.p = x;
		obj.tt = Lua.LUA_TLIGHTUSERDATA;
	}

	export function setbvalue(obj: TValue, x: number): void {
		obj.value.b = x;
		obj.tt = Lua.LUA_TBOOLEAN;
	}

	export function setsvalue(L: LuaState.lua_State, obj: TValue, x: LuaState.GCObject): void {
		obj.value.gc = x;
		obj.tt = Lua.LUA_TSTRING;
		checkliveness(LuaState.G(L), obj);
	}

	export function setuvalue(L: LuaState.lua_State, obj: TValue, x: LuaState.GCObject): void {
		obj.value.gc = x;
		obj.tt = Lua.LUA_TUSERDATA;
		checkliveness(LuaState.G(L), obj);
	}

	export function setthvalue(L: LuaState.lua_State, obj: TValue, x: LuaState.GCObject): void {
		obj.value.gc = x;
		obj.tt = Lua.LUA_TTHREAD;
		checkliveness(LuaState.G(L), obj);
	}

	export function setclvalue(L: LuaState.lua_State, obj: TValue, x: Closure): void {
		obj.value.gc = x;
		obj.tt = Lua.LUA_TFUNCTION;
		checkliveness(LuaState.G(L), obj);
	}

	export function sethvalue(L: LuaState.lua_State, obj: TValue, x: Table): void {
		obj.value.gc = x;
		obj.tt = Lua.LUA_TTABLE;
		checkliveness(LuaState.G(L), obj);
	}

	export function setptvalue(L: LuaState.lua_State, obj: TValue, x: Proto): void {
		obj.value.gc = x;
		obj.tt = LUA_TPROTO;
		checkliveness(LuaState.G(L), obj);
	}

	export function setobj(L: LuaState.lua_State, obj1: TValue, obj2: TValue): void {
		obj1.value.copyFrom(obj2.value);
		obj1.tt = obj2.tt;
		checkliveness(LuaState.G(L), obj1);
	}

	// ** different types of sets, according to destination

	// from stack to (same) stack
	///#define setobjs2s	setobj
	export function setobjs2s(L: LuaState.lua_State, obj: TValue, x: TValue): void {
		setobj(L, obj, x);
	}

	//to stack (not from same stack)
	///#define setobj2s	setobj
	export function setobj2s(L: LuaState.lua_State, obj: TValue, x: TValue): void {
		setobj(L, obj, x);
	}

	///#define setsvalue2s	setsvalue
	export function setsvalue2s(L: LuaState.lua_State, obj: TValue, x: TString): void {
		setsvalue(L, obj, x);
	}

	///#define sethvalue2s	sethvalue
	export function sethvalue2s(L: LuaState.lua_State, obj: TValue, x: Table): void {
		sethvalue(L, obj, x);
	}

	///#define setptvalue2s	setptvalue
	export function setptvalue2s(L: LuaState.lua_State, obj: TValue, x: Proto): void {
		setptvalue(L, obj, x);
	}

	// from table to same table
	///#define setobjt2t	setobj
	export function setobjt2t(L: LuaState.lua_State, obj: TValue, x: TValue): void {
		setobj(L, obj, x);
	}

	// to table
	///#define setobj2t	setobj
	export function setobj2t(L: LuaState.lua_State, obj: TValue, x: TValue): void {
		setobj(L, obj, x);
	}

	// to new object
	///#define setobj2n	setobj
	export function setobj2n(L: LuaState.lua_State, obj: TValue, x: TValue): void {
		setobj(L, obj, x);
	}

	///#define setsvalue2n	setsvalue
	export function setsvalue2n(L: LuaState.lua_State, obj: TValue, x: TString): void {
		setsvalue(L, obj, x);
	}

	export function setttype(obj: TValue, tt: number): void {
		obj.tt = tt;
	}

	export function iscollectable(o: TValue): boolean {
		return (ttype(o) >= Lua.LUA_TSTRING);
	}

	export function getstr(ts: TString): CLib.CharPtr {
		return ts.str;
	}

	export function svalue(o: TValue): CLib.CharPtr { //StkId
		return getstr(rawtsvalue(o));
	}

	export class Udata_uv extends GC.GCObject {
		public metatable: Table = null;
		public env: Table = null;
		public len: number = 0; /*uint*/
	}

	export class Udata extends Udata_uv {
		public uv: Udata_uv = null;

		//public L_Umaxalign dummy;  /* ensures maximum alignment for `local' udata */

		// in the original C code this was allocated alongside the structure memory. it would probably
		// be possible to still do that by allocating memory and pinning it down, but we can do the
		// same thing just as easily by allocating a seperate byte array for it instead.
		public user_data: any = null;

		constructor() {
			super();
			this.uv = this;
		}
	}

	//typedef TValue *StkId;  /* index to stack elements */

	/*
	 ** String headers for string table
	 */
	export class TString_tsv extends GC.GCObject {
		public reserved: number = 0;
		/*FIXME:*/
		public hash: number = 0; /*int*//*uint*/
		public len: number = 0; /*uint*/
	}

	export class TString extends TString_tsv {
		public str: CLib.CharPtr = null;

		//public L_Umaxalign dummy;  /* ensures maximum alignment for strings */

		public getTsv(): TString_tsv {
			return this;
		}

		constructor(str?: CLib.CharPtr) {
			super();
			if (str !== undefined) {
				this.str = str;
			}
		}

		public toString(): string {
			return this.str.toString();
		} // for debugging
	}

	/*
	 ** Function Prototypes
	 */
	export class Proto extends GC.GCObject {
		public protos: Proto[] = null;
		public index: number = 0;

		public k: TValue[] = null;  /* constants used by the function */
		public code: number[] = null;
		public p: Proto[] = null;  /* functions defined inside the function */
		public lineinfo: number[] = null;  /* map from opcodes to source lines */
		public locvars: LocVar[] = null;  /* information about local variables */
		public upvalues: TString[] = null;  /* upvalue names */
		public source: TString = null;
		public sizeupvalues: number = 0;
		public sizek: number = 0;  /* size of `k' */
		public sizecode: number = 0;
		public sizelineinfo: number = 0;
		public sizep: number = 0;  /* size of `p' */
		public sizelocvars: number = 0;
		public linedefined: number = 0;
		public lastlinedefined: number = 0;
		public gclist: LuaState.GCObject = null;
		public nups: number = 0;  /* number of upvalues */
		public numparams: number = 0;
		public is_vararg: number = 0;
		public maxstacksize: number = 0;

		//Proto this[int offset] get
		public get(offset: number): Proto {
			return this.protos[this.index + offset];
		}
	}

	// masks for new-style vararg
	export const VARARG_HASARG = 1;
	export const VARARG_ISVARARG = 2;
	export const VARARG_NEEDSARG = 4;

	export class LocVar {
		public varname: TString = null;
		public startpc: number = 0;  /* first point where variable is active */
		public endpc: number = 0;    /* first point where variable is dead */
	}

	/*
	 ** Upvalues
	 */
	export class UpVal extends GC.GCObject {
		public u: UpVal._u = new UpVal._u();

		public v: TValue = null;  /* points to stack or to its own value */
	}

	export namespace UpVal {
		export class _u {
			public value: TValue = new TValue();  /* the value (when closed) */
			public l: UpVal._u._l = new UpVal._u._l();
		}

		export namespace _u {
			export class _l {
				/* double linked list (when open) */
				public prev: UpVal = null;
				public next: UpVal = null;
			}
		}
	}

	/*
	 ** Closures
	 */
	export class ClosureHeader extends GC.GCObject {
		public isC: number = 0;
		public nupvalues: number = 0;
		public gclist: LuaState.GCObject = null;
		public env: Table = null;
	}

	export class ClosureType {
		private header: ClosureHeader;

		//implicit operator ClosureHeader
		public static toClosureHeader(ctype: ClosureType): ClosureHeader {
			return ctype.header;
		}

		constructor(header: ClosureHeader) {
			this.header = header;
		}

		public getIsC(): number {
			return this.header.isC;
		}

		public setIsC(val: number): void {
			this.header.isC = val;
		}

		public getNupvalues(): number {
			return this.header.nupvalues;
		}

		public setNupvalues(val: number): void {
			this.header.nupvalues = val;
		}

		public getGclist(): LuaState.GCObject {
			return this.header.gclist;
		}

		public setGclist(val: LuaState.GCObject): void {
			this.header.gclist = val;
		}

		public getEnv(): Table {
			return this.header.env;
		}

		public setEnv(val: Table): void {
			this.header.env = val;
		}
	}

	export class CClosure extends ClosureType {
		public f: Lua.lua_CFunction = null;
		public upvalue: TValue[] = null;

		constructor(header: ClosureHeader) {
			super(header);
		}
	}

	export class LClosure extends ClosureType {
		public p: Proto = null;
		public upvals: UpVal[] = null;

		constructor(header: ClosureHeader) {
			super(header);
		}
	}

	export class Closure extends ClosureHeader {
		public c: CClosure = null;
		public l: LClosure = null;

		constructor() {
			super();
			this.c = new CClosure(this);
			this.l = new LClosure(this);
		}
	}

	export function iscfunction(o: TValue): boolean {
		return ((ttype(o) === Lua.LUA_TFUNCTION) && (clvalue(o).c.getIsC() !== 0));
	}

	export function isLfunction(o: TValue): boolean {
		return ((ttype(o) === Lua.LUA_TFUNCTION) && (clvalue(o).c.getIsC() === 0));
	}

	/*
	 ** Tables
	 */
	export class TKey_nk extends TValue {
		public next: Node = null;  /* for chaining */

		constructor(value?: Value, tt?: number, next?: Node) {
			super(value, tt);
			if (next !== undefined) {
				this.next = next;
			}
		}
	}

	export class TKey {
		public nk: TKey_nk = new TKey_nk();

		constructor(a?: TKey | Value, tt?: number, next?: Node) {
			if (a instanceof TKey) {
				this.nk = new TKey_nk(new Value(a.nk.value), a.nk.tt, a.nk.next);
			}
			else if (a instanceof Value) {
				this.nk = new TKey_nk(new Value(a), tt, next);
			}
			else {
				this.nk = new TKey_nk();
			}
		}

		public getTvk(): TValue {
			return this.nk;
		}
	}

	export class Node extends GC.ArrayElement {
		private values: Node[] = null;
		private index: number = -1;

		public static ids: number = 0;
		public id: number = Node.ids++;

		public i_val: TValue = null;
		public i_key: TKey = null;

		public set_index(index: number): void {
			this.index = index;
		}

		public set_array(array: any): void {
			this.values = array as Node[];
			ClassType.Assert(this.values != null);
		}

		constructor(a?: Node | TValue, b?: TKey) {
			super();
			if (a instanceof Node) {
				this.values = a.values;
				this.index = a.index;
				this.i_val = new TValue(a.i_val);
				this.i_key = new TKey(a.i_key);
			}
			else if (a instanceof TValue) {
				this.values = [this];
				this.index = 0;
				this.i_val = a;
				this.i_key = b;
			}
			else {
				this.i_val = new TValue();
				this.i_key = new TKey();
			}
		}

		//Node this[int offset]
		public get(offset: number): Node {
			return this.values[this.index + offset];
		}

		//Node this[uint offset]
		//public Node get(uint offset)
		//{
		//    return this.values[this.index + (int)offset];
		//}

		//operator -
		public static minus(n1: Node, n2: Node): number {
			ClassType.Assert(n1.values === n2.values);
			return n1.index - n2.index;
		}

		public static inc(/*ref*/ node: Node[]): Node {
			node[0] = node[0].get(1);
			return node[0].get(-1);
		}

		public static dec(/*ref*/ node: Node[]): Node {
			node[0] = node[0].get(-1);
			return node[0].get(1);
		}

		//operator >
		public static greaterThan(n1: Node, n2: Node): boolean {
			ClassType.Assert(n1.values === n2.values);
			return n1.index > n2.index;
		}

		//operator >=
		public static greaterEqual(n1: Node, n2: Node): boolean {
			ClassType.Assert(n1.values === n2.values);
			return n1.index >= n2.index;
		}

		//operator <
		public static lessThan(n1: Node, n2: Node): boolean {
			ClassType.Assert(n1.values === n2.values);
			return n1.index < n2.index;
		}

		//operator <=
		public static lessEqual(n1: Node, n2: Node): boolean {
			ClassType.Assert(n1.values === n2.values);
			return n1.index <= n2.index;
		}

		//operator ==
		public static isEqual(n1: Node, n2: Node): boolean {
			const o1: any = (n1 instanceof Node) ? n1 : null;
			const o2: any = (n2 instanceof Node) ? n2 : null;
			if ((o1 === null) && (o2 === null)) {
				return true;
			}
			if (o1 === null) {
				return false;
			}
			if (o2 === null) {
				return false;
			}
			if (n1.values !== n2.values) {
				return false;
			}
			return n1.index === n2.index;
		}

		//operator !=
		public static isNotEqual(n1: Node, n2: Node): boolean {
			//return !(n1 == n2);
			return !Node.isEqual(n1, n2);
		}

		public equals(o: any): boolean {
			//return this == (Node)o;
			return Node.isEqual(this, o as Node);
		}

		public hashCode(): number {
			return 0;
		}
	}

	export class Table extends GC.GCObject {
		public flags: number = 0;
		/* 1<<p means tagmethod(p) is not present */
		public lsizenode: number = 0;  /* log2 of size of `node' array */
		public metatable: Table = null;
		public array: TValue[] = null;  /* array part */
		public node: Node[] = null;
		public lastfree: number = 0;  /* any free position is before this position */
		public gclist: LuaState.GCObject = null;
		public sizearray: number = 0;  /* size of `array' array */
	}

	// ** `module' operation for hashing (size is always a power of 2)

	///#define lmod(s,size) \
	//    (check_exp((size&(size-1))==0, (cast(int, (s) & ((size)-1)))))

	export function twoto(x: number): number {
		return 1 << x;
	}

	export function sizenode(t: Table): number {
		return twoto(t.lsizenode);
	}

	export let luaO_nilobject_: TValue = new TValue(new Value(), Lua.LUA_TNIL);
	export let luaO_nilobject: TValue = luaO_nilobject_;

	export function ceillog2(x: number): number {
		return luaO_log2(Conv.toInt(x - 1)) + 1; //uint
	}

	// ** converts an integer to a "floating point byte", represented as
	// ** (eeeeexxx), where the real value is (1xxx) * 2^(eeeee - 1) if
	// ** eeeee != 0 and (xxx) otherwise.

	export function luaO_int2fb(x: number): number { //uint
		let e = 0; // expoent
		while (x >= 16) {
			x = (x + 1) >> 1;
			e++;
		}
		if (x < 8) {
			return Conv.toInt(x);
		}
		else {
			return ((e + 1) << 3) | (LuaLimits.cast_int(x) - 8);
		}
	}

	// converts back
	export function luaO_fb2int(x: number): number {
		const e = (x >> 3) & 31;
		if (e === 0) {
			return x;
		}
		else {
			return ((x & 7) + 8) << (e - 1);
		}
	}

	const log_2: number[] = [0, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8];

	export function luaO_log2(x: number): number { //uint
		let l = -1;
		while (x >= 256) {
			l += 8;
			x >>= 8;
		}
		return l + log_2[Conv.toInt(x)];
	}

	export function luaO_rawequalObj(t1: TValue, t2: TValue): number {
		if (ttype(t1) !== ttype(t2)) {
			return 0;
		}
		else {
			switch (ttype(t1)) {
				case Lua.LUA_TNIL: {
					return 1;
				}
				case Lua.LUA_TNUMBER: {
					return LuaConf.luai_numeq(nvalue(t1), nvalue(t2)) ? 1 : 0;
				}
				case Lua.LUA_TBOOLEAN: {
					return bvalue(t1) === bvalue(t2) ? 1 : 0; // boolean true must be 1....but not in C# !!
				}
				case Lua.LUA_TLIGHTUSERDATA: {
					return pvalue(t1) === pvalue(t2) ? 1 : 0;
				}
				default: {
					LuaLimits.lua_assert(iscollectable(t1));
					return gcvalue(t1) === gcvalue(t2) ? 1 : 0;
				}
			}
		}
	}

	export function luaO_str2d(s: CLib.CharPtr, result: number[]): number { //lua_Number - out
		const endptr: CLib.CharPtr[] = [new CLib.CharPtr()];
		result[0] = LuaConf.lua_str2number(s, endptr); //out
		if (CLib.CharPtr.isEqual(endptr[0], s)) {
			return 0; // conversion failed
		}
		if (endptr[0].get(0) === 120 || endptr[0].get(0) === 88) { // maybe an hexadecimal constant?  'x' / 'X'
			result[0] = LuaLimits.cast_num(CLib.strtoul(s, endptr, 16)); //out
		}
		if (endptr[0].get(0) === 0) {
			return 1; // most common case
		}
		while (CLib.isspace(endptr[0].get(0))) {
			endptr[0] = endptr[0].next();
		}
		if (endptr[0].get(0) !== 0) {
			return 0; // invalid trailing characters?
		}
		return 1;
	}

	function pushstr(L: LuaState.lua_State, str: CLib.CharPtr): void {
		setsvalue2s(L, L.top, LuaString.luaS_new(L, str));
		LuaDo.incr_top(L);
	}

	// this function handles only `%d', `%c', %f, %p, and `%s' formats
	export function luaO_pushvfstring(L: LuaState.lua_State, fmt: CLib.CharPtr, ...argp: any[]): CLib.CharPtr {
		let parm_index = 0;
		let n = 1;
		pushstr(L, CLib.CharPtr.toCharPtr(""));
		for (;;) {
			const e = CLib.strchr(fmt, 37); // '%'
			if (CLib.CharPtr.isEqual(e, null)) {
				break;
			}
			setsvalue2s(L, L.top, LuaString.luaS_newlstr(L, fmt, CLib.CharPtr.minus(e, fmt))); //(uint)
			LuaDo.incr_top(L);
			switch (e.get(1)) {
				case 115: { // 's'
					const o = argp[parm_index++];
					let s: CLib.CharPtr = (o instanceof CLib.CharPtr) ? o : null;
					if (CLib.CharPtr.isEqual(s, null)) {
						s = CLib.CharPtr.toCharPtr(String(o));
					}
					if (CLib.CharPtr.isEqual(s, null)) {
						s = CLib.CharPtr.toCharPtr("(null)");
					}
					pushstr(L, s);
					break;
				}
				case 99: { // 'c'
					const buff = CLib.CharPtr.toCharPtr(Conv.newChars(2));
					buff.set(0, Conv.toChar(argp[parm_index++] as number));
					buff.set(1, 0);
					pushstr(L, buff);
					break;
				}
				case 100: { // 'd'
					setnvalue(L.top, argp[parm_index++] as number);
					LuaDo.incr_top(L);
					break;
				}
				case 102: { // 'f'
					setnvalue(L.top, argp[parm_index++] as number); //l_uacNumber
					LuaDo.incr_top(L);
					break;
				}
				case 112: { // 'p'
					//CharPtr buff = new char[4*sizeof(void *) + 8]; /* should be enough space for a `%p' */
					const arg = argp[parm_index++];
					const buff = CLib.CharPtr.toCharPtr(Tools.sprintf("0x%08x", (arg != null) ? Tools.objectId(arg) : 0));
					pushstr(L, buff);
					break;
				}
				case 37: { // '%'
					pushstr(L, CLib.CharPtr.toCharPtr("%"));
					break;
				}
				default: {
					const buff = CLib.CharPtr.toCharPtr(Conv.newChars(3));
					buff.set(0, 37);
					buff.set(1, e.get(1));
					buff.set(2, 0);
					pushstr(L, buff);
					break;
				}
			}
			n += 2;
			fmt = CLib.CharPtr.plus(e, 2);
		}
		pushstr(L, fmt);
		LuaVM.luaV_concat(L, n + 1, LuaLimits.cast_int(TValue.minus(L.top, L.base_)) - 1);
		L.top = TValue.minus(L.top, n);
		return svalue(TValue.minus(L.top, 1));
	}

	export function luaO_pushfstring(L: LuaState.lua_State, fmt: CLib.CharPtr, ...args: any[]): CLib.CharPtr {
		return luaO_pushvfstring(L, fmt, ...args);
	}

	export function luaO_chunkid(out_: CLib.CharPtr, source: CLib.CharPtr, bufflen: number): void { //uint
		//out_ = "";
		if (source.get(0) === 61) { // '='
			CLib.strncpy(out_, CLib.CharPtr.plus(source, 1), bufflen); // remove first char  - (int)
			out_.set(bufflen - 1, 0); // ensures null termination
		}
		else {
			// out = "source", or "...source"
			if (source.get(0) === 64) { // '@'
				let l: number; //uint
				source = source.next(); // skip the `@'
				bufflen -= (" '...' ".length + 1); //FIXME: - (uint)
				l = CLib.strlen(source); //(uint)
				CLib.strcpy(out_, CLib.CharPtr.toCharPtr(""));
				if (l > bufflen) {
					source = CLib.CharPtr.plus(source, (l - bufflen)); // get last part of file name
					CLib.strcat(out_, CLib.CharPtr.toCharPtr("..."));
				}
				CLib.strcat(out_, source);
			}
			else {
				// out = [string "string"]
				let len = CLib.strcspn(source, CLib.CharPtr.toCharPtr("\n\r")); // stop at first newline  - uint
				bufflen -= (" [string \"...\"] ".length + 1); //(uint)
				if (len > bufflen) {
					len = bufflen;
				}
				CLib.strcpy(out_, CLib.CharPtr.toCharPtr("[string \""));
				if (source.get(len) !== 0) {
					// must truncate?
					CLib.strncat(out_, source, Conv.toInt(len));
					CLib.strcat(out_, CLib.CharPtr.toCharPtr("..."));
				}
				else {
					CLib.strcat(out_, source);
				}
				CLib.strcat(out_, CLib.CharPtr.toCharPtr("\"]"));
			}
		}
	}
}
