// Java LuaGC.java
//
// ** $Id: lgc.c,v 2.38.1.1 2007/12/27 13:02:25 roberto Exp $
// ** Garbage Collector
// ** See Copyright Notice in lua.h
//

namespace LuaGC {
	// ** Possible states of the Garbage Collector
	export const GCSpause = 0;
	export const GCSpropagate = 1;
	export const GCSsweepstring = 2;
	export const GCSsweep = 3;
	export const GCSfinalize = 4;

	// ** some useful bit tricks
	export function resetbits(x: number[], m: number): number { //lu_byte - ref
		x[0] &= Conv.toByte(~m); //lu_byte
		return x[0];
	}

	export function setbits(x: number[], m: number): number { //lu_byte - ref
		x[0] |= Conv.toByte(m); //lu_byte
		return x[0];
	}

	export function testbits(x: number, m: number): boolean { //lu_byte
		return (x & Conv.toByte(m)) !== 0; //lu_byte
	}

	export function bitmask(b: number): number {
		return 1 << b;
	}

	export function bit2mask(b1: number, b2: number): number {
		return (bitmask(b1) | bitmask(b2));
	}

	export function l_setbit(x: number[], b: number): number { //lu_byte - ref
		return setbits(x, bitmask(b)); //ref
	}

	export function resetbit(x: number[], b: number): number { //lu_byte - ref
		return resetbits(x, bitmask(b)); //ref
	}

	export function testbit(x: number, b: number): boolean { //lu_byte
		return testbits(x, bitmask(b));
	}

	export function set2bits(x: number[], b1: number, b2: number): number { //lu_byte - ref
		return setbits(x, (bit2mask(b1, b2))); //ref
	}

	export function reset2bits(x: number[], b1: number, b2: number): number { //lu_byte - ref
		return resetbits(x, (bit2mask(b1, b2))); //ref
	}

	export function test2bits(x: number, b1: number, b2: number): boolean { //lu_byte
		return testbits(x, (bit2mask(b1, b2)));
	}

	//
	// ** Layout for bit use in `marked' field:
	// ** bit 0 - object is white (type 0)
	// ** bit 1 - object is white (type 1)
	// ** bit 2 - object is black
	// ** bit 3 - for userdata: has been finalized
	// ** bit 3 - for tables: has weak keys
	// ** bit 4 - for tables: has weak values
	// ** bit 5 - object is fixed (should not be collected)
	// ** bit 6 - object is "super" fixed (only the main thread)
	//
	export const WHITE0BIT = 0;
	export const WHITE1BIT = 1;
	export const BLACKBIT = 2;
	export const FINALIZEDBIT = 3;
	export const KEYWEAKBIT = 3;
	export const VALUEWEAKBIT = 4;
	export const FIXEDBIT = 5;
	export const SFIXEDBIT = 6;
	export const WHITEBITS = bit2mask(WHITE0BIT, WHITE1BIT);

	export function iswhite(x: LuaState.GCObject): boolean {
		return test2bits(x.getGch().marked, WHITE0BIT, WHITE1BIT);
	}

	export function isblack(x: LuaState.GCObject): boolean {
		return testbit(x.getGch().marked, BLACKBIT);
	}

	export function isgray(x: LuaState.GCObject): boolean {
		return (!isblack(x) && !iswhite(x));
	}

	export function otherwhite(g: LuaState.global_State): number {
		return g.currentwhite ^ WHITEBITS;
	}

	export function isdead(g: LuaState.global_State, v: LuaState.GCObject): boolean {
		return (v.getGch().marked & otherwhite(g) & WHITEBITS) !== 0;
	}

	export function changewhite(x: LuaState.GCObject): void {
		x.getGch().marked ^= Conv.toByte(WHITEBITS);
	}

	export function gray2black(x: LuaState.GCObject): void {
		const marked_ref = Conv.newInts(1);
		const gcheader: LuaObject.GCheader = x.getGch();
		marked_ref[0] = gcheader.marked;
		l_setbit(marked_ref, BLACKBIT); //ref
		gcheader.marked = marked_ref[0];
	}

	export function valiswhite(x: LuaObject.TValue): boolean {
		return (LuaObject.iscollectable(x) && iswhite(LuaObject.gcvalue(x)));
	}

	export function luaC_white(g: LuaState.global_State): number {
		return Conv.toByte(g.currentwhite & WHITEBITS);
	}

	export function luaC_checkGC(L: LuaState.lua_State): void {
		//condhardstacktests(luaD_reallocstack(L, L.stacksize - EXTRA_STACK - 1));
		//luaD_reallocstack(L, L.stacksize - EXTRA_STACK - 1);
		if (LuaState.G(L).totalbytes >= LuaState.G(L).GCthreshold) {
			luaC_step(L);
		}
	}

