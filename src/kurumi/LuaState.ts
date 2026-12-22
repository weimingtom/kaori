//
// ** $Id: lstate.c,v 2.36.1.2 2008/01/03 15:20:39 roberto Exp $
// ** Global State
// ** See Copyright Notice in lua.h
//

namespace LuaState {
	export import GCObject = GC.GCObject;

	// table of globals
	export function gt(L: lua_State): LuaObject.TValue {
		return L.l_gt;
	}

	// registry
	export function registry(L: lua_State): LuaObject.TValue {
		return G(L).l_registry;
	}

	// extra stack space to handle TM calls and some other extras
	export const EXTRA_STACK = 5;

	export const BASIC_CI_SIZE = 8;

	export const BASIC_STACK_SIZE = (2 * Lua.LUA_MINSTACK);

	export class stringtable {
		public hash: LuaState.GCObject[];
		public nuse: number;  /* number of elements */
		public size: number;
	}

	/*
	** informations about a call
	*/
	export class CallInfo extends GC.ArrayElement {
		private values: CallInfo[] = null;
		private index: number = -1;

		public base_: LuaObject.TValue;  /*StkId*/ /* base for this function */
		public func: LuaObject.TValue;  /*StkId*/ /* function index in the stack */
		public top: LuaObject.TValue;  /*StkId*/ /* top for this function */
		public savedpc: LuaCode.InstructionPtr;
		public nresults: number;  /* expected number of results from this function */
		public tailcalls: number;  /* number of tail calls lost under this entry */

		public set_index(index: number): void {
			this.index = index;
		}

		public set_array(array: any): void {
			this.values = array as CallInfo[];
			ClassType.Assert(this.values !== null);
		}

		public get(offset: number): CallInfo {
			return this.values[this.index + offset];
		}

		public static plus(value: CallInfo, offset: number): CallInfo {
			return value.values[value.index + offset];
		}

		public static minus(value: CallInfo, offset: number): CallInfo;
		public static minus(ci: CallInfo, values: CallInfo[]): number;
		public static minus(ci1: CallInfo, ci2: CallInfo): number;
		public static minus(value: CallInfo, arg: number | CallInfo[] | CallInfo): any {
			if (typeof arg === "number") {
				return value.values[value.index - arg];
			}
			if (Array.isArray(arg)) {
				ClassType.Assert(value.values === arg);
				return value.index;
			}
			ClassType.Assert(value.values === arg.values);
			return value.index - arg.index;
		}

		public static lessThan(ci1: CallInfo, ci2: CallInfo): boolean {
			ClassType.Assert(ci1.values === ci2.values);
			return ci1.index < ci2.index;
		}

		public static lessEqual(ci1: CallInfo, ci2: CallInfo): boolean {
			ClassType.Assert(ci1.values === ci2.values);
			return ci1.index <= ci2.index;
		}

		public static greaterThan(ci1: CallInfo, ci2: CallInfo): boolean {
			ClassType.Assert(ci1.values === ci2.values);
			return ci1.index > ci2.index;
		}

		public static greaterEqual(ci1: CallInfo, ci2: CallInfo): boolean {
			ClassType.Assert(ci1.values === ci2.values);
			return ci1.index >= ci2.index;
		}

		public static inc(/*ref*/ value: CallInfo[]): CallInfo {
			value[0] = value[0].get(1);
			return value[0].get(-1);
		}

		public static dec(/*ref*/ value: CallInfo[]): CallInfo {
			value[0] = value[0].get(-1);
			return value[0].get(1);
		}
	}

	export function curr_func(L: lua_State): LuaObject.Closure {
		return (LuaObject.clvalue(L.ci.func));
	}

	export function ci_func(ci: CallInfo): LuaObject.Closure {
		return (LuaObject.clvalue(ci.func));
	}

	export function f_isLua(ci: CallInfo): boolean {
		return ci_func(ci).c.getIsC() === 0;
	}

	export function isLua(ci: CallInfo): boolean {
		return (LuaObject.ttisfunction((ci).func) && f_isLua(ci));
	}

