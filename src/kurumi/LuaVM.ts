// Java LuaVM.java
//
// ** $Id: lvm.c,v 2.63.1.3 2007/12/28 15:32:23 roberto Exp $
// ** Lua virtual machine
// ** See Copyright Notice in lua.h

namespace LuaVM {
	export function tostring(L: LuaState.lua_State, o: LuaObject.TValue): number { //StkId
		return ((LuaObject.ttype(o) === Lua.LUA_TSTRING) || (luaV_tostring(L, o) !== 0)) ? 1 : 0;
	}

	export function tonumber(o: LuaObject.TValue[], n: LuaObject.TValue): number { //StkId - ref
		return ((LuaObject.ttype(o[0]) === Lua.LUA_TNUMBER || ((o[0] = luaV_tonumber(o[0], n)) !== null))) ? 1 : 0;
	}

	export function equalobj(L: LuaState.lua_State, o1: LuaObject.TValue, o2: LuaObject.TValue): number {
		return ((LuaObject.ttype(o1) === LuaObject.ttype(o2)) && (luaV_equalval(L, o1, o2) !== 0)) ? 1 : 0;
	}

	// limit for table tag-method chains (to avoid loops)
	export const MAXTAGLOOP = 100;

	export function luaV_tonumber(obj: LuaObject.TValue, n: LuaObject.TValue): LuaObject.TValue {
		const num: number[] = Conv.newInts(1); //lua_Number
		if (LuaObject.ttisnumber(obj)) {
			return obj;
		}
		if (LuaObject.ttisstring(obj) && (LuaObject.luaO_str2d(LuaObject.svalue(obj), num) !== 0)) { //out
			LuaObject.setnvalue(n, num[0]);
			return n;
		}
		else {
			return null;
		}
	}


	export function luaV_tostring(L: LuaState.lua_State, obj: LuaObject.TValue): number { //StkId
		if (!LuaObject.ttisnumber(obj)) {
			return 0;
		}
		else {
			const n = LuaObject.nvalue(obj); //lua_Number
			const s = LuaConf.lua_number2str(n);
			LuaObject.setsvalue2s(L, obj, LuaString.luaS_new(L, s));
			return 1;
		}
	}


	function traceexec(L: LuaState.lua_State, pc: LuaCode.InstructionPtr): void {
		const mask = L.hookmask; //lu_byte
		const oldpc = LuaCode.InstructionPtr.Assign(L.savedpc);
		L.savedpc = LuaCode.InstructionPtr.Assign(pc);
		if (((mask & Lua.LUA_MASKCOUNT) !== 0) && (L.hookcount === 0)) {
			LuaDebug.resethookcount(L);
			LuaDo.luaD_callhook(L, Lua.LUA_HOOKCOUNT, -1);
		}
		if ((mask & Lua.LUA_MASKLINE) !== 0) {
			const p = LuaState.ci_func(L.ci).l.p;
			const npc = LuaDebug.pcRel(pc, p);
			const newline = LuaDebug.getline(p, npc);
//                 call linehook when enter a new function, when jump back (loop),
//			   or when enter a new line
			if (npc === 0 || LuaCode.InstructionPtr.lessEqual(pc, oldpc) || newline !== LuaDebug.getline(p, LuaDebug.pcRel(oldpc, p))) {
				LuaDo.luaD_callhook(L, Lua.LUA_HOOKLINE, newline);
			}
		}
	}

	function callTMres(L: LuaState.lua_State, res: LuaObject.TValue, f: LuaObject.TValue, p1: LuaObject.TValue, p2: LuaObject.TValue): void { //StkId
		const result = LuaDo.savestack(L, res); //ptrdiff_t - Int32
		LuaObject.setobj2s(L, L.top, f); // push function
		LuaObject.setobj2s(L, LuaObject.TValue.plus(L.top, 1), p1); // 1st argument
		LuaObject.setobj2s(L, LuaObject.TValue.plus(L.top, 2), p2); // 2nd argument
		LuaDo.luaD_checkstack(L, 3);
		L.top = LuaObject.TValue.plus(L.top, 3);
		LuaDo.luaD_call(L, LuaObject.TValue.minus(L.top, 3), 1);
		res = LuaDo.restorestack(L, result);
		const top = Conv.newArray<LuaObject.TValue>(1, null as any);
		top[0] = L.top;
		//StkId
		LuaObject.TValue.dec(top); //ref
		L.top = top[0];
		LuaObject.setobjs2s(L, res, L.top);
	}

	function callTM(L: LuaState.lua_State, f: LuaObject.TValue, p1: LuaObject.TValue, p2: LuaObject.TValue, p3: LuaObject.TValue): void {
		LuaObject.setobj2s(L, L.top, f); // push function
		LuaObject.setobj2s(L, LuaObject.TValue.plus(L.top, 1), p1); // 1st argument
		LuaObject.setobj2s(L, LuaObject.TValue.plus(L.top, 2), p2); // 2nd argument
		LuaObject.setobj2s(L, LuaObject.TValue.plus(L.top, 3), p3); // 3th argument
		LuaDo.luaD_checkstack(L, 4);
		L.top = LuaObject.TValue.plus(L.top, 4);
		LuaDo.luaD_call(L, LuaObject.TValue.minus(L.top, 4), 0);
	}


