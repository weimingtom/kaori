// Java LuaDo.java
//
// ** $Id: ldo.c,v 2.38.1.3 2008/01/18 22:31:22 roberto Exp $
// ** Stack and Call structure of Lua
// ** See Copyright Notice in lua.h
namespace LuaDo {
	export function luaD_checkstack(L: LuaState.lua_State, n: number): void {
		if (LuaObject.TValue.minus(L.stack_last, L.top) <= n) {
			luaD_growstack(L, n);
		}
		else {
			///#if HARDSTACKTESTS
			// luaD_reallocstack(L, L.stacksize - EXTRA_STACK - 1);
			///#endif
		}
	}

	export function incr_top(L: LuaState.lua_State): void {
		luaD_checkstack(L, 1);
		const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
		top[0] = L.top;
		//StkId
		LuaObject.TValue.inc(top); //ref
		L.top = top[0];
	}

	// in the original C code these values save and restore the stack by number of bytes. marshalling sizeof
	// isn't that straightforward in managed languages, so i implement these by index instead.
	export function savestack(L: LuaState.lua_State, p: LuaObject.TValue): number { //StkId
		return LuaObject.TValue.toInt(p);
	}

	export function restorestack(L: LuaState.lua_State, n: number): LuaObject.TValue { //StkId
		return L.stack[n];
	}

	export function saveci(L: LuaState.lua_State, p: LuaState.CallInfo): number {
		return LuaState.CallInfo.minus(p, L.base_ci);
	}

	export function restoreci(L: LuaState.lua_State, n: number): LuaState.CallInfo {
		return L.base_ci[n];
	}

	// results from luaD_precall
	export const PCRLUA = 0; // initiated a call to a Lua function
	export const PCRC = 1; // did a call to a C function
	export const PCRYIELD = 2; // C funtion yielded

	export interface Pfunc
	{
		exec(L: LuaState.lua_State, ud: any): void;
	}

	/*
	 ** {======================================================
	 ** Error-recovery functions
	 ** =======================================================
	 */
	export interface luai_jmpbuf
	{
		/*Int32*/
		/*lua_Integer*/
		exec(b: number): void;
	}

	/* chain list of long jump buffers */
	export class lua_longjmp
	{
		public previous: lua_longjmp;
		public b: luai_jmpbuf;
		public status: number;  /* error code */
	}

	export function luaD_seterrorobj(L: LuaState.lua_State, errcode: number, oldtop: LuaObject.TValue): void { //StkId
		switch (errcode) {
			case Lua.LUA_ERRMEM: {
					LuaObject.setsvalue2s(L, oldtop, LuaString.luaS_newliteral(L, CLib.CharPtr.toCharPtr(LuaMem.MEMERRMSG)));
					break;
				}
			case Lua.LUA_ERRERR: {
					LuaObject.setsvalue2s(L, oldtop, LuaString.luaS_newliteral(L, CLib.CharPtr.toCharPtr("error in error handling")));
					break;
				}
			case Lua.LUA_ERRSYNTAX:
			case Lua.LUA_ERRRUN: {
					LuaObject.setobjs2s(L, oldtop, LuaObject.TValue.minus(L.top, 1)); // error message on current top
					break;
				}
		}
		L.top = LuaObject.TValue.plus(oldtop, 1);
	}

	function restore_stack_limit(L: LuaState.lua_State): void {
		LuaLimits.lua_assert(LuaObject.TValue.toInt(L.stack_last) === L.stacksize - LuaState.EXTRA_STACK - 1);
		if (L.size_ci > LuaConf.LUAI_MAXCALLS) {
			// there was an overflow?
			const inuse = LuaState.CallInfo.minus(L.ci, L.base_ci);
			if (inuse + 1 < LuaConf.LUAI_MAXCALLS) { // can `undo' overflow?
				luaD_reallocCI(L, LuaConf.LUAI_MAXCALLS);
			}
		}
	}