	export function luaC_barrier(L: LuaState.lua_State, p: any, v: LuaObject.TValue): void {
		if (valiswhite(v) && isblack(LuaState.obj2gco(p))) {
			luaC_barrierf(L, LuaState.obj2gco(p), LuaObject.gcvalue(v));
		}
	}

	export function luaC_barriert(L: LuaState.lua_State, t: LuaObject.Table, v: LuaObject.TValue): void {
		if (valiswhite(v) && isblack(LuaState.obj2gco(t))) {
			luaC_barrierback(L, t);
		}
	}

	export function luaC_objbarrier(L: LuaState.lua_State, p: any, o: any): void {
		if (iswhite(LuaState.obj2gco(o)) && isblack(LuaState.obj2gco(p))) {
			luaC_barrierf(L, LuaState.obj2gco(p), LuaState.obj2gco(o));
		}
	}

	export function luaC_objbarriert(L: LuaState.lua_State, t: LuaObject.Table, o: any): void {
		if (iswhite(LuaState.obj2gco(o)) && isblack(LuaState.obj2gco(t))) {
			luaC_barrierback(L, t);
		}
	}

	export const GCSTEPSIZE = 1024; //uint
	export const GCSWEEPMAX = 40;
	export const GCSWEEPCOST = 10;
	export const GCFINALIZECOST = 100;

	export let maskmarks = Conv.toByte(~(bitmask(BLACKBIT) | WHITEBITS));

	export function makewhite(g: LuaState.global_State, x: LuaState.GCObject): void {
		x.getGch().marked = Conv.toByte((x.getGch().marked & maskmarks) | luaC_white(g));
	}

	export function white2gray(x: LuaState.GCObject): void {
		const marked_ref = Conv.newInts(1);
		const gcheader: LuaObject.GCheader = x.getGch();
		marked_ref[0] = gcheader.marked;
		reset2bits(marked_ref, WHITE0BIT, WHITE1BIT); //ref
		gcheader.marked = marked_ref[0];
	}

	export function black2gray(x: LuaState.GCObject): void {
		const marked_ref = Conv.newInts(1);
		const gcheader: LuaObject.GCheader = x.getGch();
		marked_ref[0] = gcheader.marked;
		resetbit(marked_ref, BLACKBIT); //ref
		gcheader.marked = marked_ref[0];
	}

	export function stringmark(s: LuaObject.TString): void {
		const marked_ref = Conv.newInts(1);
		const gcheader: LuaObject.GCheader = s.getGch();
		marked_ref[0] = gcheader.marked;
		reset2bits(marked_ref, WHITE0BIT, WHITE1BIT); //ref
		gcheader.marked = marked_ref[0];
	}

	export function isfinalized(u: LuaObject.Udata_uv): boolean {
		return testbit(u.marked, FINALIZEDBIT);
	}

	export function markfinalized(u: LuaObject.Udata_uv): void {
		let marked = u.marked; // can't pass properties in as ref - lu_byte
		const marked_ref = Conv.newInts(1);
		marked_ref[0] = marked;
		l_setbit(marked_ref, FINALIZEDBIT); //ref
		marked = marked_ref[0];
		u.marked = marked;
	}

	export let KEYWEAK = bitmask(KEYWEAKBIT);
	export let VALUEWEAK = bitmask(VALUEWEAKBIT);

	export function markvalue(g: LuaState.global_State, o: LuaObject.TValue): void {
		LuaObject.checkconsistency(o);
		if (LuaObject.iscollectable(o) && iswhite(LuaObject.gcvalue(o))) {
			reallymarkobject(g, LuaObject.gcvalue(o));
		}
	}

	export function markobject(g: LuaState.global_State, t: any): void {
		if (iswhite(LuaState.obj2gco(t))) {
			reallymarkobject(g, LuaState.obj2gco(t));
		}
	}

	export function setthreshold(g: LuaState.global_State): void {
		g.GCthreshold = ((g.estimate / 100) * g.gcpause); //(uint)
	}

	function removeentry(n: LuaObject.Node): void {
		LuaLimits.lua_assert(LuaObject.ttisnil(LuaTable.gval(n)));
		if (LuaObject.iscollectable(LuaTable.gkey(n))) {
			LuaObject.setttype(LuaTable.gkey(n), LuaObject.LUA_TDEADKEY); // dead key; remove it
		}
	}