	/*
	 ** `global state', shared by all threads of this state
	 */
	export class global_State {
		public strt: stringtable = new stringtable(); /* hash table for strings */
		public frealloc: Lua.lua_Alloc;  /* function to reallocate memory */
		public ud: any;         /* auxiliary data to `frealloc' */
		public currentwhite: number;  /*Byte*/ /*lu_byte*/
		public gcstate: number;  /*Byte*/ /*lu_byte*/  /* state of garbage collector */
		public sweepstrgc: number;  /* position of sweep in `strt' */
		public rootgc: LuaState.GCObject;  /* list of all collectable objects */
		public sweepgc: LuaState.GCObjectRef;  /* position of sweep in `rootgc' */
		public gray: LuaState.GCObject;  /* list of gray objects */
		public grayagain: LuaState.GCObject;  /* list of objects to be traversed atomically */
		public weak: LuaState.GCObject;  /* list of weak tables (to be cleared) */
		public tmudata: LuaState.GCObject;  /* last element of list of userdata to be GC */
		public buff: LuaZIO.Mbuffer = new LuaZIO.Mbuffer();  /* temporary buffer for string concatentation */
		public GCthreshold: number;
		public totalbytes: number;  /* number of bytes currently allocated */
		public estimate: number;  /* an estimate of number of bytes actually in use */
		public gcdept: number;  /* how much GC is `behind schedule' */
		public gcpause: number;  /* size of pause between successive GCs */
		public gcstepmul: number;  /* GC `granularity' */
		public panic: Lua.lua_CFunction;  /* to be called in unprotected errors */
		public l_registry: LuaObject.TValue = new LuaObject.TValue();
		public mainthread: lua_State;
		public uvhead: LuaObject.UpVal = new LuaObject.UpVal();  /* head of double-linked list of all open upvalues */
		public mt: LuaObject.Table[] = Conv.newArray<LuaObject.Table>(LuaObject.NUM_TAGS, null as any);  /* metatables for basic types */
		public tmname: LuaObject.TString[] = Conv.newArray<LuaObject.TString>(LuaTM.TMS.TM_N, null as any); // array with tag-method names
	}

	/*
	 ** `per thread' state
	 */
	export class lua_State extends GCObject {
		public status: number; /*Byte*/ /*lu_byte*/
		public top: LuaObject.TValue;  /* first free slot in the stack */
		public base_: LuaObject.TValue;  /* base of current function */
		public l_G: LuaState.global_State;
		public ci: LuaState.CallInfo;  /* call info for current function */
		public savedpc: LuaCode.InstructionPtr = new LuaCode.InstructionPtr();  /* `savedpc' of current function */
		public stack_last: LuaObject.TValue;  /* last free slot in the stack */
		public stack: LuaObject.TValue[];  /* stack base */
		public end_ci: LuaState.CallInfo;  /* points after end of ci array*/
		public base_ci: LuaState.CallInfo[];  /* array of CallInfo's */
		public stacksize: number;
		public size_ci: number;  /* size of array `base_ci' */
		public nCcalls: number;  /* number of nested C calls */
		public baseCcalls: number;  /* nested C calls when resuming coroutine */
		public hookmask: number; /*Byte*/ /*lu_byte*/
		public allowhook: number; /*Byte*/ /*lu_byte*/
		public basehookcount: number;
		public hookcount: number;
		public hook: Lua.lua_Hook;
		public l_gt: LuaObject.TValue = new LuaObject.TValue();  /* table of globals */
		public env: LuaObject.TValue = new LuaObject.TValue();  /* temporary place for environments */
		public openupval: LuaState.GCObject;  /* list of open upvalues in this stack */
		public gclist: LuaState.GCObject;
		public errorJmp: LuaDo.lua_longjmp;  /* current error recover point */
		public errfunc: number;  /* current error handling function (stack index) */
	}

	export function G(L: lua_State): global_State {
		return L.l_G;
	}

	export function G_set(L: lua_State, s: global_State): void {
		L.l_G = s;
	}

	/*
	 ** Union of all collectable objects (not a union anymore in the C# port)
	 */

	/*
	 ** this interface and is used for implementing GCObject references,
	 ** it's used to emulate the behaviour of a C-style GCObject
	 */
	export interface GCObjectRef {
		set(value: LuaState.GCObject): void;
		get(): LuaState.GCObject;
	}

	export class ArrayRef extends GC.ArrayElement implements GCObjectRef {
		// ArrayRef is used to reference GCObject objects in an array, the next two members
		// point to that array and the index of the GCObject element we are referencing
		private array_elements: GCObject[];
		private array_index: number;

		// ArrayRef is itself stored in an array and derived from ArrayElement, the next
		// two members refer to itself i.e. the array and index of it's own instance.
		private vals: ArrayRef[];
		private index: number;