	function resetstack(L: LuaState.lua_State, status: number): void {
		L.ci = L.base_ci[0];
		L.base_ = L.ci.base_;
		LuaFunc.luaF_close(L, L.base_); // close eventual pending closures
		luaD_seterrorobj(L, status, L.base_);
		L.nCcalls = L.baseCcalls;
		L.allowhook = 1;
		restore_stack_limit(L);
		L.errfunc = 0;
		L.errorJmp = null;
	}

	export function luaD_throw(L: LuaState.lua_State, errcode: number): void {
		if (L.errorJmp !== null) {
			L.errorJmp.status = errcode;
			LuaConf.LUAI_THROW(L, L.errorJmp);
		}
		else {
			L.status = LuaLimits.cast_byte(errcode);
			if (LuaState.G(L).panic !== null) {
				resetstack(L, errcode);
				LuaLimits.lua_unlock(L);
				LuaState.G(L).panic.exec(L);
			}
			process.exit(CLib.EXIT_FAILURE);
		}
	}

	export function luaD_rawrunprotected(L: LuaState.lua_State, f: LuaDo.Pfunc, ud: any): number {
		const lj = new lua_longjmp();
		lj.status = 0;
		lj.previous = L.errorJmp; // chain new error handler
		L.errorJmp = lj;
		//LUAI_TRY(L, lj,
		//f(L, ud)
		  //);
		if (LuaConf.CATCH_EXCEPTIONS) {
			try {
				f.exec(L, ud);
			}
			catch (e) {
				if (lj.status === 0) {
					lj.status = -1;
				}
			}
		}
		else {
			try {
				f.exec(L, ud);
			}
			catch (e) {
				if (typeof process !== "undefined" && process.env && process.env.KURUMI_DEBUG_JS_ERRORS) {
					console.error("Uncaught JavaScript exception inside the Lua VM:", e);
				}
				if (lj.status === 0) {
					lj.status = -1;
				}
			}
		}
		L.errorJmp = lj.previous; // restore old error handler
		return lj.status;
	}

	// }======================================================

	function correctstack(L: LuaState.lua_State, oldstack: LuaObject.TValue[]): void {
		// don't need to do this (the port stores stack positions by index)
	}

	export function luaD_reallocstack(L: LuaState.lua_State, newsize: number): void {
		const oldstack = L.stack;
		const realsize = newsize + 1 + LuaState.EXTRA_STACK;
		LuaLimits.lua_assert(LuaObject.TValue.toInt(L.stack_last) === L.stacksize - LuaState.EXTRA_STACK - 1);
		const stack: LuaObject.TValue[][] = Conv.newArray<LuaObject.TValue[]>(1, null as any);
		stack[0] = L.stack;
		LuaMem.luaM_reallocvector_TValue(L, stack, L.stacksize, realsize, new ClassType(ClassType.TYPE_TVALUE)); //, TValue - ref
		L.stack = stack[0];
		L.stacksize = realsize;
		L.stack_last = L.stack[newsize];
		correctstack(L, oldstack);
	}

	export function luaD_reallocCI(L: LuaState.lua_State, newsize: number): void {
		const oldci = L.base_ci[0];
		const base_ci: LuaState.CallInfo[][] = Conv.newArray<LuaState.CallInfo[]>(1, null as any);
		base_ci[0] = L.base_ci;
		LuaMem.luaM_reallocvector_CallInfo(L, base_ci, L.size_ci, newsize, new ClassType(ClassType.TYPE_CALLINFO)); //, CallInfo - ref
		L.base_ci = base_ci[0];
		L.size_ci = newsize;
		L.ci = L.base_ci[LuaState.CallInfo.minus(L.ci, oldci)];
		L.end_ci = L.base_ci[L.size_ci - 1];
	}

	export function luaD_growstack(L: LuaState.lua_State, n: number): void {
		if (n <= L.stacksize) { // double size is enough?
			luaD_reallocstack(L, 2 * L.stacksize);
		}
		else {
			luaD_reallocstack(L, L.stacksize + n);
		}
	}