	function reallymarkobject(g: LuaState.global_State, o: LuaState.GCObject): void {
		LuaLimits.lua_assert(iswhite(o) && !isdead(g, o));
		white2gray(o);
		switch (o.getGch().tt) {
			case Lua.LUA_TSTRING: {
					return;
				}
			case Lua.LUA_TUSERDATA: {
					const mt: LuaObject.Table = LuaState.gco2u(o).metatable;
					gray2black(o); // udata are never gray
					if (mt !== null) {
						markobject(g, mt);
					}
					markobject(g, LuaState.gco2u(o).env);
					return;
				}
			case LuaObject.LUA_TUPVAL: {
					const uv = LuaState.gco2uv(o);
					markvalue(g, uv.v);
					if (uv.v === uv.u.value) { // closed?
						gray2black(o); // open upvalues are never black
					}
					return;
				}
			case Lua.LUA_TFUNCTION: {
					LuaState.gco2cl(o).c.setGclist(g.gray);
					g.gray = o;
					break;
				}
			case Lua.LUA_TTABLE: {
					LuaState.gco2h(o).gclist = g.gray;
					g.gray = o;
					break;
				}
			case Lua.LUA_TTHREAD: {
					LuaState.gco2th(o).gclist = g.gray;
					g.gray = o;
					break;
				}
			case LuaObject.LUA_TPROTO: {
					LuaState.gco2p(o).gclist = g.gray;
					g.gray = o;
					break;
				}
			default: {
					LuaLimits.lua_assert(0);
					break;
				}
		}
	}

	function marktmu(g: LuaState.global_State): void {
		let u = g.tmudata;
		if (u !== null) {
			do {
				u = u.getGch().next;
				makewhite(g, u); // may be marked, if left from previous GC
				reallymarkobject(g, u);
			} while (u !== g.tmudata);
		}
	}

	// move `dead' udata that need finalization to list `tmudata'
	export function luaC_separateudata(L: LuaState.lua_State, all: number): number { //uint
		const g = LuaState.G(L);
		let deadmem = 0; //uint
		let p: LuaState.GCObjectRef = new LuaState.NextRef(g.mainthread);
		let curr: LuaState.GCObject;
		while ((curr = p.get()) !== null) {
			if (!(iswhite(curr) || (all !== 0)) || isfinalized(LuaState.gco2u(curr))) {
				p = new LuaState.NextRef(curr.getGch()); // don't bother with them
			}
			else if (LuaTM.fasttm(L, LuaState.gco2u(curr).metatable, LuaTM.TMS.TM_GC) === null) {
				markfinalized(LuaState.gco2u(curr)); // don't need finalization
				p = new LuaState.NextRef(curr.getGch());
			}
			else {
				// must call its gc method
				deadmem += LuaString.sizeudata(LuaState.gco2u(curr)); //(uint)
				markfinalized(LuaState.gco2u(curr));
				p.set(curr.getGch().next);
				// link `curr' at the end of `tmudata' list
				if (g.tmudata === null) { // list is empty?
					g.tmudata = curr.getGch().next = curr; // creates a circular list
				}
				else {
					curr.getGch().next = g.tmudata.getGch().next;
					g.tmudata.getGch().next = curr;
					g.tmudata = curr;
				}
			}
		}
		return deadmem;
	}

	function traversetable(g: LuaState.global_State, h: LuaObject.Table): number {
		let i: number;
		let weakkey = 0;
		let weakvalue = 0;
		//const
		let mode: LuaObject.TValue;
		if (h.metatable !== null) {
			markobject(g, h.metatable);
		}
		mode = LuaTM.gfasttm(g, h.metatable, LuaTM.TMS.TM_MODE);
		if ((mode !== null) && LuaObject.ttisstring(mode)) {
			// is there a weak mode?
			weakkey = (CLib.CharPtr.isNotEqual(CLib.strchr(LuaObject.svalue(mode), 107), null)) ? 1 : 0; // 'k'
			weakvalue = (CLib.CharPtr.isNotEqual(CLib.strchr(LuaObject.svalue(mode), 118), null)) ? 1 : 0; // 'v'
			if ((weakkey !== 0) || (weakvalue !== 0)) {
				// is really weak?
				h.marked &= Conv.toByte(~(KEYWEAK | VALUEWEAK)); // clear bits
				h.marked |= LuaLimits.cast_byte((weakkey << KEYWEAKBIT) | (weakvalue << VALUEWEAKBIT));
				h.gclist = g.weak; // must be cleared after GC,...
				g.weak = LuaState.obj2gco(h); //... so put in the appropriate list
			}
		}
		if ((weakkey !== 0) && (weakvalue !== 0)) {
			return 1;
		}
		if (weakvalue === 0) {
			i = h.sizearray;
			while ((i--) !== 0) {
				markvalue(g, h.array[i]);
			}
		}
		i = LuaObject.sizenode(h);
		while ((i--) !== 0) {
			const n = LuaTable.gnode(h, i);
			LuaLimits.lua_assert(LuaObject.ttype(LuaTable.gkey(n)) !== LuaObject.LUA_TDEADKEY || LuaObject.ttisnil(LuaTable.gval(n)));
			if (LuaObject.ttisnil(LuaTable.gval(n))) {
				removeentry(n); // remove empty entries
			}
			else {
				LuaLimits.lua_assert(LuaObject.ttisnil(LuaTable.gkey(n)));
				if (weakkey === 0) {
					markvalue(g, LuaTable.gkey(n));
				}
				if (weakvalue === 0) {
					markvalue(g, LuaTable.gval(n));
				}
			}
		}
		return ((weakkey !== 0) || (weakvalue !== 0)) ? 1 : 0;
	}