		constructor(array_elements?: GCObject[], array_index?: number) {
			super();
			if (array_elements !== undefined) {
				this.array_elements = array_elements;
				this.array_index = array_index;
			}
			else {
				this.array_elements = null;
				this.array_index = 0;
			}
			this.vals = null;
			this.index = 0;
		}

		public set(value: GCObject): void {
			this.array_elements[this.array_index] = value;
		}

		public get(): GCObject {
			return this.array_elements[this.array_index];
		}

		public set_index(index: number): void {
			this.index = index;
		}

		public set_array(vals: any): void {
			// don't actually need this
			this.vals = vals as ArrayRef[];
			ClassType.Assert(this.vals !== null);
		}
	}

	export class OpenValRef implements LuaState.GCObjectRef {
		private L: LuaState.lua_State;

		constructor(L: LuaState.lua_State) {
			this.L = L;
		}

		public set(value: LuaState.GCObject): void {
			this.L.openupval = value;
		}

		public get(): LuaState.GCObject {
			return this.L.openupval;
		}
	}

	export class RootGCRef implements LuaState.GCObjectRef {
		private g: LuaState.global_State;

		constructor(g: LuaState.global_State) {
			this.g = g;
		}

		public set(value: LuaState.GCObject): void {
			this.g.rootgc = value;
		}

		public get(): LuaState.GCObject {
			return this.g.rootgc;
		}
	}

	export class NextRef implements LuaState.GCObjectRef {
		private header: LuaObject.GCheader;

		constructor(header: LuaObject.GCheader) {
			this.header = header;
		}

		public set(value: LuaState.GCObject): void {
			this.header.next = value;
		}

		public get(): LuaState.GCObject {
			return this.header.next;
		}
	}

	// macros to convert a GCObject into a specific value
	export function rawgco2ts(o: GCObject): LuaObject.TString {
		return LuaLimits.check_exp(o.getGch().tt === Lua.LUA_TSTRING, o.getTs()) as LuaObject.TString;
	}

	export function gco2ts(o: GCObject): LuaObject.TString {
		return (rawgco2ts(o).getTsv()) as LuaObject.TString;
	}

	export function rawgco2u(o: GCObject): LuaObject.Udata {
		return LuaLimits.check_exp(o.getGch().tt === Lua.LUA_TUSERDATA, o.getU()) as LuaObject.Udata;
	}

	export function gco2u(o: GCObject): LuaObject.Udata {
		return (rawgco2u(o).uv) as LuaObject.Udata;
	}

	export function gco2cl(o: GCObject): LuaObject.Closure {
		return LuaLimits.check_exp(o.getGch().tt === Lua.LUA_TFUNCTION, o.getCl()) as LuaObject.Closure;
	}

	export function gco2h(o: GCObject): LuaObject.Table {
		return LuaLimits.check_exp(o.getGch().tt === Lua.LUA_TTABLE, o.getH()) as LuaObject.Table;
	}

	export function gco2p(o: GCObject): LuaObject.Proto {
		return LuaLimits.check_exp(o.getGch().tt === LuaObject.LUA_TPROTO, o.getP()) as LuaObject.Proto;
	}

	export function gco2uv(o: GCObject): LuaObject.UpVal {
		return LuaLimits.check_exp(o.getGch().tt === LuaObject.LUA_TUPVAL, o.getUv()) as LuaObject.UpVal;
	}

	export function ngcotouv(o: GCObject): LuaObject.UpVal {
		return LuaLimits.check_exp((o === null) || (o.getGch().tt === LuaObject.LUA_TUPVAL), o.getUv()) as LuaObject.UpVal;
	}

	export function gco2th(o: GCObject): lua_State {
		return LuaLimits.check_exp(o.getGch().tt === Lua.LUA_TTHREAD, o.getTh()) as lua_State;
	}

	// macro to convert any Lua object into a GCObject
	export function obj2gco(v: any): GCObject {
		return v as GCObject;
	}

	export function state_size(x: any, t: ClassType): number {
		return t.GetMarshalSizeOf() + LuaConf.LUAI_EXTRASPACE; //Marshal.SizeOf(x)
	}

	export function tostate(l: any): lua_State {
		ClassType.Assert(LuaConf.LUAI_EXTRASPACE === 0, "LUAI_EXTRASPACE not supported");
		return l as lua_State;
	}

	/*
	 ** Main thread combines a thread state and the global state
	 */
	export class LG extends lua_State {
		public g: LuaState.global_State = new LuaState.global_State();

		public getL(): lua_State {
			return this;
		}
	}