	function growCI(L: LuaState.lua_State): LuaState.CallInfo {
		if (L.size_ci > LuaConf.LUAI_MAXCALLS) { // overflow while handling overflow?
			luaD_throw(L, Lua.LUA_ERRERR);
		}
		else {
			luaD_reallocCI(L, 2 * L.size_ci);
			if (L.size_ci > LuaConf.LUAI_MAXCALLS) {
				LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("stack overflow"));
			}
		}
		const ci_ref: LuaState.CallInfo[] = Conv.newArray<LuaState.CallInfo>(1, null as any);
		ci_ref[0] = L.ci;
		LuaState.CallInfo.inc(ci_ref); //ref
		L.ci = ci_ref[0];
		return L.ci;
	}

	export function luaD_callhook(L: LuaState.lua_State, event_: number, line: number): void {
		const hook = L.hook;
		if ((hook !== null) && (L.allowhook !== 0)) {
			const top = savestack(L, L.top); //ptrdiff_t - Int32
			const ci_top = savestack(L, L.ci.top); //ptrdiff_t - Int32
			const ar = new Lua.lua_Debug();
			ar.event_ = event_;
			ar.currentline = line;
			if (event_ === Lua.LUA_HOOKTAILRET) {
				ar.i_ci = 0; // tail call; no debug information about it
			}
			else {
				ar.i_ci = LuaState.CallInfo.minus(L.ci, L.base_ci);
			}
			luaD_checkstack(L, Lua.LUA_MINSTACK); // ensure minimum stack size
			L.ci.top = LuaObject.TValue.plus(L.top, Lua.LUA_MINSTACK);
			LuaLimits.lua_assert(LuaObject.TValue.lessEqual(L.ci.top, L.stack_last));
			L.allowhook = 0; // cannot call hooks inside a hook
			LuaLimits.lua_unlock(L);
			hook.exec(L, ar);
			LuaLimits.lua_lock(L);
			LuaLimits.lua_assert(L.allowhook === 0);
			L.allowhook = 1;
			L.ci.top = restorestack(L, ci_top);
			L.top = restorestack(L, top);
		}
	}

	function adjust_varargs(L: LuaState.lua_State, p: LuaObject.Proto, actual: number): LuaObject.TValue { //StkId
		let i: number;
		const nfixargs = p.numparams;
		let htab: LuaObject.Table = null;
		let base_: LuaObject.TValue, fixed_: LuaObject.TValue; //StkId
		for (; actual < nfixargs; ++actual) {
			const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
			top[0] = L.top;
			const ret = LuaObject.TValue.inc(top); //ref - StkId
			L.top = top[0];
			LuaObject.setnilvalue(ret);
		}
		///#if LUA_COMPAT_VARARG
		if ((p.is_vararg & LuaObject.VARARG_NEEDSARG) !== 0) { // compat. with old-style vararg?
			const nvar = actual - nfixargs; // number of extra arguments
			LuaLimits.lua_assert(p.is_vararg & LuaObject.VARARG_HASARG);
			LuaGC.luaC_checkGC(L);
			htab = LuaTable.luaH_new(L, nvar, 1); // create `arg' table
			for (i = 0; i < nvar; i++) { // put extra arguments into `arg' table
				LuaObject.setobj2n(L, LuaTable.luaH_setnum(L, htab, i + 1), LuaObject.TValue.plus(LuaObject.TValue.minus(L.top, nvar), i)); //FIXME:
			}
			// store counter in field `n'
			LuaObject.setnvalue(LuaTable.luaH_setstr(L, htab, LuaString.luaS_newliteral(L, CLib.CharPtr.toCharPtr("n"))), LuaLimits.cast_num(nvar));
		}
		///#endif
		// move fixed parameters to final position
		fixed_ = LuaObject.TValue.minus(L.top, actual); // first fixed argument
		base_ = L.top; // final position of first argument
		for (i = 0; i < nfixargs; i++) {
			const top: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
			top[0] = L.top;
			const ret = LuaObject.TValue.inc(top); //ref - StkId
			L.top = top[0];
			LuaObject.setobjs2s(L, ret, LuaObject.TValue.plus(fixed_, i));
			LuaObject.setnilvalue(LuaObject.TValue.plus(fixed_, i));
		}
		// add `arg' parameter
		if (htab !== null) {
			const top = L.top; //StkId
			const top_ref: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
			top_ref[0] = L.top;
			//StkId
			LuaObject.TValue.inc(top_ref); //ref
			L.top = top_ref[0];
			LuaObject.sethvalue(L, top, htab);
			LuaLimits.lua_assert(LuaGC.iswhite(LuaState.obj2gco(htab)));
		}
		return base_;
	}

	function tryfuncTM(L: LuaState.lua_State, func: LuaObject.TValue): LuaObject.TValue { //StkId - StkId
		//const
		const tm = LuaTM.luaT_gettmbyobj(L, func, LuaTM.TMS.TM_CALL);
		const p: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any); //StkId
		p[0] = new LuaObject.TValue();
		const funcr = savestack(L, func); //ptrdiff_t - Int32
		if (!LuaObject.ttisfunction(tm)) {
			LuaDebug.luaG_typeerror(L, func, CLib.CharPtr.toCharPtr("call"));
		}
		// Open a hole inside the stack at `func'
		for (p[0] = L.top; LuaObject.TValue.greaterThan(p[0], func); LuaObject.TValue.dec(p)) { //ref - StkId
			LuaObject.setobjs2s(L, p[0], LuaObject.TValue.minus(p[0], 1));
		}
		incr_top(L);
		func = restorestack(L, funcr); // previous call may change stack
		LuaObject.setobj2s(L, func, tm); // tag method is the new function to be called
		return func;
	}

	export function inc_ci(L: LuaState.lua_State): LuaState.CallInfo {
		if (L.ci === L.end_ci) {
			return growCI(L);
		}
		//   (condhardstacktests(luaD_reallocCI(L, L.size_ci)), ++L.ci))
		const ci_ref: LuaState.CallInfo[] = Conv.newArray<LuaState.CallInfo>(1, null as any);
		ci_ref[0] = L.ci;
		LuaState.CallInfo.inc(ci_ref); //ref
		L.ci = ci_ref[0];
		return L.ci;
	}

	export function luaD_precall(L: LuaState.lua_State, func: LuaObject.TValue, nresults: number): number { //StkId
		let cl: LuaObject.LClosure;
		let funcr: number; //ptrdiff_t - Int32
		if (!LuaObject.ttisfunction(func)) { // `func' is not a function?
			func = tryfuncTM(L, func); // check the `function' tag method
		}
		funcr = savestack(L, func);
		cl = LuaObject.clvalue(func).l;
		L.ci.savedpc = LuaCode.InstructionPtr.Assign(L.savedpc);
		if (cl.getIsC() === 0) {
			// Lua function? prepare its call
			let ci: LuaState.CallInfo;
			const st: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any); //StkId
			st[0] = new LuaObject.TValue();
			let base_: LuaObject.TValue; //StkId
			const p = cl.p;
			luaD_checkstack(L, p.maxstacksize);
			func = restorestack(L, funcr);
			if (p.is_vararg === 0) {
				// no varargs?
				base_ = L.stack[LuaObject.TValue.toInt(LuaObject.TValue.plus(func, 1))];
				if (LuaObject.TValue.greaterThan(L.top, LuaObject.TValue.plus(base_, p.numparams))) {
					L.top = LuaObject.TValue.plus(base_, p.numparams);
				}
			}
			else {
				// vararg function
				const nargs = LuaObject.TValue.minus(L.top, func) - 1;
				base_ = adjust_varargs(L, p, nargs);
				func = restorestack(L, funcr); // previous call may change the stack
			}
			ci = inc_ci(L); // now `enter' new function
			ci.func = func;
			L.base_ = ci.base_ = base_;
			ci.top = LuaObject.TValue.plus(L.base_, p.maxstacksize);
			LuaLimits.lua_assert(LuaObject.TValue.lessEqual(ci.top, L.stack_last));
			L.savedpc = new LuaCode.InstructionPtr(p.code, 0); // starting point
			ci.tailcalls = 0;
			ci.nresults = nresults;
			for (st[0] = L.top; LuaObject.TValue.lessThan(st[0], ci.top); LuaObject.TValue.inc(st)) { //ref - StkId
				LuaObject.setnilvalue(st[0]);
			}
			L.top = ci.top;
			if ((L.hookmask & Lua.LUA_MASKCALL) !== 0) {
				const savedpc_ref: LuaCode.InstructionPtr[] = Conv.newArray<LuaCode.InstructionPtr>(1, null as any);
				savedpc_ref[0] = L.savedpc;
				LuaCode.InstructionPtr.inc(savedpc_ref); // hooks assume 'pc' is already incremented - ref
				L.savedpc = savedpc_ref[0];
				luaD_callhook(L, Lua.LUA_HOOKCALL, -1);
				savedpc_ref[0] = L.savedpc;
				LuaCode.InstructionPtr.dec(savedpc_ref); // correct 'pc' - ref
				L.savedpc = savedpc_ref[0];
			}
			return PCRLUA;
		}
		else { // if is a C function, call it
			let ci: LuaState.CallInfo;
			let n: number;
			luaD_checkstack(L, Lua.LUA_MINSTACK); // ensure minimum stack size
			ci = inc_ci(L); // now `enter' new function
			ci.func = restorestack(L, funcr);
			L.base_ = ci.base_ = LuaObject.TValue.plus(ci.func, 1);
			ci.top = LuaObject.TValue.plus(L.top, Lua.LUA_MINSTACK);
			LuaLimits.lua_assert(LuaObject.TValue.lessEqual(ci.top, L.stack_last));
			ci.nresults = nresults;
			if ((L.hookmask & Lua.LUA_MASKCALL) !== 0) {
				luaD_callhook(L, Lua.LUA_HOOKCALL, -1);
			}
			LuaLimits.lua_unlock(L);
			n = LuaState.curr_func(L).c.f.exec(L); // do the actual call
			LuaLimits.lua_lock(L);
			if (n < 0) { // yielding?
				return PCRYIELD;
			}
			else {
				luaD_poscall(L, LuaObject.TValue.minus(L.top, n));
				return PCRC;
			}
		}
	}

	function callrethooks(L: LuaState.lua_State, firstResult: LuaObject.TValue): LuaObject.TValue { //StkId - StkId
		const fr = savestack(L, firstResult); // next call may change stack - ptrdiff_t - Int32
		luaD_callhook(L, Lua.LUA_HOOKRET, -1);
		if (LuaState.f_isLua(L.ci))
		{ // Lua function?
			while (((L.hookmask & Lua.LUA_MASKRET) !== 0) && (L.ci.tailcalls-- !== 0)) { // tail calls
				luaD_callhook(L, Lua.LUA_HOOKTAILRET, -1);
			}
		}
		return restorestack(L, fr);
	}

	export function luaD_poscall(L: LuaState.lua_State, firstResult: LuaObject.TValue): number { //StkId
		let res: LuaObject.TValue; //StkId
		let wanted: number, i: number;
		let ci: LuaState.CallInfo;
		if ((L.hookmask & Lua.LUA_MASKRET) !== 0) {
			firstResult = callrethooks(L, firstResult);
		}
		const ci_ref: LuaState.CallInfo[] = Conv.newArray<LuaState.CallInfo>(1, null as any);
		ci_ref[0] = L.ci;
		ci = LuaState.CallInfo.dec(ci_ref); //ref
		L.ci = ci_ref[0];
		res = ci.func; // res == final position of 1st result
		wanted = ci.nresults;
		L.base_ = LuaState.CallInfo.minus(ci, 1).base_; // restore base
		L.savedpc = LuaCode.InstructionPtr.Assign(LuaState.CallInfo.minus(ci, 1).savedpc); // restore savedpc
		// move results to correct place
		for (i = wanted; i !== 0 && LuaObject.TValue.lessThan(firstResult, L.top); i--) {
			LuaObject.setobjs2s(L, res, firstResult);
			res = LuaObject.TValue.plus(res, 1);
			firstResult = LuaObject.TValue.plus(firstResult, 1);
		}
		while (i-- > 0) {
			const res_ref: LuaObject.TValue[] = Conv.newArray<LuaObject.TValue>(1, null as any);
			res_ref[0] = res;
			const ret = LuaObject.TValue.inc(res_ref); //ref - StkId
			res = res_ref[0];
			LuaObject.setnilvalue(ret);
		}
		L.top = res;
		return (wanted - Lua.LUA_MULTRET); // 0 iff wanted == LUA_MULTRET
	}