	export function luaV_gettable(L: LuaState.lua_State, t: LuaObject.TValue, key: LuaObject.TValue, val: LuaObject.TValue): void { //StkId
		let loop: number;
		for (loop = 0; loop < MAXTAGLOOP; loop++) {
			let tm: LuaObject.TValue = null;
			if (LuaObject.ttistable(t)) {
				// `t' is a table?
				const h = LuaObject.hvalue(t);
				const res = LuaTable.luaH_get(h, key); // do a primitive get
				if (!LuaObject.ttisnil(res) || (tm = LuaTM.fasttm(L, h.metatable, LuaTM.TMS.TM_INDEX)) === null) { // result is no nil?
					// or no TM?
					LuaObject.setobj2s(L, val, res);
					return;
				}
				// else will try the tag method
			}
			else if (LuaObject.ttisnil(tm = LuaTM.luaT_gettmbyobj(L, t, LuaTM.TMS.TM_INDEX))) {
				LuaDebug.luaG_typeerror(L, t, CLib.CharPtr.toCharPtr("index"));
			}
			if (LuaObject.ttisfunction(tm)) {
				callTMres(L, val, tm, t, key);
				return;
			}
			t = tm; // else repeat with `tm'
		}
		LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("loop in gettable"));
	}

	export function luaV_settable(L: LuaState.lua_State, t: LuaObject.TValue, key: LuaObject.TValue, val: LuaObject.TValue): void { //StkId
		let loop: number;

		for (loop = 0; loop < MAXTAGLOOP; loop++) {
			let tm: LuaObject.TValue = null;
			if (LuaObject.ttistable(t)) {
				// `t' is a table?
				const h = LuaObject.hvalue(t);
				const oldval = LuaTable.luaH_set(L, h, key); // do a primitive set
				if (!LuaObject.ttisnil(oldval) || (tm = LuaTM.fasttm(L, h.metatable, LuaTM.TMS.TM_NEWINDEX)) === null) { // result is no nil?
					// or no TM?
					LuaObject.setobj2t(L, oldval, val);
					LuaGC.luaC_barriert(L, h, val);
					return;
				}
				// else will try the tag method
			}
			else if (LuaObject.ttisnil(tm = LuaTM.luaT_gettmbyobj(L, t, LuaTM.TMS.TM_NEWINDEX))) {
				LuaDebug.luaG_typeerror(L, t, CLib.CharPtr.toCharPtr("index"));
			}
			if (LuaObject.ttisfunction(tm)) {
				callTM(L, tm, t, key, val);
				return;
			}
			t = tm; // else repeat with `tm'
		}
		LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("loop in settable"));
	}

	function call_binTM(L: LuaState.lua_State, p1: LuaObject.TValue, p2: LuaObject.TValue, res: LuaObject.TValue, event_: LuaTM.TMS): number { //StkId
		let tm = LuaTM.luaT_gettmbyobj(L, p1, event_); // try first operand
		if (LuaObject.ttisnil(tm)) {
			tm = LuaTM.luaT_gettmbyobj(L, p2, event_); // try second operand
		}
		if (LuaObject.ttisnil(tm)) {
			return 0;
		}
		callTMres(L, res, tm, p1, p2);
		return 1;
	}

	function get_compTM(L: LuaState.lua_State, mt1: LuaObject.Table, mt2: LuaObject.Table, event_: LuaTM.TMS): LuaObject.TValue {
		const tm1 = LuaTM.fasttm(L, mt1, event_);
		let tm2: LuaObject.TValue;
		if (tm1 === null) {
			return null; // no metamethod
		}
		if (mt1 === mt2) {
			return tm1; // same metatables => same metamethods
		}
		tm2 = LuaTM.fasttm(L, mt2, event_);
		if (tm2 === null) {
			return null; // no metamethod
		}
		if (LuaObject.luaO_rawequalObj(tm1, tm2) !== 0) { // same metamethods?
			return tm1;
		}
		return null;
	}

	function call_orderTM(L: LuaState.lua_State, p1: LuaObject.TValue, p2: LuaObject.TValue, event_: LuaTM.TMS): number {
		const tm1 = LuaTM.luaT_gettmbyobj(L, p1, event_);
		let tm2: LuaObject.TValue;
		if (LuaObject.ttisnil(tm1)) {
			return -1; // no metamethod?
		}
		tm2 = LuaTM.luaT_gettmbyobj(L, p2, event_);
		if (LuaObject.luaO_rawequalObj(tm1, tm2) === 0) { // different metamethods?
			return -1;
		}
		callTMres(L, L.top, tm1, p1, p2);
		return LuaObject.l_isfalse(L.top) === 0 ? 1 : 0;
	}

	// Java: String.compareTo.  JavaScript string ordering compares UTF-16 code units.
	function compareStrings(a: string, b: string): number {
		if (a === b) {
			return 0;
		}
		return a < b ? -1 : 1;
	}

	function l_strcmp(ls: LuaObject.TString, rs: LuaObject.TString): number {
		let l = LuaObject.getstr(ls);
		let ll = ls.getTsv().len; //uint
		let r = LuaObject.getstr(rs);
		let lr = rs.getTsv().len; //uint
		for (;;) {
			//int temp = strcoll(l, r);
			const temp = compareStrings(l.toString(), r.toString());
			if (temp !== 0) {
				return temp;
			}
			else {
				// strings are equal up to a `\0'
				let len = l.toString().length; // index of first `\0' in both strings  - (uint) - uint
				if (len === lr) { // r is finished?
					return (len === ll) ? 0 : 1;
				}
				else if (len === ll) { // l is finished?
					return -1; // l is smaller than r (because r is not finished)
				}
				// both strings longer than `len'; go on comparing (after the `\0')
				len++;
				l = CLib.CharPtr.plus(l, len);
				ll -= len;
				r = CLib.CharPtr.plus(r, len);
				lr -= len;
			}
		}
	}

	export function luaV_lessthan(L: LuaState.lua_State, l: LuaObject.TValue, r: LuaObject.TValue): number {
		let res: number;
		if (LuaObject.ttype(l) !== LuaObject.ttype(r)) {
			return LuaDebug.luaG_ordererror(L, l, r);
		}
		else if (LuaObject.ttisnumber(l)) {
			return LuaConf.luai_numlt(LuaObject.nvalue(l), LuaObject.nvalue(r)) ? 1 : 0;
		}
		else if (LuaObject.ttisstring(l)) {
			return (l_strcmp(LuaObject.rawtsvalue(l), LuaObject.rawtsvalue(r)) < 0) ? 1 : 0;
		}
		else if ((res = call_orderTM(L, l, r, LuaTM.TMS.TM_LT)) !== -1) {
			return res;
		}
		return LuaDebug.luaG_ordererror(L, l, r);
	}

	function lessequal(L: LuaState.lua_State, l: LuaObject.TValue, r: LuaObject.TValue): number {
		let res: number;
		if (LuaObject.ttype(l) !== LuaObject.ttype(r)) {
			return LuaDebug.luaG_ordererror(L, l, r);
		}
		else if (LuaObject.ttisnumber(l)) {
			return LuaConf.luai_numle(LuaObject.nvalue(l), LuaObject.nvalue(r)) ? 1 : 0;

		}
		else if (LuaObject.ttisstring(l)) {
			return (l_strcmp(LuaObject.rawtsvalue(l), LuaObject.rawtsvalue(r)) <= 0) ? 1 : 0;
		}
		else if ((res = call_orderTM(L, l, r, LuaTM.TMS.TM_LE)) !== -1) { // first try `le'
			return res;
		}
		else if ((res = call_orderTM(L, r, l, LuaTM.TMS.TM_LT)) !== -1) { // else try `lt'
			return (res === 0) ? 1 : 0;
		}
		return LuaDebug.luaG_ordererror(L, l, r);
	}

	let mybuff: CLib.CharPtr = null;

	export function luaV_equalval(L: LuaState.lua_State, t1: LuaObject.TValue, t2: LuaObject.TValue): number {
		let tm: LuaObject.TValue = null;
		LuaLimits.lua_assert(LuaObject.ttype(t1) === LuaObject.ttype(t2));
		switch (LuaObject.ttype(t1)) {
			case Lua.LUA_TNIL: {
					return 1;
				}
			case Lua.LUA_TNUMBER: {
					return LuaConf.luai_numeq(LuaObject.nvalue(t1), LuaObject.nvalue(t2)) ? 1 : 0;
				}
			case Lua.LUA_TBOOLEAN: {
					return (LuaObject.bvalue(t1) === LuaObject.bvalue(t2)) ? 1 : 0; // true must be 1 !!
				}
			case Lua.LUA_TLIGHTUSERDATA: {
					return (LuaObject.pvalue(t1) === LuaObject.pvalue(t2)) ? 1 : 0;
				}
			case Lua.LUA_TUSERDATA: {
					if (LuaObject.uvalue(t1) === LuaObject.uvalue(t2)) {
						return 1;
					}
					tm = get_compTM(L, LuaObject.uvalue(t1).metatable, LuaObject.uvalue(t2).metatable, LuaTM.TMS.TM_EQ);
					break; // will try TM
				}
			case Lua.LUA_TTABLE: {
					if (LuaObject.hvalue(t1) === LuaObject.hvalue(t2)) {
						return 1;
					}
					tm = get_compTM(L, LuaObject.hvalue(t1).metatable, LuaObject.hvalue(t2).metatable, LuaTM.TMS.TM_EQ);
					break; // will try TM
				}
			default: {
					return (LuaObject.gcvalue(t1) === LuaObject.gcvalue(t2)) ? 1 : 0;
				}
		}
		if (tm === null) {
			return 0; // no TM?
		}
		callTMres(L, L.top, tm, t1, t2); // call TM
		return LuaObject.l_isfalse(L.top) === 0 ? 1 : 0;
	}

	export function luaV_concat(L: LuaState.lua_State, total: number, last: number): void {
		do {
			const top = LuaObject.TValue.plus(L.base_, last + 1); //StkId
			let n = 2; // number of elements handled in this pass (at least 2)
			if (!(LuaObject.ttisstring(LuaObject.TValue.minus(top, 2)) || LuaObject.ttisnumber(LuaObject.TValue.minus(top, 2))) || (tostring(L, LuaObject.TValue.minus(top, 1)) === 0)) {
				if (call_binTM(L, LuaObject.TValue.minus(top, 2), LuaObject.TValue.minus(top, 1), LuaObject.TValue.minus(top, 2), LuaTM.TMS.TM_CONCAT) === 0) {
					LuaDebug.luaG_concaterror(L, LuaObject.TValue.minus(top, 2), LuaObject.TValue.minus(top, 1));
				}
			}
			else if (LuaObject.tsvalue(LuaObject.TValue.minus(top, 1)).len === 0) { // second op is empty?
				tostring(L, LuaObject.TValue.minus(top, 2)); // result is first op (as string)
			}
			else {
				// at least two string values; get as many as possible
				let tl = LuaObject.tsvalue(LuaObject.TValue.minus(top, 1)).len; //uint
				let buffer: CLib.CharPtr;
				let i: number;
				// collect total length
				for (n = 1; n < total && (tostring(L, LuaObject.TValue.minus(LuaObject.TValue.minus(top, n), 1)) !== 0); n++) { //FIXME:
					const l = LuaObject.tsvalue(LuaObject.TValue.minus(LuaObject.TValue.minus(top, n), 1)).len; //uint
					if (l >= LuaLimits.MAX_SIZET - tl) {
						LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("string length overflow"));
					}
					tl += l;
				}
				buffer = LuaZIO.luaZ_openspace(L, LuaState.G(L).buff, tl);
				if (CLib.CharPtr.isEqual(mybuff, null)) {
					mybuff = buffer;
				}
				tl = 0;
				for (i = n; i > 0; i--) {
					// concat all strings
					const l = LuaObject.tsvalue(LuaObject.TValue.minus(top, i)).len; //uint
					CLib.memcpy_char(buffer.chars, tl, LuaObject.svalue(LuaObject.TValue.minus(top, i)).chars, Conv.toInt(l)); //(int)
					tl += l;
				}
				LuaObject.setsvalue2s(L, LuaObject.TValue.minus(top, n), LuaString.luaS_newlstr(L, buffer, tl));
			}
			total -= n - 1; // got `n' strings to create 1 new
			last -= n - 1;
		} while (total > 1); // repeat until only 1 result left
	}

	export function Arith(L: LuaState.lua_State, ra: LuaObject.TValue, rb: LuaObject.TValue, rc: LuaObject.TValue, op: LuaTM.TMS): void { //StkId
		const tempb = new LuaObject.TValue(), tempc = new LuaObject.TValue();
		let b: LuaObject.TValue, c: LuaObject.TValue;
		if ((b = luaV_tonumber(rb, tempb)) !== null && (c = luaV_tonumber(rc, tempc)) !== null) {
			const nb = LuaObject.nvalue(b), nc = LuaObject.nvalue(c); //lua_Number
			switch (op) {
				case LuaTM.TMS.TM_ADD: {
						LuaObject.setnvalue(ra, LuaConf.luai_numadd(nb, nc));
						break;
					}
				case LuaTM.TMS.TM_SUB: {
						LuaObject.setnvalue(ra, LuaConf.luai_numsub(nb, nc));
						break;
					}
				case LuaTM.TMS.TM_MUL: {
						LuaObject.setnvalue(ra, LuaConf.luai_nummul(nb, nc));
						break;
					}
				case LuaTM.TMS.TM_DIV: {
						LuaObject.setnvalue(ra, LuaConf.luai_numdiv(nb, nc));
						break;
					}
				case LuaTM.TMS.TM_MOD: {
						LuaObject.setnvalue(ra, LuaConf.luai_nummod(nb, nc));
						break;
					}
				case LuaTM.TMS.TM_POW: {
						LuaObject.setnvalue(ra, LuaConf.luai_numpow(nb, nc));
						break;
					}
				case LuaTM.TMS.TM_UNM: {
						LuaObject.setnvalue(ra, LuaConf.luai_numunm(nb));
						break;
					}
				default: {
						LuaLimits.lua_assert(false);
						break;
					}
			}
		}
		else if (call_binTM(L, rb, rc, ra, op) === 0) {
			LuaDebug.luaG_aritherror(L, rb, rc);
		}
	}