	//
	// ** All marks are conditional because a GC may happen while the
	// ** prototype is still being created
	//
	function traverseproto(g: LuaState.global_State, f: LuaObject.Proto): void {
		let i: number;
		if (f.source !== null) {
			stringmark(f.source);
		}
		for (i = 0; i < f.sizek; i++) { // mark literals
			markvalue(g, f.k[i]);
		}
		for (i = 0; i < f.sizeupvalues; i++) {
			// mark upvalue names
			if (f.upvalues[i] !== null) {
				stringmark(f.upvalues[i]);
			}
		}
		for (i = 0; i < f.sizep; i++) {
			// mark nested protos
			if (f.p[i] !== null) {
				markobject(g, f.p[i]);
			}
		}
		for (i = 0; i < f.sizelocvars; i++) {
			// mark local-variable names
			if (f.locvars[i].varname !== null) {
				stringmark(f.locvars[i].varname);
			}
		}
	}

	function traverseclosure(g: LuaState.global_State, cl: LuaObject.Closure): void {
		markobject(g, cl.c.getEnv());
		if (cl.c.getIsC() !== 0) {
			let i: number;
			for (i = 0; i < cl.c.getNupvalues(); i++) { // mark its upvalues
				markvalue(g, cl.c.upvalue[i]);
			}
		}
		else {
			let i: number;
			LuaLimits.lua_assert(cl.l.getNupvalues() === cl.l.p.nups);
			markobject(g, cl.l.p);
			for (i = 0; i < cl.l.getNupvalues(); i++) { // mark its upvalues
				markobject(g, cl.l.upvals[i]);
			}
		}
	}

	function checkstacksizes(L: LuaState.lua_State, max: LuaObject.TValue): void { //StkId
		const ci_used = LuaLimits.cast_int(LuaState.CallInfo.minus(L.ci, L.base_ci[0])); // number of `ci' in use
		const s_used = LuaLimits.cast_int(LuaObject.TValue.minus(max, L.stack)); // part of stack in use
		if (L.size_ci > LuaConf.LUAI_MAXCALLS) { // handling overflow?
			return; // do not touch the stacks
		}
		if (4 * ci_used < L.size_ci && 2 * LuaState.BASIC_CI_SIZE < L.size_ci) {
			LuaDo.luaD_reallocCI(L, Conv.toInt(L.size_ci / 2)); // still big enough...
		}
		//condhardstacktests(luaD_reallocCI(L, ci_used + 1));
		if (4 * s_used < L.stacksize && 2 * (LuaState.BASIC_STACK_SIZE + LuaState.EXTRA_STACK) < L.stacksize) {
			LuaDo.luaD_reallocstack(L, Conv.toInt(L.stacksize / 2)); // still big enough...
		}
		//condhardstacktests(luaD_reallocstack(L, s_used));
	}

	function traversestack(g: LuaState.global_State, l: LuaState.lua_State): void {
		const o = Conv.newArray<LuaObject.TValue>(1, null as any); //StkId
		o[0] = new LuaObject.TValue();
		let lim: LuaObject.TValue; //StkId
		const ci = Conv.newArray<LuaState.CallInfo>(1, null as any);
		ci[0] = new LuaState.CallInfo();
		markvalue(g, LuaState.gt(l));
		lim = l.top;
		for (ci[0] = l.base_ci[0]; LuaState.CallInfo.lessEqual(ci[0], l.ci); LuaState.CallInfo.inc(ci)) { //ref
			LuaLimits.lua_assert(LuaObject.TValue.lessEqual(ci[0].top, l.stack_last));
			if (LuaObject.TValue.lessThan(lim, ci[0].top)) {
				lim = ci[0].top;
			}
			// C advances a pointer and compares it; JS's CallInfo.inc dereferences
			// the next slot, which would be out of bounds after the last ci.
			if (ci[0] === l.ci) break;
		}
		for (o[0] = l.stack[0]; LuaObject.TValue.lessThan(o[0], l.top); LuaObject.TValue.inc(o)) { //ref - StkId
			markvalue(g, o[0]);
		}
		for (; LuaObject.TValue.lessEqual(o[0], lim); LuaObject.TValue.inc(o)) { //ref - StkId
			LuaObject.setnilvalue(o[0]);
		}
		checkstacksizes(l, lim);
	}