//
//         ** Call a function (C or Lua). The function to be called is at *func.
//         ** The arguments are on the stack, right after the function.
//         ** When returns, all the results are on the stack, starting at the original
//         ** function position.
//
	//private
	export function luaD_call(L: LuaState.lua_State, func: LuaObject.TValue, nResults: number): void { //StkId
		if (++L.nCcalls >= LuaConf.LUAI_MAXCCALLS) {
			if (L.nCcalls === LuaConf.LUAI_MAXCCALLS) {
				LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("C stack overflow"));
			}
			else if (L.nCcalls >= (LuaConf.LUAI_MAXCCALLS + (LuaConf.LUAI_MAXCCALLS >> 3))) {
				luaD_throw(L, Lua.LUA_ERRERR); // error while handing stack error
			}
		}
		if (luaD_precall(L, func, nResults) === PCRLUA) { // is a Lua function?
			LuaVM.luaV_execute(L, 1); // call it
		}
		L.nCcalls--;
		LuaGC.luaC_checkGC(L);
	}

	export function resume(L: LuaState.lua_State, ud: any): void {
		const firstArg = ud as LuaObject.TValue; //StkId - StkId
		const ci = L.ci;
		if (L.status === 0) {
			// start coroutine?
			LuaLimits.lua_assert(ci === L.base_ci[0] && LuaObject.TValue.greaterThan(firstArg, L.base_));
			if (luaD_precall(L, LuaObject.TValue.minus(firstArg, 1), Lua.LUA_MULTRET) !== PCRLUA) {
				return;
			}
		}
		else {
			// resuming from previous yield
			LuaLimits.lua_assert(L.status === Lua.LUA_YIELD);
			L.status = 0;
			if (!LuaState.f_isLua(ci)) {
				// `common' yield?
				// finish interrupted execution of `OP_CALL'
				LuaLimits.lua_assert(LuaOpCodes.GET_OPCODE(LuaState.CallInfo.minus(ci, 1).savedpc.get(-1)) === LuaOpCodes.OpCode.OP_CALL || LuaOpCodes.GET_OPCODE(LuaState.CallInfo.minus(ci, 1).savedpc.get(-1)) === LuaOpCodes.OpCode.OP_TAILCALL);
				if (luaD_poscall(L, firstArg) !== 0) {
					// complete it...
					L.top = L.ci.top; // and correct top if not multiple results
				}
			}
			else {
				// yielded inside a hook: just continue its execution
				L.base_ = L.ci.base_;
			}
		}
		LuaVM.luaV_execute(L, LuaState.CallInfo.minus(L.ci, L.base_ci));
	}

	function resume_error(L: LuaState.lua_State, msg: CLib.CharPtr): number {
		L.top = L.ci.base_;
		LuaObject.setsvalue2s(L, L.top, LuaString.luaS_new(L, msg));
		incr_top(L);
		LuaLimits.lua_unlock(L);
		return Lua.LUA_ERRRUN;
	}

	export function lua_resume(L: LuaState.lua_State, nargs: number): number {
		let status: number;
		LuaLimits.lua_lock(L);
		if (L.status !== Lua.LUA_YIELD && (L.status !== 0 || (L.ci !== L.base_ci[0]))) {
			return resume_error(L, CLib.CharPtr.toCharPtr("cannot resume non-suspended coroutine"));
		}
		if (L.nCcalls >= LuaConf.LUAI_MAXCCALLS) {
			return resume_error(L, CLib.CharPtr.toCharPtr("C stack overflow"));
		}
		LuaConf.luai_userstateresume(L, nargs);
		LuaLimits.lua_assert(L.errfunc === 0);
		L.baseCcalls = ++L.nCcalls;
		status = luaD_rawrunprotected(L, new resume_delegate(), LuaObject.TValue.minus(L.top, nargs));
		if (status !== 0) {
			// error?
			L.status = LuaLimits.cast_byte(status); // mark thread as `dead'
			luaD_seterrorobj(L, status, L.top);
			L.ci.top = L.top;
		}
		else {
			LuaLimits.lua_assert(L.nCcalls === L.baseCcalls);
			status = L.status;
		}
		--L.nCcalls;
		LuaLimits.lua_unlock(L);
		return status;
	}

	export class resume_delegate implements LuaDo.Pfunc
	{
		public exec(L: LuaState.lua_State, ud: any): void
		{
			LuaDo.resume(L, ud);
		}
	}

	export function lua_yield(L: LuaState.lua_State, nresults: number): number {
		LuaConf.luai_userstateyield(L, nresults);
		LuaLimits.lua_lock(L);
		if (L.nCcalls > L.baseCcalls) {
			LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("attempt to yield across metamethod/C-call boundary"));
		}
		L.base_ = LuaObject.TValue.minus(L.top, nresults); // protect stack slots below
		L.status = Lua.LUA_YIELD;
		LuaLimits.lua_unlock(L);
		return -1;
	}

	export function luaD_pcall(L: LuaState.lua_State, func: Pfunc, u: any, old_top: number, ef: number): number { //ptrdiff_t - Int32 - ptrdiff_t - Int32
		let status: number;
		const oldnCcalls = L.nCcalls; //ushort
		const old_ci = saveci(L, L.ci); //ptrdiff_t - Int32
		const old_allowhooks = L.allowhook; //lu_byte - Byte
		const old_errfunc = L.errfunc; //ptrdiff_t - Int32
		L.errfunc = ef;
		status = luaD_rawrunprotected(L, func, u);
		if (status !== 0) {
			// an error occurred?
			const oldtop = restorestack(L, old_top); //StkId
			LuaFunc.luaF_close(L, oldtop); // close eventual pending closures
			luaD_seterrorobj(L, status, oldtop);
			L.nCcalls = oldnCcalls;
			L.ci = restoreci(L, old_ci);
			L.base_ = L.ci.base_;
			L.savedpc = LuaCode.InstructionPtr.Assign(L.ci.savedpc);
			L.allowhook = old_allowhooks;
			restore_stack_limit(L);
		}
		L.errfunc = old_errfunc;
		return status;
	}

	/*
	 ** Execute a protected parser.
	 */
	export class SParser
	{
		/* data to `f_parser' */
		public z: LuaZIO.ZIO;
		public buff: LuaZIO.Mbuffer = new LuaZIO.Mbuffer();  /* buffer to be used by the scanner */
		public name: CLib.CharPtr;
	}

	export function f_parser(L: LuaState.lua_State, ud: any): void {
		let i: number;
		let tf: LuaObject.Proto;
		let cl: LuaObject.Closure;
		const p = ud as SParser;
		const c = LuaZIO.luaZ_lookahead(p.z);
		LuaGC.luaC_checkGC(L);
		tf = (c === Lua.LUA_SIGNATURE.charCodeAt(0)) ? LuaUndump.luaU_undump(L, p.z, p.buff, p.name) : LuaParser.luaY_parser(L, p.z, p.buff, p.name);
		cl = LuaFunc.luaF_newLclosure(L, tf.nups, LuaObject.hvalue(LuaState.gt(L)));
		cl.l.p = tf;
		for (i = 0; i < tf.nups; i++) { // initialize eventual upvalues
			cl.l.upvals[i] = LuaFunc.luaF_newupval(L);
		}
		LuaObject.setclvalue(L, L.top, cl);
		incr_top(L);
	}

	export function luaD_protectedparser(L: LuaState.lua_State, z: LuaZIO.ZIO, name: CLib.CharPtr): number {
		const p = new SParser();
		let status: number;
		p.z = z;
		p.name = new CLib.CharPtr(name);
		LuaZIO.luaZ_initbuffer(L, p.buff);
		status = luaD_pcall(L, new f_parser_delegate(), p, savestack(L, L.top), L.errfunc);
		LuaZIO.luaZ_freebuffer(L, p.buff);
		return status;
	}

	export class f_parser_delegate implements Pfunc {
		public constructor()
		{

		}

		public exec(L: LuaState.lua_State, ud: any): void
		{
			LuaDo.f_parser(L, ud);
		}
	}
}