	function stack_init(L1: lua_State, L: lua_State): void {
		// initialize CallInfo array
		L1.base_ci = LuaMem.luaM_newvector_CallInfo(L, BASIC_CI_SIZE, new ClassType(ClassType.TYPE_CALLINFO));
		L1.ci = L1.base_ci[0];
		L1.size_ci = BASIC_CI_SIZE;
		L1.end_ci = L1.base_ci[L1.size_ci - 1];
		// initialize stack array
		L1.stack = LuaMem.luaM_newvector_TValue(L, BASIC_STACK_SIZE + EXTRA_STACK, new ClassType(ClassType.TYPE_TVALUE));
		L1.stacksize = BASIC_STACK_SIZE + EXTRA_STACK;
		L1.top = L1.stack[0];
		L1.stack_last = L1.stack[L1.stacksize - EXTRA_STACK - 1];
		// initialize first ci
		L1.ci.func = L1.top;
		const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		top[0] = L1.top;
		const ret = LuaObject.TValue.inc(top); //ref - StkId
		L1.top = top[0];
		LuaObject.setnilvalue(ret); // `function' entry for this `ci'
		L1.base_ = L1.ci.base_ = L1.top;
		L1.ci.top = LuaObject.TValue.plus(L1.top, Lua.LUA_MINSTACK);
	}

	function freestack(L: lua_State, L1: lua_State): void {
		LuaMem.luaM_freearray_CallInfo(L, L1.base_ci, new ClassType(ClassType.TYPE_CALLINFO));
		LuaMem.luaM_freearray_TValue(L, L1.stack, new ClassType(ClassType.TYPE_TVALUE));
	}

	//
	//		 ** open parts that may cause memory-allocation errors
	//
	function f_luaopen(L: lua_State, ud: any): void {
		const g = G(L);
		//UNUSED(ud);
		stack_init(L, L); // init stack
		LuaObject.sethvalue(L, gt(L), LuaTable.luaH_new(L, 0, 2)); // table of globals
		LuaObject.sethvalue(L, registry(L), LuaTable.luaH_new(L, 0, 2)); // registry
		LuaString.luaS_resize(L, LuaLimits.MINSTRTABSIZE); // initial size of string table
		LuaTM.luaT_init(L);
		LuaLex.luaX_init(L);
		LuaString.luaS_fix(LuaString.luaS_newliteral(L, CLib.CharPtr.toCharPtr(LuaMem.MEMERRMSG)));
		g.GCthreshold = 4 * g.totalbytes;
	}

	export class f_luaopen_delegate implements LuaDo.Pfunc {
		public exec(L: lua_State, ud: any): void {
			f_luaopen(L, ud);
		}
	}

	function preinit_state(L: lua_State, g: global_State): void {
		G_set(L, g);
		L.stack = null;
		L.stacksize = 0;
		L.errorJmp = null;
		L.hook = null;
		L.hookmask = 0;
		L.basehookcount = 0;
		L.allowhook = 1;
		LuaDebug.resethookcount(L);
		L.openupval = null;
		L.size_ci = 0;
		L.nCcalls = L.baseCcalls = 0;
		L.status = 0;
		L.base_ci = null;
		L.ci = null;
		L.savedpc = new LuaCode.InstructionPtr();
		L.errfunc = 0;
		LuaObject.setnilvalue(gt(L));
	}