	//
	// ** traverse one gray object, turning it to black.
	// ** Returns `quantity' traversed.
	//
	function propagatemark(g: LuaState.global_State): number { //l_mem - Int32
		const o = g.gray;
		LuaLimits.lua_assert(isgray(o));
		gray2black(o);
		switch (o.getGch().tt) {
			case Lua.LUA_TTABLE: {
					const h = LuaState.gco2h(o);
					g.gray = h.gclist;
					if (traversetable(g, h) !== 0) { // table is weak?
						black2gray(o); // keep it gray
					}
					return CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TABLE)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TVALUE)) * h.sizearray + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_NODE)) * LuaObject.sizenode(h); //typeof(Node) - typeof(TValue) - typeof(Table)
				}
			case Lua.LUA_TFUNCTION: {
					const cl = LuaState.gco2cl(o);
					g.gray = cl.c.getGclist();
					traverseclosure(g, cl);
					return (cl.c.getIsC() !== 0) ? LuaFunc.sizeCclosure(cl.c.getNupvalues()) : LuaFunc.sizeLclosure(cl.l.getNupvalues());
				}
			case Lua.LUA_TTHREAD: {
					const th = LuaState.gco2th(o);
					g.gray = th.gclist;
					th.gclist = g.grayagain;
					g.grayagain = o;
					black2gray(o);
					traversestack(g, th);
					//typeof(lua_State)
					//typeof(TValue)
					//typeof(CallInfo)
					return CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LUA_STATE)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TVALUE)) * th.stacksize + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CALLINFO)) * th.size_ci;
				}
			case LuaObject.LUA_TPROTO: {
					const p = LuaState.gco2p(o);
					g.gray = p.gclist;
					traverseproto(g, p);
					//typeof(Proto)
					//typeof(long/*UInt32*//*Instruction*/)
					//typeof(Proto)
					//typeof(TValue)
					//typeof(int)
					//typeof(LocVar)
					//typeof(TString)
					return CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_PROTO)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LONG)) * p.sizecode + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_PROTO)) * p.sizep + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TVALUE)) * p.sizek + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_INT)) * p.sizelineinfo + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LOCVAR)) * p.sizelocvars + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TSTRING)) * p.sizeupvalues;
				}
			default: {
					LuaLimits.lua_assert(0);
					return 0;
				}
		}
	}

	function propagateall(g: LuaState.global_State): number { //uint
		let m = 0; //uint
		while (g.gray !== null) {
			m += propagatemark(g); //(uint)
		}
		return m;
	}

	//
	// ** The next function tells whether a key or value can be cleared from
	// ** a weak table. Non-collectable objects are never removed from weak
	// ** tables. Strings behave as `values', so are never removed too. for
	// ** other objects: if really collected, cannot keep them; for userdata
	// ** being finalized, keep them in keys, but not in values
	//
	function iscleared(o: LuaObject.TValue, iskey: boolean): boolean {
		if (!LuaObject.iscollectable(o)) {
			return false;
		}
		if (LuaObject.ttisstring(o)) {
			stringmark(LuaObject.rawtsvalue(o)); // strings are `values', so are never weak
			return false;
		}
		return iswhite(LuaObject.gcvalue(o)) || (LuaObject.ttisuserdata(o) && (!iskey && isfinalized(LuaObject.uvalue(o))));
	}

	//
	// ** clear collected entries from weaktables
	//
	function cleartable(l: LuaState.GCObject): void {
		while (l !== null) {
			const h = LuaState.gco2h(l);
			let i = h.sizearray;
			LuaLimits.lua_assert(testbit(h.marked, VALUEWEAKBIT) || testbit(h.marked, KEYWEAKBIT));
			if (testbit(h.marked, VALUEWEAKBIT)) {
				while (i-- !== 0) {
					const o = h.array[i];
					if (iscleared(o, false)) { // value was collected?
						LuaObject.setnilvalue(o); // remove value
					}
				}
			}
			i = LuaObject.sizenode(h);
			while (i-- !== 0) {
				const n = LuaTable.gnode(h, i);
				if (!LuaObject.ttisnil(LuaTable.gval(n)) && (iscleared(LuaTable.key2tval(n), true) || iscleared(LuaTable.gval(n), false))) { // non-empty entry?
					LuaObject.setnilvalue(LuaTable.gval(n)); // remove value...
					removeentry(n); // remove entry from Table
				}
			}
			l = h.gclist;
		}
	}

	function freeobj(L: LuaState.lua_State, o: LuaState.GCObject): void {
		switch (o.getGch().tt) {
			case LuaObject.LUA_TPROTO: {
					LuaFunc.luaF_freeproto(L, LuaState.gco2p(o));
					break;
				}
			case Lua.LUA_TFUNCTION: {
					LuaFunc.luaF_freeclosure(L, LuaState.gco2cl(o));
					break;
				}
			case LuaObject.LUA_TUPVAL: {
					LuaFunc.luaF_freeupval(L, LuaState.gco2uv(o));
					break;
				}
			case Lua.LUA_TTABLE: {
					LuaTable.luaH_free(L, LuaState.gco2h(o));
					break;
				}
			case Lua.LUA_TTHREAD: {
					LuaLimits.lua_assert(LuaState.gco2th(o) !== L && LuaState.gco2th(o) !== LuaState.G(L).mainthread);
					LuaState.luaE_freethread(L, LuaState.gco2th(o));
					break;
				}
			case Lua.LUA_TSTRING: {
					LuaState.G(L).strt.nuse--;
					LuaMem.SubtractTotalBytes(L, LuaString.sizestring(LuaState.gco2ts(o)));
					LuaMem.luaM_freemem_TString(L, LuaState.gco2ts(o), new ClassType(ClassType.TYPE_TSTRING));
					break;
				}
			case Lua.LUA_TUSERDATA: {
					LuaMem.SubtractTotalBytes(L, LuaString.sizeudata(LuaState.gco2u(o)));
					LuaMem.luaM_freemem_Udata(L, LuaState.gco2u(o), new ClassType(ClassType.TYPE_UDATA));
					break;
				}
			default: {
					LuaLimits.lua_assert(0);
					break;
				}
		}
	}

	export function sweepwholelist(L: LuaState.lua_State, p: LuaState.GCObjectRef): void {
		sweeplist(L, p, LuaLimits.MAX_LUMEM);
	}

	function sweeplist(L: LuaState.lua_State, p: LuaState.GCObjectRef, count: number): LuaState.GCObjectRef { //lu_mem - UInt32
		let curr: LuaState.GCObject;
		const g = LuaState.G(L);
		const deadmask = otherwhite(g);
		while ((curr = p.get()) !== null && count-- > 0) {
			if (curr.getGch().tt === Lua.LUA_TTHREAD) { // sweep open upvalues of each thread
				sweepwholelist(L, new LuaState.OpenValRef(LuaState.gco2th(curr)));
			}
			if (((curr.getGch().marked ^ WHITEBITS) & deadmask) !== 0) {
				// not dead?
				LuaLimits.lua_assert(isdead(g, curr) || testbit(curr.getGch().marked, FIXEDBIT));
				makewhite(g, curr); // make it white (for next cycle)
				p = new LuaState.NextRef(curr.getGch());
			}
			else {
				// must erase `curr'
				LuaLimits.lua_assert(isdead(g, curr) || deadmask === bitmask(SFIXEDBIT));
				p.set(curr.getGch().next);
				if (curr === g.rootgc) { // is the first element of the list?
					g.rootgc = curr.getGch().next; // adjust first
				}
				freeobj(L, curr);
			}
		}
		return p;
	}

	function checkSizes(L: LuaState.lua_State): void {
		const g = LuaState.G(L);
		// check size of string hash
		if (g.strt.nuse < Conv.toLong(Conv.toInt(g.strt.size / 4)) && g.strt.size > LuaLimits.MINSTRTABSIZE * 2) { //lu_int32 - UInt32
			LuaString.luaS_resize(L, Conv.toInt(g.strt.size / 2)); // table is too big
		}
		// check size of buffer
		if (LuaZIO.luaZ_sizebuffer(g.buff) > LuaLimits.LUA_MINBUFFER * 2) {
			// buffer too big?
			const newsize = Conv.toInt(LuaZIO.luaZ_sizebuffer(g.buff) / 2); //uint
			LuaZIO.luaZ_resizebuffer(L, g.buff, newsize); //(int)
		}
	}

	function GCTM(L: LuaState.lua_State): void {
		const g = LuaState.G(L);
		const o = g.tmudata.getGch().next; // get first element
		const udata = LuaState.rawgco2u(o);
		let tm: LuaObject.TValue;
		// remove udata from `tmudata'
		if (o === g.tmudata) { // last element?
			g.tmudata = null;
		}
		else {
			g.tmudata.getGch().next = udata.uv.next;
		}
		udata.uv.next = g.mainthread.next; // return it to `root' list
		g.mainthread.next = o;
		makewhite(g, o);
		tm = LuaTM.fasttm(L, udata.uv.metatable, LuaTM.TMS.TM_GC);
		if (tm !== null) {
			const oldah = L.allowhook; //lu_byte
			const oldt = Conv.toLong(g.GCthreshold); //lu_mem - UInt32 - lu_mem - UInt32
			L.allowhook = 0; // stop debug hooks during GC tag method
			g.GCthreshold = 2 * g.totalbytes; // avoid GC steps
			LuaObject.setobj2s(L, L.top, tm);
			LuaObject.setuvalue(L, LuaObject.TValue.plus(L.top, 1), udata);
			L.top = LuaObject.TValue.plus(L.top, 2);
			LuaDo.luaD_call(L, LuaObject.TValue.minus(L.top, 2), 0);
			L.allowhook = oldah; // restore hooks
			g.GCthreshold = oldt; // restore threshold  - (uint)
		}
	}

	//
	// ** Call all GC tag methods
	//
	export function luaC_callGCTM(L: LuaState.lua_State): void {
		while (LuaState.G(L).tmudata !== null) {
			GCTM(L);
		}
	}

	export function luaC_freeall(L: LuaState.lua_State): void {
		const g = LuaState.G(L);
		let i: number;
		g.currentwhite = Conv.toByte(WHITEBITS | bitmask(SFIXEDBIT)); // mask to collect all elements
		sweepwholelist(L, new LuaState.RootGCRef(g));
		for (i = 0; i < g.strt.size; i++) { // free all string lists
			sweepwholelist(L, new LuaState.ArrayRef(g.strt.hash, i));
		}
	}

	function markmt(g: LuaState.global_State): void {
		let i: number;
		for (i = 0; i < LuaObject.NUM_TAGS; i++) {
			if (g.mt[i] !== null) {
				markobject(g, g.mt[i]);
			}
		}
	}

	// mark root set
	function markroot(L: LuaState.lua_State): void {
		const g = LuaState.G(L);
		g.gray = null;
		g.grayagain = null;
		g.weak = null;
		markobject(g, g.mainthread);
		// make global table be traversed before main stack
		markvalue(g, LuaState.gt(g.mainthread));
		markvalue(g, LuaState.registry(L));
		markmt(g);
		g.gcstate = GCSpropagate;
	}

	function remarkupvals(g: LuaState.global_State): void {
		let uv: LuaObject.UpVal;
		for (uv = g.uvhead.u.l.next; uv !== g.uvhead; uv = uv.u.l.next) {
			LuaLimits.lua_assert(uv.u.l.next.u.l.prev === uv && uv.u.l.prev.u.l.next === uv);
			if (isgray(LuaState.obj2gco(uv))) {
				markvalue(g, uv.v);
			}
		}
	}

	function atomic(L: LuaState.lua_State): void {
		const g = LuaState.G(L);
		let udsize: number; // total size of userdata to be finalized  - uint
		// remark occasional upvalues of (maybe) dead threads
		remarkupvals(g);
		// traverse objects cautch by write barrier and by 'remarkupvals'
		propagateall(g);
		// remark weak tables
		g.gray = g.weak;
		g.weak = null;
		LuaLimits.lua_assert(!iswhite(LuaState.obj2gco(g.mainthread)));
		markobject(g, L); // mark running thread
		markmt(g); // mark basic metatables (again)
		propagateall(g);
		// remark gray again
		g.gray = g.grayagain;
		g.grayagain = null;
		propagateall(g);
		udsize = luaC_separateudata(L, 0); // separate userdata to be finalized
		marktmu(g); // mark `preserved' userdata
		udsize += propagateall(g); // remark, to propagate `preserveness'
		cleartable(g.weak); // remove collected objects from weak tables
		// flip current white
		g.currentwhite = LuaLimits.cast_byte(otherwhite(g));
		g.sweepstrgc = 0;
		g.sweepgc = new LuaState.RootGCRef(g);
		g.gcstate = GCSsweepstring;
		g.estimate = g.totalbytes - udsize; // first estimate
	}

	function singlestep(L: LuaState.lua_State): number { //l_mem - Int32
		const g = LuaState.G(L);
		//lua_checkmemory(L);
		switch (g.gcstate) {
			case GCSpause: {
					markroot(L); // start a new collection
					return 0;
				}
			case GCSpropagate: {
					if (g.gray !== null) {
						return propagatemark(g);
					}
					else {
						// no more `gray' objects
						atomic(L); // finish mark phase
						return 0;
					}
				}
			case GCSsweepstring: {
					const old = Conv.toLong(g.totalbytes); //lu_mem - UInt32 - lu_mem - UInt32
					sweepwholelist(L, new LuaState.ArrayRef(g.strt.hash, g.sweepstrgc++));
					if (g.sweepstrgc >= g.strt.size) { // nothing more to sweep?
						g.gcstate = GCSsweep; // end sweep-string phase
					}
					LuaLimits.lua_assert(old >= g.totalbytes);
					g.estimate -= (old - g.totalbytes); //(uint)
					return GCSWEEPCOST;
				}
			case GCSsweep: {
					const old = Conv.toLong(g.totalbytes); //lu_mem - UInt32 - lu_mem - UInt32
					g.sweepgc = sweeplist(L, g.sweepgc, GCSWEEPMAX);
					if (g.sweepgc.get() === null) {
						// nothing more to sweep?
						checkSizes(L);
						g.gcstate = GCSfinalize; // end sweep phase
					}
					LuaLimits.lua_assert(old >= g.totalbytes);
					g.estimate -= (old - g.totalbytes); //(uint)
					return GCSWEEPMAX * GCSWEEPCOST;
				}
			case GCSfinalize: {
					if (g.tmudata !== null) {
						GCTM(L);
						if (g.estimate > GCFINALIZECOST) {
							g.estimate -= GCFINALIZECOST;
						}
						return GCFINALIZECOST;
					}
					else {
						g.gcstate = GCSpause; // end collection
						g.gcdept = 0;
						return 0;
					}
				}
			default: {
					LuaLimits.lua_assert(0);
					return 0;
				}
		}
	}

	export function luaC_step(L: LuaState.lua_State): void {
		const g = LuaState.G(L);
		let lim = Conv.toInt(Conv.toInt(GCSTEPSIZE / 100) * g.gcstepmul); //l_mem - Int32 - l_mem - Int32
		if (lim === 0) {
			lim = Conv.toInt((LuaLimits.MAX_LUMEM - 1) / 2); // no limit  - l_mem - Int32
		}
		g.gcdept += g.totalbytes - g.GCthreshold;
		do {
			lim -= singlestep(L);
			if (g.gcstate === GCSpause) {
				break;
			}
		} while (lim > 0);
		if (g.gcstate !== GCSpause) {
			if (g.gcdept < GCSTEPSIZE) {
				g.GCthreshold = g.totalbytes + GCSTEPSIZE; // - lim/g.gcstepmul;
			}
			else {
				g.gcdept -= GCSTEPSIZE;
				g.GCthreshold = g.totalbytes;
			}
		}
		else {
			LuaLimits.lua_assert(g.totalbytes >= g.estimate);
			setthreshold(g);
		}
	}

	export function luaC_fullgc(L: LuaState.lua_State): void {
		const g = LuaState.G(L);
		if (g.gcstate <= GCSpropagate) {
			// reset sweep marks to sweep all elements (returning them to white)
			g.sweepstrgc = 0;
			g.sweepgc = new LuaState.RootGCRef(g);
			// reset other collector lists
			g.gray = null;
			g.grayagain = null;
			g.weak = null;
			g.gcstate = GCSsweepstring;
		}
		LuaLimits.lua_assert(g.gcstate !== GCSpause && g.gcstate !== GCSpropagate);
		// finish any pending sweep phase
		while (g.gcstate !== GCSfinalize) {
			LuaLimits.lua_assert(g.gcstate === GCSsweepstring || g.gcstate === GCSsweep);
			singlestep(L);
		}
		markroot(L);
		while ((g.gcstate as number) !== GCSpause) {
			singlestep(L);
		}
		setthreshold(g);
	}

	export function luaC_barrierf(L: LuaState.lua_State, o: LuaState.GCObject, v: LuaState.GCObject): void {
		const g = LuaState.G(L);
		LuaLimits.lua_assert(isblack(o) && iswhite(v) && !isdead(g, v) && !isdead(g, o));
		LuaLimits.lua_assert(g.gcstate !== GCSfinalize && g.gcstate !== GCSpause);
		LuaLimits.lua_assert(LuaObject.ttype(o.getGch()) !== Lua.LUA_TTABLE);
		// must keep invariant?
		if (g.gcstate === GCSpropagate) {
			reallymarkobject(g, v); // restore invariant
		}
		else { // don't mind
			makewhite(g, o); // mark as white just to avoid other barriers
		}
	}

	export function luaC_barrierback(L: LuaState.lua_State, t: LuaObject.Table): void {
		const g = LuaState.G(L);
		const o = LuaState.obj2gco(t);
		LuaLimits.lua_assert(isblack(o) && !isdead(g, o));
		LuaLimits.lua_assert(g.gcstate !== GCSfinalize && g.gcstate !== GCSpause);
		black2gray(o); // make table gray (again)
		t.gclist = g.grayagain;
		g.grayagain = o;
	}

	export function luaC_link(L: LuaState.lua_State, o: LuaState.GCObject, tt: number): void { //lu_byte
		const g = LuaState.G(L);
		o.getGch().next = g.rootgc;
		g.rootgc = o;
		o.getGch().marked = luaC_white(g);
		o.getGch().tt = tt;
	}

	export function luaC_linkupval(L: LuaState.lua_State, uv: LuaObject.UpVal): void {
		const g = LuaState.G(L);
		const o = LuaState.obj2gco(uv);
		o.getGch().next = g.rootgc; // link upvalue into `rootgc' list
		g.rootgc = o;
		if (isgray(o)) {
			if (g.gcstate === GCSpropagate) {
				gray2black(o); // closed upvalues need barrier
				luaC_barrier(L, uv, uv.v);
			}
			else {
				// sweep phase: sweep it (turning it into white)
				makewhite(g, o);
				LuaLimits.lua_assert(g.gcstate !== GCSfinalize && g.gcstate !== GCSpause);
			}
		}
	}
}