//
//		 ** some macros for common tasks in `luaV_execute'
//
	export function runtime_check(L: LuaState.lua_State, c: boolean): void {
		ClassType.Assert(c);
	}

	///#define RA(i)	(base+GETARG_A(i))
	// to be used after possible stack reallocation
	///#define RB(i)	check_exp(getBMode(GET_OPCODE(i)) == OpArgMask.OpArgR, base+GETARG_B(i))
	///#define RC(i)	check_exp(getCMode(GET_OPCODE(i)) == OpArgMask.OpArgR, base+GETARG_C(i))
	///#define RKB(i)	check_exp(getBMode(GET_OPCODE(i)) == OpArgMask.OpArgK, \
	//ISK(GETARG_B(i)) ? k+INDEXK(GETARG_B(i)) : base+GETARG_B(i))
	///#define RKC(i)	check_exp(getCMode(GET_OPCODE(i)) == OpArgMask.OpArgK, \
	//	ISK(GETARG_C(i)) ? k+INDEXK(GETARG_C(i)) : base+GETARG_C(i))
	///#define KBx(i)	check_exp(getBMode(GET_OPCODE(i)) == OpArgMask.OpArgK, k+GETARG_Bx(i))

	// todo: implement proper checks, as above
	export function RA(L: LuaState.lua_State, base_: LuaObject.TValue, i: number): LuaObject.TValue { //Instruction - UInt32 - StkId
		return LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_A(i));
	}

	export function RB(L: LuaState.lua_State, base_: LuaObject.TValue, i: number): LuaObject.TValue { //Instruction - UInt32 - StkId
		return LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_B(i));
	}

	export function RC(L: LuaState.lua_State, base_: LuaObject.TValue, i: number): LuaObject.TValue { //Instruction - UInt32 - StkId
		return LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_C(i));
	}

	export function RKB(L: LuaState.lua_State, base_: LuaObject.TValue, i: number, k: LuaObject.TValue[]): LuaObject.TValue { //Instruction - UInt32 - StkId
		return LuaOpCodes.ISK(LuaOpCodes.GETARG_B(i)) !== 0 ? k[LuaOpCodes.INDEXK(LuaOpCodes.GETARG_B(i))] : LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_B(i));
	}

	export function RKC(L: LuaState.lua_State, base_: LuaObject.TValue, i: number, k: LuaObject.TValue[]): LuaObject.TValue { //Instruction - UInt32 - StkId
		return LuaOpCodes.ISK(LuaOpCodes.GETARG_C(i)) !== 0 ? k[LuaOpCodes.INDEXK(LuaOpCodes.GETARG_C(i))] : LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_C(i));
	}

	export function KBx(L: LuaState.lua_State, i: number, k: LuaObject.TValue[]): LuaObject.TValue { //Instruction - UInt32
		return k[LuaOpCodes.GETARG_Bx(i)];
	}

	export function dojump(L: LuaState.lua_State, pc: LuaCode.InstructionPtr, i: number): void {
		pc.pc += i;
		LuaLimits.luai_threadyield(L);
	}

	///#define Protect(x)	{ L.savedpc = pc; {x;}; base = L.base_; }

	export function arith_op(L: LuaState.lua_State, op: LuaConf.op_delegate, tm: LuaTM.TMS, base_: LuaObject.TValue, i: number, k: LuaObject.TValue[], ra: LuaObject.TValue, pc: LuaCode.InstructionPtr): void { //StkId - Instruction - UInt32 - StkId
		const rb = RKB(L, base_, i, k);
		const rc = RKC(L, base_, i, k);
		if (LuaObject.ttisnumber(rb) && LuaObject.ttisnumber(rc)) {
			const nb = LuaObject.nvalue(rb), nc = LuaObject.nvalue(rc); //lua_Number
			LuaObject.setnvalue(ra, op.exec(nb, nc));
		}
		else {
			//Protect(
			L.savedpc = LuaCode.InstructionPtr.Assign(pc);
			Arith(L, ra, rb, rc, tm);
			base_ = L.base_;
			//);
		}
	}

	function Dump(pc: number, i: number): void { //Instruction - UInt32
		const A = LuaOpCodes.GETARG_A(i);
		const B = LuaOpCodes.GETARG_B(i);
		const C = LuaOpCodes.GETARG_C(i);
		const Bx = LuaOpCodes.GETARG_Bx(i);
		let sBx = LuaOpCodes.GETARG_sBx(i);
		if ((sBx & 0x100) !== 0) {
			sBx = - (sBx & 0xff);
		}
		StreamProxy.Write("" + pc + " (" + i + "): "); //FIXME:"{0,5} ({1,10}): "
		StreamProxy.Write("" + LuaOpCodes.luaP_opnames[LuaOpCodes.GET_OPCODE(i)].toString() + "\t"); //"{0,-10}\t"
		switch (LuaOpCodes.GET_OPCODE(i)) {
			case LuaOpCodes.OpCode.OP_CLOSE: {
					StreamProxy.Write("" + A + "");
					break;
				}
			case LuaOpCodes.OpCode.OP_MOVE:
			case LuaOpCodes.OpCode.OP_LOADNIL:
			case LuaOpCodes.OpCode.OP_GETUPVAL:
			case LuaOpCodes.OpCode.OP_SETUPVAL:
			case LuaOpCodes.OpCode.OP_UNM:
			case LuaOpCodes.OpCode.OP_NOT:
			case LuaOpCodes.OpCode.OP_RETURN: {
					StreamProxy.Write("" + A + ", " + B + "");
					break;
				}
			case LuaOpCodes.OpCode.OP_LOADBOOL:
			case LuaOpCodes.OpCode.OP_GETTABLE:
			case LuaOpCodes.OpCode.OP_SETTABLE:
			case LuaOpCodes.OpCode.OP_NEWTABLE:
			case LuaOpCodes.OpCode.OP_SELF:
			case LuaOpCodes.OpCode.OP_ADD:
			case LuaOpCodes.OpCode.OP_SUB:
			case LuaOpCodes.OpCode.OP_MUL:
			case LuaOpCodes.OpCode.OP_DIV:
			case LuaOpCodes.OpCode.OP_POW:
			case LuaOpCodes.OpCode.OP_CONCAT:
			case LuaOpCodes.OpCode.OP_EQ:
			case LuaOpCodes.OpCode.OP_LT:
			case LuaOpCodes.OpCode.OP_LE:
			case LuaOpCodes.OpCode.OP_TEST:
			case LuaOpCodes.OpCode.OP_CALL:
			case LuaOpCodes.OpCode.OP_TAILCALL: {
					StreamProxy.Write("" + A + ", " + B + ", " + C + "");
					break;
				}
			case LuaOpCodes.OpCode.OP_LOADK: {
					StreamProxy.Write("" + A + ", " + Bx + "");
					break;
				}
			case LuaOpCodes.OpCode.OP_GETGLOBAL:
			case LuaOpCodes.OpCode.OP_SETGLOBAL:
			case LuaOpCodes.OpCode.OP_SETLIST:
			case LuaOpCodes.OpCode.OP_CLOSURE: {
					StreamProxy.Write("" + A + ", " + Bx + "");
					break;
				}
			case LuaOpCodes.OpCode.OP_TFORLOOP: {
					StreamProxy.Write("" + A + ", " + C + "");
					break;
				}
			case LuaOpCodes.OpCode.OP_JMP:
			case LuaOpCodes.OpCode.OP_FORLOOP:
			case LuaOpCodes.OpCode.OP_FORPREP: {
					StreamProxy.Write("" + A + ", " + sBx + "");
					break;
				}
		}
		StreamProxy.WriteLine();

	}

	export function luaV_execute(L: LuaState.lua_State, nexeccalls: number): void {
		let cl: LuaObject.LClosure;
		let base_: LuaObject.TValue; //StkId
		let k: LuaObject.TValue[];
		//const
		let pc: LuaCode.InstructionPtr;
		//reentry:  /* entry point */
		while (true) {
			let reentry = false;

			LuaLimits.lua_assert(LuaState.isLua(L.ci));
			pc = LuaCode.InstructionPtr.Assign(L.savedpc);
			cl = LuaObject.clvalue(L.ci.func).l;
			base_ = L.base_;
			k = cl.p.k;
			// main loop of interpreter
			for (;;) {
				const pc_ref = Conv.newArray<LuaCode.InstructionPtr>(1, null as any);
				pc_ref[0] = pc;
				const ret = LuaCode.InstructionPtr.inc(pc_ref); //ref
				pc = pc_ref[0];
				//const
				const i = ret.get(0); //Instruction - UInt32
				let ra: LuaObject.TValue; //StkId
				if (((L.hookmask & (Lua.LUA_MASKLINE | Lua.LUA_MASKCOUNT)) !== 0) && (((--L.hookcount) === 0) || ((L.hookmask & Lua.LUA_MASKLINE) !== 0))) {
					traceexec(L, pc);
					if (L.status === Lua.LUA_YIELD) {
						// did hook yield?
						L.savedpc = new LuaCode.InstructionPtr(pc.codes, pc.pc - 1);
						return;
					}
					base_ = L.base_;
				}
				// warning!! several calls may realloc the stack and invalidate `ra'
				ra = RA(L, base_, i);
				LuaLimits.lua_assert(base_ === L.base_ && L.base_ === L.ci.base_);
				LuaLimits.lua_assert(LuaObject.TValue.lessEqual(base_, L.top) && ((LuaObject.TValue.minus(L.top, L.stack)) <= L.stacksize));
				LuaLimits.lua_assert(L.top === L.ci.top || (LuaDebug.luaG_checkopenop(i) !== 0));
				//Dump(pc.pc, i);

				let reentry2 = false;

				switch (LuaOpCodes.GET_OPCODE(i)) {
					case LuaOpCodes.OpCode.OP_MOVE: {
							LuaObject.setobjs2s(L, ra, RB(L, base_, i));
							continue;
						}
					case LuaOpCodes.OpCode.OP_LOADK: {
							LuaObject.setobj2s(L, ra, KBx(L, i, k));
							continue;
						}
					case LuaOpCodes.OpCode.OP_LOADBOOL: {
							LuaObject.setbvalue(ra, LuaOpCodes.GETARG_B(i));
							if (LuaOpCodes.GETARG_C(i) !== 0) {
								const pc_ref2 = Conv.newArray<LuaCode.InstructionPtr>(1, null as any);
								pc_ref2[0] = pc;
								LuaCode.InstructionPtr.inc(pc_ref2); // skip next instruction (if C)  - ref
								pc = pc_ref2[0];
							}
							continue;
						}
					case LuaOpCodes.OpCode.OP_LOADNIL: {
							let rb = RB(L, base_, i);
							do {
								const rb_ref = Conv.newArray<LuaObject.TValue>(1, null as any);
								rb_ref[0] = rb;
								const ret2 = LuaObject.TValue.dec(rb_ref); //ref - StkId
								rb = rb_ref[0];
								LuaObject.setnilvalue(ret2);
							} while (LuaObject.TValue.greaterEqual(rb, ra));
							continue;
						}
					case LuaOpCodes.OpCode.OP_GETUPVAL: {
							const b = LuaOpCodes.GETARG_B(i);
							LuaObject.setobj2s(L, ra, cl.upvals[b].v);
							continue;
						}
					case LuaOpCodes.OpCode.OP_GETGLOBAL: {
							const g = new LuaObject.TValue();
							const rb = KBx(L, i, k);
							LuaObject.sethvalue(L, g, cl.getEnv());
							LuaLimits.lua_assert(LuaObject.ttisstring(rb));
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							luaV_gettable(L, g, rb, ra);
							base_ = L.base_;
							//);
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_GETTABLE: {
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							luaV_gettable(L, RB(L, base_, i), RKC(L, base_, i, k), ra);
							base_ = L.base_;
							//);
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_SETGLOBAL: {
							const g = new LuaObject.TValue();
							LuaObject.sethvalue(L, g, cl.getEnv());
							LuaLimits.lua_assert(LuaObject.ttisstring(KBx(L, i, k)));
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							luaV_settable(L, g, KBx(L, i, k), ra);
							base_ = L.base_;
							//);
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_SETUPVAL: {
							const uv = cl.upvals[LuaOpCodes.GETARG_B(i)];
							LuaObject.setobj(L, uv.v, ra);
							LuaGC.luaC_barrier(L, uv, ra);
							continue;
						}
					case LuaOpCodes.OpCode.OP_SETTABLE: {
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							luaV_settable(L, ra, RKB(L, base_, i, k), RKC(L, base_, i, k));
							base_ = L.base_;
							//);
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_NEWTABLE: {
							const b = LuaOpCodes.GETARG_B(i);
							const c = LuaOpCodes.GETARG_C(i);
							LuaObject.sethvalue(L, ra, LuaTable.luaH_new(L, LuaObject.luaO_fb2int(b), LuaObject.luaO_fb2int(c)));
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							LuaGC.luaC_checkGC(L);
							base_ = L.base_;
							//);
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_SELF: {
							//StkId
							const rb = RB(L, base_, i);
							LuaObject.setobjs2s(L, LuaObject.TValue.plus(ra, 1), rb);
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							luaV_gettable(L, rb, RKC(L, base_, i, k), ra);
							base_ = L.base_;
							//);
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_ADD: {
							arith_op(L, new LuaConf.luai_numadd_delegate(), LuaTM.TMS.TM_ADD, base_, i, k, ra, pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_SUB: {
							arith_op(L, new LuaConf.luai_numsub_delegate(), LuaTM.TMS.TM_SUB, base_, i, k, ra, pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_MUL: {
							arith_op(L, new LuaConf.luai_nummul_delegate(), LuaTM.TMS.TM_MUL, base_, i, k, ra, pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_DIV: {
							arith_op(L, new LuaConf.luai_numdiv_delegate(), LuaTM.TMS.TM_DIV, base_, i, k, ra, pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_MOD: {
							arith_op(L, new LuaConf.luai_nummod_delegate(), LuaTM.TMS.TM_MOD, base_, i, k, ra, pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_POW: {
							arith_op(L, new LuaConf.luai_numpow_delegate(), LuaTM.TMS.TM_POW, base_, i, k, ra, pc);
							continue;
						}
					case LuaOpCodes.OpCode.OP_UNM: {
							const rb = RB(L, base_, i);
							if (LuaObject.ttisnumber(rb)) {
								const nb = LuaObject.nvalue(rb); //lua_Number
								LuaObject.setnvalue(ra, LuaConf.luai_numunm(nb));
							}
							else {
								//Protect(
								L.savedpc = LuaCode.InstructionPtr.Assign(pc);
								Arith(L, ra, rb, rb, LuaTM.TMS.TM_UNM);
								base_ = L.base_;
								//);
								L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							}
							continue;
						}
					case LuaOpCodes.OpCode.OP_NOT: {
							const res = LuaObject.l_isfalse(RB(L, base_, i)) === 0 ? 0 : 1; // next assignment may change this value
							LuaObject.setbvalue(ra, res);
							continue;
						}
					case LuaOpCodes.OpCode.OP_LEN: {
							const rb = RB(L, base_, i);
							switch (LuaObject.ttype(rb)) {
								case Lua.LUA_TTABLE: {
										LuaObject.setnvalue(ra, LuaTable.luaH_getn(LuaObject.hvalue(rb))); //lua_Number
										break;
									}
								case Lua.LUA_TSTRING: {
										LuaObject.setnvalue(ra, LuaObject.tsvalue(rb).len); //lua_Number
										break;
									}
								default: {
										// try metamethod
										//Protect(
										L.savedpc = LuaCode.InstructionPtr.Assign(pc);
										if (call_binTM(L, rb, LuaObject.luaO_nilobject, ra, LuaTM.TMS.TM_LEN) === 0) {
											LuaDebug.luaG_typeerror(L, rb, CLib.CharPtr.toCharPtr("get length of"));
										}
										base_ = L.base_;
										//)
										break;
									}
							}
							continue;
						}
					case LuaOpCodes.OpCode.OP_CONCAT: {
							const b = LuaOpCodes.GETARG_B(i);
							const c = LuaOpCodes.GETARG_C(i);
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							luaV_concat(L, c - b + 1, c);
							LuaGC.luaC_checkGC(L);
							base_ = L.base_;
							//);
							LuaObject.setobjs2s(L, RA(L, base_, i), LuaObject.TValue.plus(base_, b));
							continue;
						}
					case LuaOpCodes.OpCode.OP_JMP: {
							dojump(L, pc, LuaOpCodes.GETARG_sBx(i));
							continue;
						}
					case LuaOpCodes.OpCode.OP_EQ: {
							const rb = RKB(L, base_, i, k);
							const rc = RKC(L, base_, i, k);
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							if (equalobj(L, rb, rc) === LuaOpCodes.GETARG_A(i)) {
								dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0)));
							}
							base_ = L.base_;
							//);
							const pc_ref2 = Conv.newArray<LuaCode.InstructionPtr>(1, null as any);
							pc_ref2[0] = pc;
							LuaCode.InstructionPtr.inc(pc_ref2); //ref
							pc = pc_ref2[0];
							continue;
						}
					case LuaOpCodes.OpCode.OP_LT: {
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							if (luaV_lessthan(L, RKB(L, base_, i, k), RKC(L, base_, i, k)) === LuaOpCodes.GETARG_A(i)) {
								dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0)));
							}
							base_ = L.base_;
							//);
							const pc_ref3 = Conv.newArray<LuaCode.InstructionPtr>(1, null as any);
							pc_ref3[0] = pc;
							LuaCode.InstructionPtr.inc(pc_ref3); //ref
							pc = pc_ref3[0];
							continue;
						}
					case LuaOpCodes.OpCode.OP_LE: {
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							if (lessequal(L, RKB(L, base_, i, k), RKC(L, base_, i, k)) === LuaOpCodes.GETARG_A(i)) {
								dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0)));
							}
							base_ = L.base_;
							//);
							const pc_ref4 = Conv.newArray<LuaCode.InstructionPtr>(1, null as any);
							pc_ref4[0] = pc;
							LuaCode.InstructionPtr.inc(pc_ref4); //ref
							pc = pc_ref4[0];
							continue;
						}
					case LuaOpCodes.OpCode.OP_TEST: {
							if (LuaObject.l_isfalse(ra) !== LuaOpCodes.GETARG_C(i)) {
								dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0)));
							}
							const pc_ref5 = Conv.newArray<LuaCode.InstructionPtr>(1, null as any);
							pc_ref5[0] = pc;
							LuaCode.InstructionPtr.inc(pc_ref5); //ref
							pc = pc_ref5[0];
							continue;
						}
					case LuaOpCodes.OpCode.OP_TESTSET: {
							const rb = RB(L, base_, i);
							if (LuaObject.l_isfalse(rb) !== LuaOpCodes.GETARG_C(i)) {
								LuaObject.setobjs2s(L, ra, rb);
								dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0)));
							}
							const pc_ref6 = Conv.newArray<LuaCode.InstructionPtr>(1, null as any);
							pc_ref6[0] = pc;
							LuaCode.InstructionPtr.inc(pc_ref6); //ref
							pc = pc_ref6[0];
							continue;
						}
					case LuaOpCodes.OpCode.OP_CALL: {
							const b = LuaOpCodes.GETARG_B(i);
							const nresults = LuaOpCodes.GETARG_C(i) - 1;
							if (b !== 0) {
								L.top = LuaObject.TValue.plus(ra, b); // else previous instruction set top
							}
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							let reentry3 = false;
							switch (LuaDo.luaD_precall(L, ra, nresults)) {
								case LuaDo.PCRLUA: {
										nexeccalls++;
										//goto reentry;  /* restart luaV_execute over new Lua function */
										reentry3 = true;
										break;
									}
								case LuaDo.PCRC: {
										// it was a C function (`precall' called it); adjust results
										if (nresults >= 0) {
											L.top = L.ci.top;
										}
										base_ = L.base_;
										continue;
									}
								default: {
										return; // yield
									}
							}
							if (reentry3) {
								reentry2 = true;
								break;
							}
							else {
								break;
							}
						}
					case LuaOpCodes.OpCode.OP_TAILCALL: {
							const b = LuaOpCodes.GETARG_B(i);
							if (b !== 0) {
								L.top = LuaObject.TValue.plus(ra, b); // else previous instruction set top
							}
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							LuaLimits.lua_assert(LuaOpCodes.GETARG_C(i) - 1 === Lua.LUA_MULTRET);
							let reentry4 = false;
							switch (LuaDo.luaD_precall(L, ra, Lua.LUA_MULTRET)) {
								case LuaDo.PCRLUA: {
										// tail call: put new frame in place of previous one
										const ci = LuaState.CallInfo.minus(L.ci, 1); // previous frame
										let aux: number;
										const func = ci.func; //StkId
										const pfunc = LuaState.CallInfo.plus(ci, 1).func; // previous function index  - StkId
										if (L.openupval !== null) {
											LuaFunc.luaF_close(L, ci.base_);
										}
										L.base_ = ci.base_ = LuaObject.TValue.plus(ci.func, LuaObject.TValue.minus(ci.get(1).base_, pfunc));
										for (aux = 0; LuaObject.TValue.lessThan(LuaObject.TValue.plus(pfunc, aux), L.top); aux++) { // move frame down
											LuaObject.setobjs2s(L, LuaObject.TValue.plus(func, aux), LuaObject.TValue.plus(pfunc, aux));
										}
										ci.top = L.top = LuaObject.TValue.plus(func, aux); // correct top
										LuaLimits.lua_assert(L.top === LuaObject.TValue.plus(L.base_, LuaObject.clvalue(func).l.p.maxstacksize));
										ci.savedpc = LuaCode.InstructionPtr.Assign(L.savedpc);
										ci.tailcalls++; // one more call lost
										const ci_ref3 = Conv.newArray<LuaState.CallInfo>(1, null as any);
										ci_ref3[0] = L.ci;
										LuaState.CallInfo.dec(ci_ref3); // remove new frame  - ref
										L.ci = ci_ref3[0];
										//goto reentry;
										reentry4 = true;
										break;
									}
								case LuaDo.PCRC: {
										// it was a C function (`precall' called it)
										base_ = L.base_;
										continue;
									}
								default: {
										return; // yield
									}
							}
							if (reentry4) {
								reentry2 = true;
								break;
							}
							else {
								break;
							}
						}
					case LuaOpCodes.OpCode.OP_RETURN: {
							let b = LuaOpCodes.GETARG_B(i);
							if (b !== 0) {
								L.top = LuaObject.TValue.plus(ra, b - 1); //FIXME:
							}
							if (L.openupval !== null) {
								LuaFunc.luaF_close(L, base_);
							}
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							b = LuaDo.luaD_poscall(L, ra);
							if (--nexeccalls === 0) { // was previous function running `here'?
								return; // no: return
							}
							else {
								// yes: continue its execution
								if (b !== 0) {
									L.top = L.ci.top;
								}
								LuaLimits.lua_assert(LuaState.isLua(L.ci));
								LuaLimits.lua_assert(LuaOpCodes.GET_OPCODE(L.ci.savedpc.get(-1)) === LuaOpCodes.OpCode.OP_CALL);
								//goto reentry;
								reentry2 = true;
								break;
							}
						}
					case LuaOpCodes.OpCode.OP_FORLOOP: {
							const step = LuaObject.nvalue(LuaObject.TValue.plus(ra, 2)); //lua_Number
							const idx = LuaConf.luai_numadd(LuaObject.nvalue(ra), step); // increment index  - lua_Number
							const limit = LuaObject.nvalue(LuaObject.TValue.plus(ra, 1)); //lua_Number
							if (LuaConf.luai_numlt(0, step) ? LuaConf.luai_numle(idx, limit) : LuaConf.luai_numle(limit, idx)) {
								dojump(L, pc, LuaOpCodes.GETARG_sBx(i)); // jump back
								LuaObject.setnvalue(ra, idx); // update internal index...
								LuaObject.setnvalue(LuaObject.TValue.plus(ra, 3), idx); //...and external index
							}
							continue;
						}
					case LuaOpCodes.OpCode.OP_FORPREP: {
							let init = ra;
							let plimit = LuaObject.TValue.plus(ra, 1);
							let pstep = LuaObject.TValue.plus(ra, 2);
							L.savedpc = LuaCode.InstructionPtr.Assign(pc); // next steps may throw errors
							let retxxx: number;
							const init_ref = Conv.newArray<LuaObject.TValue>(1, null as any);
							init_ref[0] = init;
							retxxx = tonumber(init_ref, ra); //ref
							init = init_ref[0];
							if (retxxx === 0) {
								LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("for") + " initial value must be a number"));
							}
							else {
								const plimit_ref = Conv.newArray<LuaObject.TValue>(1, null as any);
								plimit_ref[0] = plimit;
								retxxx = tonumber(plimit_ref, LuaObject.TValue.plus(ra, 1)); //ref
								plimit = plimit_ref[0];
								if (retxxx === 0) {
									LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("for") + " limit must be a number"));
								}
								else {
									const pstep_ref = Conv.newArray<LuaObject.TValue>(1, null as any);
									pstep_ref[0] = pstep;
									retxxx = tonumber(pstep_ref, LuaObject.TValue.plus(ra, 2)); //ref
									pstep = pstep_ref[0];
									if (retxxx === 0) {
										LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("for") + " step must be a number"));
									}
								}
							}
							LuaObject.setnvalue(ra, LuaConf.luai_numsub(LuaObject.nvalue(ra), LuaObject.nvalue(pstep)));
							dojump(L, pc, LuaOpCodes.GETARG_sBx(i));
							continue;
						}
					case LuaOpCodes.OpCode.OP_TFORLOOP: {
							let cb = LuaObject.TValue.plus(ra, 3); // call base  - StkId
							LuaObject.setobjs2s(L, LuaObject.TValue.plus(cb, 2), LuaObject.TValue.plus(ra, 2));
							LuaObject.setobjs2s(L, LuaObject.TValue.plus(cb, 1), LuaObject.TValue.plus(ra, 1));
							LuaObject.setobjs2s(L, cb, ra);
							L.top = LuaObject.TValue.plus(cb, 3); // func. + 2 args (state and index)
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							LuaDo.luaD_call(L, cb, LuaOpCodes.GETARG_C(i));
							base_ = L.base_;
							//);
							L.top = L.ci.top;
							cb = LuaObject.TValue.plus(RA(L, base_, i), 3); // previous call may change the stack
							if (!LuaObject.ttisnil(cb)) {
								// continue loop?
								LuaObject.setobjs2s(L, LuaObject.TValue.minus(cb, 1), cb); // save control variable
								dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0))); // jump back
							}
							const pc_ref3 = Conv.newArray<LuaCode.InstructionPtr>(1, null as any);
							pc_ref3[0] = pc;
							LuaCode.InstructionPtr.inc(pc_ref3); //ref
							pc = pc_ref3[0];
							continue;
						}
					case LuaOpCodes.OpCode.OP_SETLIST: {
							let n = LuaOpCodes.GETARG_B(i);
							let c = LuaOpCodes.GETARG_C(i);
							let last: number;
							let h: LuaObject.Table;
							if (n === 0) {
								n = LuaLimits.cast_int(LuaObject.TValue.minus(L.top, ra)) - 1;
								L.top = L.ci.top;
							}
							if (c === 0) {
								c = LuaLimits.cast_int_instruction(pc.get(0));
								const pc_ref5 = Conv.newArray<LuaCode.InstructionPtr>(1, null as any);
								pc_ref5[0] = pc;
								LuaCode.InstructionPtr.inc(pc_ref5); //ref
								pc = pc_ref5[0];
							}
							runtime_check(L, LuaObject.ttistable(ra));
							h = LuaObject.hvalue(ra);
							last = ((c - 1) * LuaOpCodes.LFIELDS_PER_FLUSH) + n;
							if (last > h.sizearray) { // needs more space?
								LuaTable.luaH_resizearray(L, h, last); // pre-alloc it at once
							}
							for (; n > 0; n--) {
								const val = LuaObject.TValue.plus(ra, n);
								LuaObject.setobj2t(L, LuaTable.luaH_setnum(L, h, last--), val);
								LuaGC.luaC_barriert(L, h, val);
							}
							continue;
						}
					case LuaOpCodes.OpCode.OP_CLOSE: {
							LuaFunc.luaF_close(L, ra);
							continue;
						}
					case LuaOpCodes.OpCode.OP_CLOSURE: {
							let p: LuaObject.Proto;
							let ncl: LuaObject.Closure;
							let nup: number, j: number;
							p = cl.p.p[LuaOpCodes.GETARG_Bx(i)];
							nup = p.nups;
							ncl = LuaFunc.luaF_newLclosure(L, nup, cl.getEnv());
							ncl.l.p = p;
							for (j = 0; j < nup;) {
								if (LuaOpCodes.GET_OPCODE(pc.get(0)) === LuaOpCodes.OpCode.OP_GETUPVAL) {
									ncl.l.upvals[j] = cl.upvals[LuaOpCodes.GETARG_B(pc.get(0))];
								}
								else {
									LuaLimits.lua_assert(LuaOpCodes.GET_OPCODE(pc.get(0)) === LuaOpCodes.OpCode.OP_MOVE);
									ncl.l.upvals[j] = LuaFunc.luaF_findupval(L, LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_B(pc.get(0))));
								}

								j++;
								const pc_ref4 = Conv.newArray<LuaCode.InstructionPtr>(1, null as any);
								pc_ref4[0] = pc;
								LuaCode.InstructionPtr.inc(pc_ref4); //ref
								pc = pc_ref4[0];
							}
							LuaObject.setclvalue(L, ra, ncl);
							//Protect(
							L.savedpc = LuaCode.InstructionPtr.Assign(pc);
							LuaGC.luaC_checkGC(L);
							base_ = L.base_;
							//);
							continue;
						}
					case LuaOpCodes.OpCode.OP_VARARG: {
							let b = LuaOpCodes.GETARG_B(i) - 1;
							let j: number;
							const ci = L.ci;
							const n = LuaLimits.cast_int(LuaObject.TValue.minus(ci.base_, ci.func)) - cl.p.numparams - 1;
							if (b === Lua.LUA_MULTRET) {
								//Protect(
								L.savedpc = LuaCode.InstructionPtr.Assign(pc);
								LuaDo.luaD_checkstack(L, n);
								base_ = L.base_;
								//);
								ra = RA(L, base_, i); // previous call may change the stack
								b = n;
								L.top = LuaObject.TValue.plus(ra, n);
							}
							for (j = 0; j < b; j++) {
								if (j < n) {
									LuaObject.setobjs2s(L, LuaObject.TValue.plus(ra, j), LuaObject.TValue.plus(LuaObject.TValue.minus(ci.base_, n), j)); //FIXME:
								}
								else {
									LuaObject.setnilvalue(LuaObject.TValue.plus(ra, j));
								}
							}
							continue;
						}
				}
				if (reentry2 === true) {
					reentry = true;
					break;
				}
			} //end for
			if (reentry === true) {
				continue;
			}
			else {
				break;
			}
		} //end while
	}

}