	function close_state(L: lua_State): void {
		const g = G(L);
		LuaFunc.luaF_close(L, L.stack[0]); // close all upvalues for this thread
		LuaGC.luaC_freeall(L); // collect all objects
		LuaLimits.lua_assert(g.rootgc === obj2gco(L));
		LuaLimits.lua_assert(g.strt.nuse === 0);
		LuaMem.luaM_freearray_GCObject(L, G(L).strt.hash, new ClassType(ClassType.TYPE_GCOBJECT));
		LuaZIO.luaZ_freebuffer(L, g.buff);
		freestack(L, L);
		LuaLimits.lua_assert(g.totalbytes === CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LG))); //typeof(LG)
		//g.frealloc(g.ud, fromstate(L), (uint)state_size(typeof(LG)), 0);
	}

	//private
	export function luaE_newthread(L: lua_State): lua_State {
		//lua_State L1 = tostate(luaM_malloc(L, state_size(typeof(lua_State))));
		const L1: lua_State = LuaMem.luaM_new_lua_State(L, new ClassType(ClassType.TYPE_LUA_STATE));
		LuaGC.luaC_link(L, obj2gco(L1), Conv.toByte(Lua.LUA_TTHREAD));
		preinit_state(L1, G(L));
		stack_init(L1, L); // init stack
		LuaObject.setobj2n(L, gt(L1), gt(L)); // share table of globals
		L1.hookmask = L.hookmask;
		L1.basehookcount = L.basehookcount;
		L1.hook = L.hook;
		LuaDebug.resethookcount(L1);
		LuaLimits.lua_assert(LuaGC.iswhite(obj2gco(L1)));
		return L1;
	}

	//private
	export function luaE_freethread(L: lua_State, L1: lua_State): void {
		LuaFunc.luaF_close(L1, L1.stack[0]); // close all upvalues for this thread
		LuaLimits.lua_assert(L1.openupval === null);
		LuaConf.luai_userstatefree(L1);
		freestack(L, L1);
		//luaM_freemem(L, fromstate(L1));
	}

	export function lua_newstate(f: Lua.lua_Alloc, ud: any): lua_State {
		let i: number;
		let L: lua_State;
		let g: global_State;
		//object l = f(ud, null, 0, (uint)state_size(typeof(LG)));
		const l = f.exec(new ClassType(ClassType.TYPE_LG)); //typeof(LG)
		if (l === null) {
			return null;
		}
		L = tostate(l);
		g = (((L instanceof LG) ? L : null) as LG).g;
		L.next = null;
		L.tt = Lua.LUA_TTHREAD;
		g.currentwhite = Conv.toByte(LuaGC.bit2mask(LuaGC.WHITE0BIT, LuaGC.FIXEDBIT)); //lu_byte
		L.marked = LuaGC.luaC_white(g);
		let marked = L.marked; // can't pass properties in as ref - lu_byte
		const marked_ref = Conv.newInts(1);
		marked_ref[0] = marked;
		LuaGC.set2bits(marked_ref, LuaGC.FIXEDBIT, LuaGC.SFIXEDBIT); //ref
		marked = marked_ref[0];
		L.marked = marked;
		preinit_state(L, g);
		g.frealloc = f;
		g.ud = ud;
		g.mainthread = L;
		g.uvhead.u.l.prev = g.uvhead;
		g.uvhead.u.l.next = g.uvhead;
		g.GCthreshold = 0; // mark it as unfinished state
		g.strt.size = 0;
		g.strt.nuse = 0;
		g.strt.hash = null;
		LuaObject.setnilvalue(registry(L));
		LuaZIO.luaZ_initbuffer(L, g.buff);
		g.panic = null;
		g.gcstate = LuaGC.GCSpause;
		g.rootgc = obj2gco(L);
		g.sweepstrgc = 0;
		g.sweepgc = new RootGCRef(g);
		g.gray = null;
		g.grayagain = null;
		g.weak = null;
		g.tmudata = null;
		g.totalbytes = CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LG)); //typeof(LG) - uint
		g.gcpause = LuaConf.LUAI_GCPAUSE;
		g.gcstepmul = LuaConf.LUAI_GCMUL;
		g.gcdept = 0;
		for (i = 0; i < LuaObject.NUM_TAGS; i++) {
			g.mt[i] = null;
		}
		if (LuaDo.luaD_rawrunprotected(L, new f_luaopen_delegate(), null) !== 0) {
			// memory allocation error: free partial state
			close_state(L);
			L = null;
		}
		else {
			LuaConf.luai_userstateopen(L);
		}
		return L;
	}

	function callallgcTM(L: lua_State, ud: any): void {
		//UNUSED(ud);
		LuaGC.luaC_callGCTM(L); // call GC metamethods for all udata
	}

	export class callallgcTM_delegate implements LuaDo.Pfunc {
		public exec(L: lua_State, ud: any): void {
			callallgcTM(L, ud);
		}
	}

	export function lua_close(L: lua_State): void {
		L = G(L).mainthread; // only the main thread can be closed
		LuaLimits.lua_lock(L);
		LuaFunc.luaF_close(L, L.stack[0]); // close all upvalues for this thread
		LuaGC.luaC_separateudata(L, 1); // separate udata that have GC metamethods
		L.errfunc = 0; // no error function during GC metamethods
		do {
			// repeat until no more errors
			L.ci = L.base_ci[0];
			L.base_ = L.top = L.ci.base_;
			L.nCcalls = L.baseCcalls = 0;
		} while (LuaDo.luaD_rawrunprotected(L, new callallgcTM_delegate(), null) !== 0);
		LuaLimits.lua_assert(G(L).tmudata === null);
		LuaConf.luai_userstateclose(L);
		close_state(L);
	}
}
