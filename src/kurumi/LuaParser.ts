// Java LuaParser.java
//
// ** $Id: lparser.c,v 2.42.1.3 2007/12/28 15:32:23 roberto Exp $
// ** Lua Parser
// ** See Copyright Notice in lua.h

namespace LuaParser {
	/*
	 ** Expression descriptor
	 */
	export enum expkind {
		VVOID = 0,	/* no value */
		VNIL = 1,
		VTRUE = 2,
		VFALSE = 3,
		VK = 4,		/* info = index of constant in `k' */
		VKNUM = 5,	/* nval = numerical value */
		VLOCAL = 6,	/* info = local register */
		VUPVAL = 7,       /* info = index of upvalue in `upvalues' */
		VGLOBAL = 8,	/* info = index of table; aux = index of global name in `k' */
		VINDEXED = 9,	/* info = table register; aux = index register (or `k') */
		VJMP = 10,		/* info = instruction pc */
		VRELOCABLE = 11,	/* info = instruction pc */
		VNONRELOC = 12,	/* info = result register */
		VCALL = 13,	/* info = instruction pc */
		VVARARG = 14	/* info = instruction pc */
	}

	export function expkindToInt(exp: LuaParser.expkind): number {
		switch (exp) {
			case LuaParser.expkind.VVOID:
				return 0;
			case LuaParser.expkind.VNIL:
				return 1;
			case LuaParser.expkind.VTRUE:
				return 2;
			case LuaParser.expkind.VFALSE:
				return 3;
			case LuaParser.expkind.VK:
				return 4;
			case LuaParser.expkind.VKNUM:
				return 5;
			case LuaParser.expkind.VLOCAL:
				return 6;
			case LuaParser.expkind.VUPVAL:
				return 7;
			case LuaParser.expkind.VGLOBAL:
				return 8;
			case LuaParser.expkind.VINDEXED:
				return 9;
			case LuaParser.expkind.VJMP:
				return 10;
			case LuaParser.expkind.VRELOCABLE:
				return 11;
			case LuaParser.expkind.VNONRELOC:
				return 12;
			case LuaParser.expkind.VCALL:
				return 13;
			case LuaParser.expkind.VVARARG:
				return 14;
		}
		throw new Error("expkindToInt error");
	}

	export class expdesc {
		public u: expdesc._u = new expdesc._u();

		public t: number = 0;  /* patch list of `exit when true' */
		public f: number = 0;  /* patch list of `exit when false' */

		public k: expkind = expkind.VVOID;

		public Copy(e: expdesc): void {
			this.k = e.k;
			this.u.Copy(e.u);
			this.t = e.t;
			this.f = e.f;
		}
	}

	export namespace expdesc {
		export class _u {
			public s: expdesc._u._s = new expdesc._u._s();
			public nval: number = 0; /*Double*/ /*lua_Number*/

			public Copy(u: expdesc._u): void {
				this.s.Copy(u.s);
				this.nval = u.nval;
			}
		}

		export namespace _u {
			export class _s {
				public info: number = 0;
				public aux: number = 0;

				public Copy(s: expdesc._u._s): void {
					this.info = s.info;
					this.aux = s.aux;
				}
			}
		}
	}

	export class upvaldesc {
		public k: number = 0;  /*Byte*/ /*lu_byte*/
		public info: number = 0;  /*Byte*/ /*lu_byte*/
	}

	/* state needed to generate code for a given function */
	export class FuncState {
		public f: LuaObject.Proto = null;  /* current function header */
		public h: LuaObject.Table = null;  /* table to find (and reuse) elements in `k' */
		public prev: FuncState = null;  /* enclosing function */
		public ls: LuaLex.LexState = null;  /* lexical state */
		public L: LuaState.lua_State = null;  /* copy of the Lua state */
		public bl: LuaParser.BlockCnt = null;  /* chain of current blocks */
		public pc: number = 0;  /* next position to code (equivalent to `ncode') */
		public lasttarget: number = 0;   /* `pc' of last `jump target' */
		public jpc: number = 0;  /* list of pending jumps to `pc' */
		public freereg: number = 0;  /* first free register */
		public nk: number = 0;  /* number of elements in `k' */
		public np: number = 0;  /* number of elements in `p' */
		public nlocvars: number = 0;  /* number of elements in `locvars' */
		public nactvar: number = 0;  /*Byte*/ /*lu_byte*/ /* number of active local variables */
		public upvalues: upvaldesc[] = Conv.newArray<upvaldesc>(LuaConf.LUAI_MAXUPVALUES, null);  /* upvalues */
		public actvar: number[] = Conv.newInts(LuaConf.LUAI_MAXVARS);  /* declared-variable stack */

		constructor() {
			for (let i = 0; i < this.upvalues.length; i++) {
				this.upvalues[i] = new upvaldesc();
			}
		}
	}

	export function hasmultret(k: expkind): number {
		return ((k) === expkind.VCALL || (k) === expkind.VVARARG) ? 1 : 0;
	}

	export function getlocvar(fs: FuncState, i: number): LuaObject.LocVar {
		return fs.f.locvars[fs.actvar[i]];
	}

	export function luaY_checklimit(fs: FuncState, v: number, l: number, m: CLib.CharPtr): void {
		if ((v) > (l)) {
			errorlimit(fs, l, m);
		}
	}

	/*
	** nodes for block list (list of active blocks)
	*/
	export class BlockCnt {
		public previous: BlockCnt = null;  /* chain */
		public breaklist: number = 0;  /* list of jumps out of this loop */
		public nactvar: number = 0;  /*Byte lu_byte*/ /* # active locals outside the breakable structure */
		public upval: number = 0;  /*Byte lu_byte*/ /* true if some variable in the block is an upvalue */
		public isbreakable: number = 0;  /*Bytelu_byte*/ /* true if `block' is a loop */
	}

	function anchor_token(ls: LuaLex.LexState): void {
		if (ls.t.token === LuaLex.RESERVED.TK_NAME || ls.t.token === LuaLex.RESERVED.TK_STRING) {
			const ts = ls.t.seminfo.ts;
			LuaLex.luaX_newstring(ls, LuaObject.getstr(ts), ts.getTsv().len);
		}
	}

	function error_expected(ls: LuaLex.LexState, token: number): void {
		LuaLex.luaX_syntaxerror(ls, LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr(LuaConf.getLUA_QS() + " expected"), LuaLex.luaX_token2str(ls, token)));
	}

	function errorlimit(fs: FuncState, limit: number, what: CLib.CharPtr): void {
		const msg = (fs.f.linedefined === 0) ? LuaObject.luaO_pushfstring(fs.L, CLib.CharPtr.toCharPtr("main function has more than %d %s"), limit, what) : LuaObject.luaO_pushfstring(fs.L, CLib.CharPtr.toCharPtr("function at line %d has more than %d %s"), fs.f.linedefined, limit, what);
		LuaLex.luaX_lexerror(fs.ls, msg, 0);
	}

	function testnext(ls: LuaLex.LexState, c: number): number {
		if (ls.t.token === c) {
			LuaLex.luaX_next(ls);
			return 1;
		}
		else {
			return 0;
		}
	}

	function check(ls: LuaLex.LexState, c: number): void {
		if (ls.t.token !== c) {
			error_expected(ls, c);
		}
	}

	function checknext(ls: LuaLex.LexState, c: number): void {
		check(ls, c);
		LuaLex.luaX_next(ls);
	}

	export function check_condition(ls: LuaLex.LexState, c: boolean, msg: CLib.CharPtr): void {
		if (!(c)) {
			LuaLex.luaX_syntaxerror(ls, msg);
		}
	}

	function check_match(ls: LuaLex.LexState, what: number, who: number, where: number): void {
		if (testnext(ls, what) === 0) {
			if (where === ls.linenumber) {
				error_expected(ls, what);
			}
			else {
				LuaLex.luaX_syntaxerror(ls, LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr(LuaConf.getLUA_QS() + " expected (to close " + LuaConf.getLUA_QS() + " at line %d)"), LuaLex.luaX_token2str(ls, what), LuaLex.luaX_token2str(ls, who), where));
			}
		}
	}

	function str_checkname(ls: LuaLex.LexState): LuaObject.TString {
		let ts: LuaObject.TString;
		check(ls, LuaLex.RESERVED.TK_NAME);
		ts = ls.t.seminfo.ts;
		LuaLex.luaX_next(ls);
		return ts;
	}

	function init_exp(e: expdesc, k: expkind, i: number): void {
		e.f = e.t = LuaCode.NO_JUMP;
		e.k = k;
		e.u.s.info = i;
	}

	function codestring(ls: LuaLex.LexState, e: expdesc, s: LuaObject.TString): void {
		init_exp(e, expkind.VK, LuaCode.luaK_stringK(ls.fs, s));
	}

	function checkname(ls: LuaLex.LexState, e: expdesc): void {
		codestring(ls, e, str_checkname(ls));
	}

	function registerlocalvar(ls: LuaLex.LexState, varname: LuaObject.TString): number {
		const fs = ls.fs;
		const f = fs.f;
		let oldsize = f.sizelocvars;
		const locvars_ref: LuaObject.LocVar[][] = [null as any];
		locvars_ref[0] = f.locvars;
		const sizelocvars_ref = Conv.newInts(1);
		sizelocvars_ref[0] = f.sizelocvars;
		LuaMem.luaM_growvector_LocVar(ls.L, locvars_ref, fs.nlocvars, sizelocvars_ref, CLib.SHRT_MAX, CLib.CharPtr.toCharPtr("too many local variables"), new ClassType(ClassType.TYPE_LOCVAR)); //ref - ref
		f.sizelocvars = sizelocvars_ref[0];
		f.locvars = locvars_ref[0];
		while (oldsize < f.sizelocvars) {
			f.locvars[oldsize++].varname = null;
		}
		f.locvars[fs.nlocvars].varname = varname;
		LuaGC.luaC_objbarrier(ls.L, f, varname);
		return fs.nlocvars++;
	}

	export function new_localvarliteral(ls: LuaLex.LexState, v: CLib.CharPtr, n: number): void {
		new_localvar(ls, LuaLex.luaX_newstring(ls, CLib.CharPtr.toCharPtr("" + v), (v.chars.length - 1)), n); //(uint)
	}

	function new_localvar(ls: LuaLex.LexState, name: LuaObject.TString, n: number): void {
		const fs = ls.fs;
		luaY_checklimit(fs, fs.nactvar + n + 1, LuaConf.LUAI_MAXVARS, CLib.CharPtr.toCharPtr("local variables"));
		fs.actvar[fs.nactvar + n] = registerlocalvar(ls, name); //ushort
	}

	function adjustlocalvars(ls: LuaLex.LexState, nvars: number): void {
		const fs = ls.fs;
		fs.nactvar = LuaLimits.cast_byte(fs.nactvar + nvars);
		for (; nvars !== 0; nvars--) {
			getlocvar(fs, fs.nactvar - nvars).startpc = fs.pc;
		}
	}

	function removevars(ls: LuaLex.LexState, tolevel: number): void {
		const fs = ls.fs;
		while (fs.nactvar > tolevel) {
			getlocvar(fs, --fs.nactvar).endpc = fs.pc;
		}
	}

	function indexupvalue(fs: FuncState, name: LuaObject.TString, v: expdesc): number {
		let i: number;
		const f = fs.f;
		let oldsize = f.sizeupvalues;
		for (i = 0; i < f.nups; i++) {
			if (fs.upvalues[i].k === expkindToInt(v.k) && fs.upvalues[i].info === v.u.s.info) {
				LuaLimits.lua_assert(f.upvalues[i] === name);
				return i;
			}
		}
		// new one 
		luaY_checklimit(fs, f.nups + 1, LuaConf.LUAI_MAXUPVALUES, CLib.CharPtr.toCharPtr("upvalues"));
		const upvalues_ref: LuaObject.TString[][] = [null as any];
		upvalues_ref[0] = f.upvalues;
		const sizeupvalues_ref = Conv.newInts(1);
		sizeupvalues_ref[0] = f.sizeupvalues;
		LuaMem.luaM_growvector_TString(fs.L, upvalues_ref, f.nups, sizeupvalues_ref, LuaLimits.MAX_INT, CLib.CharPtr.toCharPtr(""), new ClassType(ClassType.TYPE_TSTRING)); //ref - ref
		f.sizeupvalues = sizeupvalues_ref[0];
		f.upvalues = upvalues_ref[0];
		while (oldsize < f.sizeupvalues) {
			f.upvalues[oldsize++] = null;
		}
		f.upvalues[f.nups] = name;
		LuaGC.luaC_objbarrier(fs.L, f, name);
		LuaLimits.lua_assert(v.k === expkind.VLOCAL || v.k === expkind.VUPVAL);
		fs.upvalues[f.nups].k = LuaLimits.cast_byte(expkindToInt(v.k));
		fs.upvalues[f.nups].info = LuaLimits.cast_byte(v.u.s.info);
		return f.nups++;
	}

	function searchvar(fs: FuncState, n: LuaObject.TString): number {
		let i: number;
		for (i = fs.nactvar - 1; i >= 0; i--) {
			if (n === getlocvar(fs, i).varname) {
				return i;
			}
		}
		return -1; // not found 
	}

	function markupval(fs: FuncState, level: number): void {
		let bl = fs.bl;
		while ((bl !== null) && bl.nactvar > level) {
			bl = bl.previous;
		}
		if (bl !== null) {
			bl.upval = 1;
		}
	}

	function singlevaraux(fs: FuncState, n: LuaObject.TString, var_: expdesc, base_: number): expkind {
		if (fs === null) {
			// no more levels? 
			init_exp(var_, expkind.VGLOBAL, LuaOpCodes.NO_REG); // default is global variable 
			return expkind.VGLOBAL;
		}
		else {
			const v = searchvar(fs, n); // look up at current level 
			if (v >= 0) {
				init_exp(var_, expkind.VLOCAL, v);
				if (base_ === 0) {
					markupval(fs, v); // local will be used as an upval 
				}
				return expkind.VLOCAL;
			}
			else {
				// not found at current level; try upper one 
				if (singlevaraux(fs.prev, n, var_, 0) === expkind.VGLOBAL) {
					return expkind.VGLOBAL;
				}
				var_.u.s.info = indexupvalue(fs, n, var_); // else was LOCAL or UPVAL 
				var_.k = expkind.VUPVAL; // upvalue in this level 
				return expkind.VUPVAL;
			}
		}
	}

	function singlevar(ls: LuaLex.LexState, var_: expdesc): void {
		const varname = str_checkname(ls);
		const fs = ls.fs;
		if (singlevaraux(fs, varname, var_, 1) === expkind.VGLOBAL) {
			var_.u.s.info = LuaCode.luaK_stringK(fs, varname); // info points to global name 
		}
	}

	function adjust_assign(ls: LuaLex.LexState, nvars: number, nexps: number, e: expdesc): void {
		const fs = ls.fs;
		let extra = nvars - nexps;
		if (hasmultret(e.k) !== 0) {
			extra++; // includes call itself 
			if (extra < 0) {
				extra = 0;
			}
			LuaCode.luaK_setreturns(fs, e, extra); // last exp. provides the difference 
			if (extra > 1) {
				LuaCode.luaK_reserveregs(fs, extra - 1);
			}
		}
		else {
			if (e.k !== expkind.VVOID) {
				LuaCode.luaK_exp2nextreg(fs, e); // close last expression 
			}
			if (extra > 0) {
				const reg = fs.freereg;
				LuaCode.luaK_reserveregs(fs, extra);
				LuaCode.luaK_nil(fs, reg, extra);
			}
		}
	}

	function enterlevel(ls: LuaLex.LexState): void {
		if (++ls.L.nCcalls > LuaConf.LUAI_MAXCCALLS) {
			LuaLex.luaX_lexerror(ls, CLib.CharPtr.toCharPtr("chunk has too many syntax levels"), 0);
		}
	}

	function leavelevel(ls: LuaLex.LexState): void {
		ls.L.nCcalls--;
	}

	function enterblock(fs: FuncState, bl: BlockCnt, isbreakable: number): void { //lu_byte
		bl.breaklist = LuaCode.NO_JUMP;
		bl.isbreakable = isbreakable;
		bl.nactvar = fs.nactvar;
		bl.upval = 0;
		bl.previous = fs.bl;
		fs.bl = bl;
		LuaLimits.lua_assert(fs.freereg === fs.nactvar);
	}

	function leaveblock(fs: FuncState): void {
		const bl = fs.bl;
		fs.bl = bl.previous;
		removevars(fs.ls, bl.nactvar);
		if (bl.upval !== 0) {
			LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_CLOSE, bl.nactvar, 0, 0);
		}
		// a block either controls scope or breaks (never both) 
		LuaLimits.lua_assert((bl.isbreakable === 0) || (bl.upval === 0));
		LuaLimits.lua_assert(bl.nactvar === fs.nactvar);
		fs.freereg = fs.nactvar; // free registers 
		LuaCode.luaK_patchtohere(fs, bl.breaklist);
	}

	function pushclosure(ls: LuaLex.LexState, func: FuncState, v: expdesc): void {
		const fs = ls.fs;
		const f = fs.f;
		let oldsize = f.sizep;
		let i: number;
		const p_ref: LuaObject.Proto[][] = [null as any];
		p_ref[0] = f.p;
		const sizep_ref = Conv.newInts(1);
		sizep_ref[0] = f.sizep;
		LuaMem.luaM_growvector_Proto(ls.L, p_ref, fs.np, sizep_ref, LuaOpCodes.MAXARG_Bx, CLib.CharPtr.toCharPtr("constant table overflow"), new ClassType(ClassType.TYPE_PROTO)); //ref - ref
		f.sizep = sizep_ref[0];
		f.p = p_ref[0];
		while (oldsize < f.sizep) {
			f.p[oldsize++] = null;
		}
		f.p[fs.np++] = func.f;
		LuaGC.luaC_objbarrier(ls.L, f, func.f);
		init_exp(v, expkind.VRELOCABLE, LuaCode.luaK_codeABx(fs, LuaOpCodes.OpCode.OP_CLOSURE, 0, fs.np - 1));
		for (i = 0; i < func.f.nups; i++) {
			const o = (func.upvalues[i].k === expkind.VLOCAL) ? LuaOpCodes.OpCode.OP_MOVE : LuaOpCodes.OpCode.OP_GETUPVAL;
			LuaCode.luaK_codeABC(fs, o, 0, func.upvalues[i].info, 0);
		}
	}

	function open_func(ls: LuaLex.LexState, fs: FuncState): void {
		const L = ls.L;
		const f = LuaFunc.luaF_newproto(L);
		fs.f = f;
		fs.prev = ls.fs; // linked list of funcstates 
		fs.ls = ls;
		fs.L = L;
		ls.fs = fs;
		fs.pc = 0;
		fs.lasttarget = -1;
		fs.jpc = LuaCode.NO_JUMP;
		fs.freereg = 0;
		fs.nk = 0;
		fs.np = 0;
		fs.nlocvars = 0;
		fs.nactvar = 0;
		fs.bl = null;
		f.source = ls.source;
		f.maxstacksize = 2; // registers 0/1 are always valid 
		fs.h = LuaTable.luaH_new(L, 0, 0);
		// anchor table of constants and prototype (to avoid being collected) 
		LuaObject.sethvalue2s(L, L.top, fs.h);
		LuaDo.incr_top(L);
		LuaObject.setptvalue2s(L, L.top, f);
		LuaDo.incr_top(L);
	}

	let lastfunc: LuaObject.Proto = null;

	function close_func(ls: LuaLex.LexState): void {
		const L = ls.L;
		const fs = ls.fs;
		const f = fs.f;
		lastfunc = f;
		removevars(ls, 0);
		LuaCode.luaK_ret(fs, 0, 0); // final return 
		const code_ref: number[][] = [null as any];
		code_ref[0] = f.code;
		LuaMem.luaM_reallocvector_long(L, code_ref, f.sizecode, fs.pc, new ClassType(ClassType.TYPE_LONG)); //, typeof(Instruction) - ref
		f.code = code_ref[0];
		f.sizecode = fs.pc;
		const lineinfo_ref: number[][] = [null as any];
		lineinfo_ref[0] = f.lineinfo;
		LuaMem.luaM_reallocvector_int(L, lineinfo_ref, f.sizelineinfo, fs.pc, new ClassType(ClassType.TYPE_INT)); //, typeof(int) - ref
		f.lineinfo = lineinfo_ref[0];
		f.sizelineinfo = fs.pc;
		const k_ref: LuaObject.TValue[][] = [null as any];
		k_ref[0] = f.k;
		LuaMem.luaM_reallocvector_TValue(L, k_ref, f.sizek, fs.nk, new ClassType(ClassType.TYPE_TVALUE)); //, TValue - ref
		f.k = k_ref[0];
		f.sizek = fs.nk;
		const p_ref: LuaObject.Proto[][] = [null as any];
		p_ref[0] = f.p;
		LuaMem.luaM_reallocvector_Proto(L, p_ref, f.sizep, fs.np, new ClassType(ClassType.TYPE_PROTO)); //, Proto - ref
		f.p = p_ref[0];
		f.sizep = fs.np;
		for (let i = 0; i < f.p.length; i++) {
			f.p[i].protos = f.p;
			f.p[i].index = i;
		}
		const locvars_ref: LuaObject.LocVar[][] = [null as any];
		locvars_ref[0] = f.locvars;
		LuaMem.luaM_reallocvector_LocVar(L, locvars_ref, f.sizelocvars, fs.nlocvars, new ClassType(ClassType.TYPE_LOCVAR)); //, LocVar - ref
		f.locvars = locvars_ref[0];
		f.sizelocvars = fs.nlocvars;
		const upvalues_ref: LuaObject.TString[][] = [null as any];
		upvalues_ref[0] = f.upvalues;
		LuaMem.luaM_reallocvector_TString(L, upvalues_ref, f.sizeupvalues, f.nups, new ClassType(ClassType.TYPE_TSTRING)); //, TString - ref
		f.upvalues = upvalues_ref[0];
		f.sizeupvalues = f.nups;
		LuaLimits.lua_assert(LuaDebug.luaG_checkcode(f));
		LuaLimits.lua_assert(fs.bl === null);
		ls.fs = fs.prev;
		L.top = LuaObject.TValue.minus(L.top, 2); // remove table and prototype from the stack 
		// last token read was anchored in defunct function; must reanchor it 
		if (fs !== null) {
			anchor_token(ls);
		}
	}

	export function luaY_parser(L: LuaState.lua_State, z: LuaZIO.ZIO, buff: LuaZIO.Mbuffer, name: CLib.CharPtr): LuaObject.Proto {
		const lexstate = new LuaLex.LexState();
		const funcstate = new FuncState();
		lexstate.buff = buff;
		LuaLex.luaX_setinput(L, lexstate, z, LuaString.luaS_new(L, name));
		open_func(lexstate, funcstate);
		funcstate.f.is_vararg = LuaObject.VARARG_ISVARARG; // main func. is always vararg 
		LuaLex.luaX_next(lexstate); // read first token 
		chunk(lexstate);
		check(lexstate, LuaLex.RESERVED.TK_EOS);
		close_func(lexstate);
		LuaLimits.lua_assert(funcstate.prev === null);
		LuaLimits.lua_assert(funcstate.f.nups === 0);
		LuaLimits.lua_assert(lexstate.fs === null);
		return funcstate.f;
	}

	//============================================================
	// GRAMMAR RULES 
	//============================================================

	function field(ls: LuaLex.LexState, v: expdesc): void {
		// field . ['.' | ':'] NAME 
		const fs = ls.fs;
		const key = new expdesc();
		LuaCode.luaK_exp2anyreg(fs, v);
		LuaLex.luaX_next(ls); // skip the dot or colon 
		checkname(ls, key);
		LuaCode.luaK_indexed(fs, v, key);
	}

	function yindex(ls: LuaLex.LexState, v: expdesc): void {
		// index . '[' expr ']' 
		LuaLex.luaX_next(ls); // skip the '[' 
		expr(ls, v);
		LuaCode.luaK_exp2val(ls.fs, v);
		checknext(ls, 93); // ']'
	}

	//        
	//		 ** {======================================================================
	//		 ** Rules for Constructors
	//		 ** =======================================================================
	//
	export class ConsControl {
		public v: expdesc = new expdesc();  /* last list item read */
		public t: expdesc = null;  /* table descriptor */
		public nh: number = 0;  /* total number of `record' elements */
		public na: number = 0;  /* total number of array elements */
		public tostore: number = 0;  /* number of array elements pending to be stored */
	}

	function recfield(ls: LuaLex.LexState, cc: ConsControl): void {
		// recfield . (NAME | `['exp1`]') = exp1 
		const fs = ls.fs;
		const reg = ls.fs.freereg;
		const key = new expdesc(), val = new expdesc();
		let rkkey: number;
		if (ls.t.token === LuaLex.RESERVED.TK_NAME) {
			luaY_checklimit(fs, cc.nh, LuaLimits.MAX_INT, CLib.CharPtr.toCharPtr("items in a constructor"));
			checkname(ls, key);
		}
		else { // ls.t.token == '[' 
			yindex(ls, key);
		}
		cc.nh++;
		checknext(ls, 61); // '='
		rkkey = LuaCode.luaK_exp2RK(fs, key);
		expr(ls, val);
		LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_SETTABLE, cc.t.u.s.info, rkkey, LuaCode.luaK_exp2RK(fs, val));
		fs.freereg = reg; // free registers 
	}

	function closelistfield(fs: FuncState, cc: ConsControl): void {
		if (cc.v.k === expkind.VVOID) {
			return; // there is no list item 
		}
		LuaCode.luaK_exp2nextreg(fs, cc.v);
		cc.v.k = expkind.VVOID;
		if (cc.tostore === LuaOpCodes.LFIELDS_PER_FLUSH) {
			LuaCode.luaK_setlist(fs, cc.t.u.s.info, cc.na, cc.tostore); // flush 
			cc.tostore = 0; // no more items pending 
		}
	}

	function lastlistfield(fs: FuncState, cc: ConsControl): void {
		if (cc.tostore === 0) {
			return;
		}
		if (hasmultret(cc.v.k) !== 0) {
			LuaCode.luaK_setmultret(fs, cc.v);
			LuaCode.luaK_setlist(fs, cc.t.u.s.info, cc.na, Lua.LUA_MULTRET);
			cc.na--; // do not count last expression (unknown number of elements) 
		}
		else {
			if (cc.v.k !== expkind.VVOID) {
				LuaCode.luaK_exp2nextreg(fs, cc.v);
			}
			LuaCode.luaK_setlist(fs, cc.t.u.s.info, cc.na, cc.tostore);
		}
	}

	function listfield(ls: LuaLex.LexState, cc: ConsControl): void {
		expr(ls, cc.v);
		luaY_checklimit(ls.fs, cc.na, LuaLimits.MAX_INT, CLib.CharPtr.toCharPtr("items in a constructor"));
		cc.na++;
		cc.tostore++;
	}

	function constructor(ls: LuaLex.LexState, t: expdesc): void {
		// constructor . ?? 
		const fs = ls.fs;
		const line = ls.linenumber;
		const pc = LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_NEWTABLE, 0, 0, 0);
		const cc = new ConsControl();
		cc.na = cc.nh = cc.tostore = 0;
		cc.t = t;
		init_exp(t, expkind.VRELOCABLE, pc);
		init_exp(cc.v, expkind.VVOID, 0); // no value (yet) 
		LuaCode.luaK_exp2nextreg(ls.fs, t); // fix it at stack top (for gc) 
		checknext(ls, 123); // '{'
		do {
			LuaLimits.lua_assert(cc.v.k === expkind.VVOID || cc.tostore > 0);
			if (ls.t.token === 125) { // '}'
				break;
			}
			closelistfield(fs, cc);
			switch (ls.t.token) {
				case LuaLex.RESERVED.TK_NAME: {
					// may be listfields or recfields 
					LuaLex.luaX_lookahead(ls);
					if (ls.lookahead.token !== 61) { // expression? // '='
						listfield(ls, cc);
					}
					else {
						recfield(ls, cc);
					}
					break;
				}
				case 91: { // '['
					// constructor_item . recfield 
					recfield(ls, cc);
					break;
				}
				default: {
					// constructor_part . listfield 
					listfield(ls, cc);
					break;
				}
			}
		}
		while ((testnext(ls, 44) !== 0) || (testnext(ls, 59) !== 0)); // ',' ';'
		check_match(ls, 125, 123, line); // '}' '{'
		lastlistfield(fs, cc);
		LuaOpCodes.SETARG_B(new LuaCode.InstructionPtr(fs.f.code, pc), LuaObject.luaO_int2fb(Conv.toInt(cc.na))); // set initial array size  - uint
		LuaOpCodes.SETARG_C(new LuaCode.InstructionPtr(fs.f.code, pc), LuaObject.luaO_int2fb(Conv.toInt(cc.nh))); // set initial table size  - uint
	}

	// }====================================================================== 

	function parlist(ls: LuaLex.LexState): void {
		// parlist . [ param { `,' param } ] 
		const fs = ls.fs;
		const f = fs.f;
		let nparams = 0;
		f.is_vararg = 0;
		if (ls.t.token !== 41) { // ')'
			// is `parlist' not empty? 
			do {
				switch (ls.t.token) {
					case LuaLex.RESERVED.TK_NAME: {
						// param . NAME 
						new_localvar(ls, str_checkname(ls), nparams++);
						break;
					}
					case LuaLex.RESERVED.TK_DOTS: {
						// param . `...' 
						LuaLex.luaX_next(ls);
						///#if LUA_COMPAT_VARARG
						// use `arg' as default name 
						new_localvarliteral(ls, CLib.CharPtr.toCharPtr("arg"), nparams++);
						f.is_vararg = LuaObject.VARARG_HASARG | LuaObject.VARARG_NEEDSARG;
						///#endif
						f.is_vararg |= LuaObject.VARARG_ISVARARG;
						break;
					}
					default: {
						LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("<name> or " + LuaConf.LUA_QL("...") + " expected"));
						break;
					}
				}
			}
			while ((f.is_vararg === 0) && (testnext(ls, 44) !== 0)); // ','
		}
		adjustlocalvars(ls, nparams);
		f.numparams = LuaLimits.cast_byte(fs.nactvar - (f.is_vararg & LuaObject.VARARG_HASARG));
		LuaCode.luaK_reserveregs(fs, fs.nactvar); // reserve register for parameters 
	}

	function body(ls: LuaLex.LexState, e: expdesc, needself: number, line: number): void {
		// body .  `(' parlist `)' chunk END 
		const new_fs = new FuncState();
		open_func(ls, new_fs);
		new_fs.f.linedefined = line;
		checknext(ls, 40); // '('
		if (needself !== 0) {
			new_localvarliteral(ls, CLib.CharPtr.toCharPtr("self"), 0);
			adjustlocalvars(ls, 1);
		}
		parlist(ls);
		checknext(ls, 41); // ')'
		chunk(ls);
		new_fs.f.lastlinedefined = ls.linenumber;
		check_match(ls, LuaLex.RESERVED.TK_END, LuaLex.RESERVED.TK_FUNCTION, line);
		close_func(ls);
		pushclosure(ls, new_fs, e);
	}

	function explist1(ls: LuaLex.LexState, v: expdesc): number {
		// explist1 . expr { `,' expr } 
		let n = 1; // at least one expression 
		expr(ls, v);
		while (testnext(ls, 44) !== 0) { // ','
			LuaCode.luaK_exp2nextreg(ls.fs, v);
			expr(ls, v);
			n++;
		}
		return n;
	}

	function funcargs(ls: LuaLex.LexState, f: expdesc): void {
		const fs = ls.fs;
		const args = new expdesc();
		let base_: number, nparams: number;
		const line = ls.linenumber;
		switch (ls.t.token) {
			case 40: { // '('
				// funcargs . `(' [ explist1 ] `)' 
				if (line !== ls.lastline) {
					LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("ambiguous syntax (function call x new statement)"));
				}
				LuaLex.luaX_next(ls);
				if ((ls.t.token as number) === 41) { // arg list is empty? // ')'
					args.k = expkind.VVOID;
				}
				else {
					explist1(ls, args);
					LuaCode.luaK_setmultret(fs, args);
				}
				check_match(ls, 41, 40, line); // ')' '('
				break;
			}
			case 123: { // '{'
				// funcargs . constructor 
				constructor(ls, args);
				break;
			}
			case LuaLex.RESERVED.TK_STRING: {
				// funcargs . STRING 
				codestring(ls, args, ls.t.seminfo.ts);
				LuaLex.luaX_next(ls); // must use `seminfo' before `next' 
				break;
			}
			default: {
				LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("function arguments expected"));
				return;
			}
		}
		LuaLimits.lua_assert(f.k === expkind.VNONRELOC);
		base_ = f.u.s.info; // base_ register for call 
		if (hasmultret(args.k) !== 0) {
			nparams = Lua.LUA_MULTRET; // open call 
		}
		else {
			if (args.k !== expkind.VVOID) {
				LuaCode.luaK_exp2nextreg(fs, args); // close last argument 
			}
			nparams = fs.freereg - (base_ + 1);
		}
		init_exp(f, expkind.VCALL, LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_CALL, base_, nparams + 1, 2));
		LuaCode.luaK_fixline(fs, line);
		fs.freereg = base_ + 1; // call remove function and arguments and leaves
		//									(unless changed) one result 
	}

	//        
	//		 ** {======================================================================
	//		 ** Expression parsing
	//		 ** =======================================================================
	//		 

	function prefixexp(ls: LuaLex.LexState, v: expdesc): void {
		// prefixexp . NAME | '(' expr ')' 
		switch (ls.t.token) {
			case 40: { // '('
				const line = ls.linenumber;
				LuaLex.luaX_next(ls);
				expr(ls, v);
				check_match(ls, 41, 40, line);
				LuaCode.luaK_dischargevars(ls.fs, v);
				return;
			}
			case LuaLex.RESERVED.TK_NAME: {
				singlevar(ls, v);
				return;
			}
			default: {
				LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("unexpected symbol"));
				return;
			}
		}
	}

	function primaryexp(ls: LuaLex.LexState, v: expdesc): void {
		//             primaryexp .
		//				prefixexp { `.' NAME | `[' exp `]' | `:' NAME funcargs | funcargs } 
		const fs = ls.fs;
		prefixexp(ls, v);
		for (;;) {
			switch (ls.t.token) {
				case 46: { // '.'
					// field 
					field(ls, v);
					break;
				}
				case 91: { // '['
					// `[' exp1 `]' 
					const key = new expdesc();
					LuaCode.luaK_exp2anyreg(fs, v);
					yindex(ls, key);
					LuaCode.luaK_indexed(fs, v, key);
					break;
				}
				case 58: { // ':'
					// `:' NAME funcargs 
					const key = new expdesc();
					LuaLex.luaX_next(ls);
					checkname(ls, key);
					LuaCode.luaK_self(fs, v, key);
					funcargs(ls, v);
					break;
				}
				case 40: // '('
				case LuaLex.RESERVED.TK_STRING:
				case 123: { // '{'
					// funcargs 
					LuaCode.luaK_exp2nextreg(fs, v);
					funcargs(ls, v);
					break;
				}
				default: {
					return;
				}
			}
		}
	}

	function simpleexp(ls: LuaLex.LexState, v: expdesc): void {
		//             simpleexp . NUMBER | STRING | NIL | true | false | ... |
		//						  constructor | FUNCTION body | primaryexp 
		switch (ls.t.token) {
			case LuaLex.RESERVED.TK_NUMBER: {
				init_exp(v, expkind.VKNUM, 0);
				v.u.nval = ls.t.seminfo.r;
				break;
			}
			case LuaLex.RESERVED.TK_STRING: {
				codestring(ls, v, ls.t.seminfo.ts);
				break;
			}
			case LuaLex.RESERVED.TK_NIL: {
				init_exp(v, expkind.VNIL, 0);
				break;
			}
			case LuaLex.RESERVED.TK_TRUE: {
				init_exp(v, expkind.VTRUE, 0);
				break;
			}
			case LuaLex.RESERVED.TK_FALSE: {
				init_exp(v, expkind.VFALSE, 0);
				break;
			}
			case LuaLex.RESERVED.TK_DOTS: {
				// vararg 
				const fs = ls.fs;
				check_condition(ls, fs.f.is_vararg !== 0, CLib.CharPtr.toCharPtr("cannot use " + LuaConf.LUA_QL("...") + " outside a vararg function"));
				fs.f.is_vararg &= Conv.toByte((~LuaObject.VARARG_NEEDSARG) & 0xff); // don't need 'arg'  - lu_byte - unchecked
				init_exp(v, expkind.VVARARG, LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_VARARG, 0, 1, 0));
				break;
			}
			case 123: { // '{'
				// constructor 
				constructor(ls, v);
				return;
			}
			case LuaLex.RESERVED.TK_FUNCTION: {
				LuaLex.luaX_next(ls);
				body(ls, v, 0, ls.linenumber);
				return;
			}
			default: {
				primaryexp(ls, v);
				return;
			}
		}
		LuaLex.luaX_next(ls);
	}

	function getunopr(op: number): LuaCode.UnOpr {
		switch (op) {
			case LuaLex.RESERVED.TK_NOT: {
				return LuaCode.UnOpr.OPR_NOT;
			}
			case 45: { // '-'
				return LuaCode.UnOpr.OPR_MINUS;
			}
			case 35: { // '#'
				return LuaCode.UnOpr.OPR_LEN;
			}
			default: {
				return LuaCode.UnOpr.OPR_NOUNOPR;
			}
		}
	}

	function getbinopr(op: number): LuaCode.BinOpr {
		switch (op) {
			case 43: { // '+'
				return LuaCode.BinOpr.OPR_ADD;
			}
			case 45: { // '-'
				return LuaCode.BinOpr.OPR_SUB;
			}
			case 42: { // '*'
				return LuaCode.BinOpr.OPR_MUL;
			}
			case 47: { // '/'
				return LuaCode.BinOpr.OPR_DIV;
			}
			case 37: { // '%'
				return LuaCode.BinOpr.OPR_MOD;
			}
			case 94: { // '^'
				return LuaCode.BinOpr.OPR_POW;
			}
			case LuaLex.RESERVED.TK_CONCAT: {
				return LuaCode.BinOpr.OPR_CONCAT;
			}
			case LuaLex.RESERVED.TK_NE: {
				return LuaCode.BinOpr.OPR_NE;
			}
			case LuaLex.RESERVED.TK_EQ: {
				return LuaCode.BinOpr.OPR_EQ;
			}
			case 60: { // '<'
				return LuaCode.BinOpr.OPR_LT;
			}
			case LuaLex.RESERVED.TK_LE: {
				return LuaCode.BinOpr.OPR_LE;
			}
			case 62: { // '>'
				return LuaCode.BinOpr.OPR_GT;
			}
			case LuaLex.RESERVED.TK_GE: {
				return LuaCode.BinOpr.OPR_GE;
			}
			case LuaLex.RESERVED.TK_AND: {
				return LuaCode.BinOpr.OPR_AND;
			}
			case LuaLex.RESERVED.TK_OR: {
				return LuaCode.BinOpr.OPR_OR;
			}
			default: {
				return LuaCode.BinOpr.OPR_NOBINOPR;
			}
		}
	}

	export class priority_ {
		public left: number = 0; /*Byte*/ /*lu_byte*/ /* left priority for each binary operator */
		public right: number = 0; /*Byte*/ /*lu_byte*/ /* right priority */

		/*Byte*/ /*lu_byte*/
		constructor(left: number, right: number) {
			this.left = left;
			this.right = right;
		}
	}

	// ORDER OPR 
	// `+' `-' `/' `%' 
	// power and concat (right associative) 
	// equality and inequality 
	// order 
	// logical (and/or) 
	const priority: priority_[] = [
		new priority_(6, 6),
		new priority_(6, 6),
		new priority_(7, 7),
		new priority_(7, 7),
		new priority_(7, 7),
		new priority_(10, 9),
		new priority_(5, 4),
		new priority_(3, 3),
		new priority_(3, 3),
		new priority_(3, 3),
		new priority_(3, 3),
		new priority_(3, 3),
		new priority_(3, 3),
		new priority_(2, 2),
		new priority_(1, 1)
	];

	export const UNARY_PRIORITY = 8; // priority for unary operators 

	//        
	//		 ** subexpr . (simpleexp | unop subexpr) { binop subexpr }
	//		 ** where `binop' is any binary operator with a priority higher than `limit'
	//		 
	function subexpr(ls: LuaLex.LexState, v: expdesc, limit: number): LuaCode.BinOpr { //uint
		let op: LuaCode.BinOpr; // = new BinOpr();
		let uop: LuaCode.UnOpr; // = new UnOpr();
		enterlevel(ls);
		uop = getunopr(ls.t.token);
		if (uop !== LuaCode.UnOpr.OPR_NOUNOPR) {
			LuaLex.luaX_next(ls);
			subexpr(ls, v, UNARY_PRIORITY);
			LuaCode.luaK_prefix(ls.fs, uop, v);
		}
		else {
			simpleexp(ls, v);
		}
		// expand while operators have priorities higher than `limit' 
		op = getbinopr(ls.t.token);
		while (op !== LuaCode.BinOpr.OPR_NOBINOPR && priority[op].left > limit) {
			const v2 = new expdesc();
			let nextop: LuaCode.BinOpr;
			LuaLex.luaX_next(ls);
			LuaCode.luaK_infix(ls.fs, op, v);
			// read sub-expression with higher priority 
			nextop = subexpr(ls, v2, priority[op].right);
			LuaCode.luaK_posfix(ls.fs, op, v, v2);
			op = nextop;
		}
		leavelevel(ls);
		return op; // return first untreated operator 
	}

	function expr(ls: LuaLex.LexState, v: expdesc): void {
		subexpr(ls, v, 0);
	}

	// }==================================================================== 

	//        
	//		 ** {======================================================================
	//		 ** Rules for Statements
	//		 ** =======================================================================
	//		 

	function block_follow(token: number): number {
		switch (token) {
			case LuaLex.RESERVED.TK_ELSE:
			case LuaLex.RESERVED.TK_ELSEIF:
			case LuaLex.RESERVED.TK_END:
			case LuaLex.RESERVED.TK_UNTIL:
			case LuaLex.RESERVED.TK_EOS: {
				return 1;
			}
			default: {
				return 0;
			}
		}
	}

	function block(ls: LuaLex.LexState): void {
		// block . chunk 
		const fs = ls.fs;
		const bl = new BlockCnt();
		enterblock(fs, bl, 0);
		chunk(ls);
		LuaLimits.lua_assert(bl.breaklist === LuaCode.NO_JUMP);
		leaveblock(fs);
	}

	/*
	 ** structure to chain all variables in the left-hand side of an
	 ** assignment
	 */
	export class LHS_assign {
		public prev: LHS_assign = null;
		public v: LuaParser.expdesc = new LuaParser.expdesc();  /* variable (global, local, upvalue, or indexed) */
	}

	//        
	//		 ** check whether, in an assignment to a local variable, the local variable
	//		 ** is needed in a previous assignment (to a table). If so, save original
	//		 ** local value in a safe place and use this safe copy in the previous
	//		 ** assignment.
	//		 
	function check_conflict(ls: LuaLex.LexState, lh: LHS_assign, v: expdesc): void {
		const fs = ls.fs;
		const extra = fs.freereg; // eventual position to save local variable 
		let conflict = 0;
		for (; lh !== null; lh = lh.prev) {
			if (lh.v.k === expkind.VINDEXED) {
				if (lh.v.u.s.info === v.u.s.info) {
					// conflict? 
					conflict = 1;
					lh.v.u.s.info = extra; // previous assignment will use safe copy 
				}
				if (lh.v.u.s.aux === v.u.s.info) {
					// conflict? 
					conflict = 1;
					lh.v.u.s.aux = extra; // previous assignment will use safe copy 
				}
			}
		}
		if (conflict !== 0) {
			LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_MOVE, fs.freereg, v.u.s.info, 0); // make copy 
			LuaCode.luaK_reserveregs(fs, 1);
		}
	}

	function assignment(ls: LuaLex.LexState, lh: LHS_assign, nvars: number): void {
		const e = new expdesc();
		check_condition(ls, expkind.VLOCAL <= lh.v.k && lh.v.k <= expkind.VINDEXED, CLib.CharPtr.toCharPtr("syntax error"));
		if (testnext(ls, 44) !== 0) { // ','
			// assignment . `,' primaryexp assignment 
			const nv = new LHS_assign();
			nv.prev = lh;
			primaryexp(ls, nv.v);
			if (nv.v.k === expkind.VLOCAL) {
				check_conflict(ls, lh, nv.v);
			}
			luaY_checklimit(ls.fs, nvars, LuaConf.LUAI_MAXCCALLS - ls.L.nCcalls, CLib.CharPtr.toCharPtr("variables in assignment"));
			assignment(ls, nv, nvars + 1);
		}
		else {
			// assignment . `=' explist1 
			let nexps: number;
			checknext(ls, 61); // '='
			nexps = explist1(ls, e);
			if (nexps !== nvars) {
				adjust_assign(ls, nvars, nexps, e);
				if (nexps > nvars) {
					ls.fs.freereg -= nexps - nvars; // remove extra values 
				}
			}
			else {
				LuaCode.luaK_setoneret(ls.fs, e); // close last expression 
				LuaCode.luaK_storevar(ls.fs, lh.v, e);
				return; // avoid default 
			}
		}
		init_exp(e, expkind.VNONRELOC, ls.fs.freereg - 1); // default assignment 
		LuaCode.luaK_storevar(ls.fs, lh.v, e);
	}

	function cond(ls: LuaLex.LexState): number {
		// cond . exp 
		const v = new expdesc();
		expr(ls, v); // read condition 
		if (v.k === expkind.VNIL) { // `falses' are all equal here 
			v.k = expkind.VFALSE;
		}
		LuaCode.luaK_goiftrue(ls.fs, v);
		return v.f;
	}

	function breakstat(ls: LuaLex.LexState): void {
		const fs = ls.fs;
		let bl = fs.bl;
		let upval = 0;
		while ((bl !== null) && (bl.isbreakable === 0)) {
			upval |= bl.upval;
			bl = bl.previous;
		}
		if (bl === null) {
			LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("no loop to break"));
		}
		if (upval !== 0) {
			LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_CLOSE, bl.nactvar, 0, 0);
		}
		const breaklist_ref = Conv.newInts(1);
		breaklist_ref[0] = bl.breaklist;
		LuaCode.luaK_concat(fs, breaklist_ref, LuaCode.luaK_jump(fs)); //ref
		bl.breaklist = breaklist_ref[0];
	}

	function whilestat(ls: LuaLex.LexState, line: number): void {
		// whilestat . WHILE cond DO block END 
		const fs = ls.fs;
		let whileinit: number;
		let condexit: number;
		const bl = new BlockCnt();
		LuaLex.luaX_next(ls); // skip WHILE 
		whileinit = LuaCode.luaK_getlabel(fs);
		condexit = cond(ls);
		enterblock(fs, bl, 1);
		checknext(ls, LuaLex.RESERVED.TK_DO);
		block(ls);
		LuaCode.luaK_patchlist(fs, LuaCode.luaK_jump(fs), whileinit);
		check_match(ls, LuaLex.RESERVED.TK_END, LuaLex.RESERVED.TK_WHILE, line);
		leaveblock(fs);
		LuaCode.luaK_patchtohere(fs, condexit); // false conditions finish the loop 
	}

	function repeatstat(ls: LuaLex.LexState, line: number): void {
		// repeatstat . REPEAT block UNTIL cond 
		let condexit: number;
		const fs = ls.fs;
		const repeat_init = LuaCode.luaK_getlabel(fs);
		const bl1 = new BlockCnt(), bl2 = new BlockCnt();
		enterblock(fs, bl1, 1); // loop block 
		enterblock(fs, bl2, 0); // scope block 
		LuaLex.luaX_next(ls); // skip REPEAT 
		chunk(ls);
		check_match(ls, LuaLex.RESERVED.TK_UNTIL, LuaLex.RESERVED.TK_REPEAT, line);
		condexit = cond(ls); // read condition (inside scope block) 
		if (bl2.upval === 0) {
			// no upvalues? 
			leaveblock(fs); // finish scope 
			LuaCode.luaK_patchlist(ls.fs, condexit, repeat_init); // close the loop 
		}
		else {
			// complete semantics when there are upvalues 
			breakstat(ls); // if condition then break 
			LuaCode.luaK_patchtohere(ls.fs, condexit); // else... 
			leaveblock(fs); // finish scope... 
			LuaCode.luaK_patchlist(ls.fs, LuaCode.luaK_jump(fs), repeat_init); // and repeat 
		}
		leaveblock(fs); // finish loop 
	}

	function exp1(ls: LuaLex.LexState): number {
		const e = new expdesc();
		let k: number;
		expr(ls, e);
		k = expkindToInt(e.k);
		LuaCode.luaK_exp2nextreg(ls.fs, e);
		return k;
	}

	function forbody(ls: LuaLex.LexState, base_: number, line: number, nvars: number, isnum: number): void {
		// forbody . DO block 
		const bl = new BlockCnt();
		const fs = ls.fs;
		let prep: number, endfor: number;
		adjustlocalvars(ls, 3); // control variables 
		checknext(ls, LuaLex.RESERVED.TK_DO);
		prep = (isnum !== 0) ? LuaCode.luaK_codeAsBx(fs, LuaOpCodes.OpCode.OP_FORPREP, base_, LuaCode.NO_JUMP) : LuaCode.luaK_jump(fs);
		enterblock(fs, bl, 0); // scope for declared variables 
		adjustlocalvars(ls, nvars);
		LuaCode.luaK_reserveregs(fs, nvars);
		block(ls);
		leaveblock(fs); // end of scope for declared variables 
		LuaCode.luaK_patchtohere(fs, prep);
		endfor = (isnum !== 0) ? LuaCode.luaK_codeAsBx(fs, LuaOpCodes.OpCode.OP_FORLOOP, base_, LuaCode.NO_JUMP) : LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_TFORLOOP, base_, 0, nvars);
		LuaCode.luaK_fixline(fs, line); // pretend that `OP_FOR' starts the loop 
		LuaCode.luaK_patchlist(fs, ((isnum !== 0) ? endfor : LuaCode.luaK_jump(fs)), prep + 1);
	}

	function fornum(ls: LuaLex.LexState, varname: LuaObject.TString, line: number): void {
		// fornum . NAME = exp1,exp1[,exp1] forbody 
		const fs = ls.fs;
		const base_ = fs.freereg;
		new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for index)"), 0);
		new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for limit)"), 1);
		new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for step)"), 2);
		new_localvar(ls, varname, 3);
		checknext(ls, 61); // '='
		exp1(ls); // initial value 
		checknext(ls, 44); // ','
		exp1(ls); // limit 
		if (testnext(ls, 44) !== 0) { // ','
			exp1(ls); // optional step 
		}
		else {
			// default step = 1 
			LuaCode.luaK_codeABx(fs, LuaOpCodes.OpCode.OP_LOADK, fs.freereg, LuaCode.luaK_numberK(fs, 1));
			LuaCode.luaK_reserveregs(fs, 1);
		}
		forbody(ls, base_, line, 1, 1);
	}

	function forlist(ls: LuaLex.LexState, indexname: LuaObject.TString): void {
		// forlist . NAME {,NAME} IN explist1 forbody 
		const fs = ls.fs;
		const e = new expdesc();
		let nvars = 0;
		let line: number;
		const base_ = fs.freereg;
		// create control variables 
		new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for generator)"), nvars++);
		new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for state)"), nvars++);
		new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for control)"), nvars++);
		// create declared variables 
		new_localvar(ls, indexname, nvars++);
		while (testnext(ls, 44) !== 0) { // ','
			new_localvar(ls, str_checkname(ls), nvars++);
		}
		checknext(ls, LuaLex.RESERVED.TK_IN);
		line = ls.linenumber;
		adjust_assign(ls, 3, explist1(ls, e), e);
		LuaCode.luaK_checkstack(fs, 3); // extra space to call generator 
		forbody(ls, base_, line, nvars - 3, 0);
	}

	function forstat(ls: LuaLex.LexState, line: number): void {
		// forstat . FOR (fornum | forlist) END 
		const fs = ls.fs;
		let varname: LuaObject.TString;
		const bl = new BlockCnt();
		enterblock(fs, bl, 1); // scope for loop and control variables 
		LuaLex.luaX_next(ls); // skip `for' 
		varname = str_checkname(ls); // first variable name 
		switch (ls.t.token) {
			case 61: { // '='
				fornum(ls, varname, line);
				break;
			}
			case 44: // ','
			case LuaLex.RESERVED.TK_IN: {
				forlist(ls, varname);
				break;
			}
			default: {
				LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("=") + " or " + LuaConf.LUA_QL("in") + " expected"));
				break;
			}
		}
		check_match(ls, LuaLex.RESERVED.TK_END, LuaLex.RESERVED.TK_FOR, line);
		leaveblock(fs); // loop scope (`break' jumps to this point) 
	}

	function test_then_block(ls: LuaLex.LexState): number {
		// test_then_block . [IF | ELSEIF] cond THEN block 
		let condexit: number;
		LuaLex.luaX_next(ls); // skip IF or ELSEIF 
		condexit = cond(ls);
		checknext(ls, LuaLex.RESERVED.TK_THEN);
		block(ls); // `then' part 
		return condexit;
	}

	function ifstat(ls: LuaLex.LexState, line: number): void {
		// ifstat . IF cond THEN block {ELSEIF cond THEN block} [ELSE block] END 
		const fs = ls.fs;
		let flist: number;
		const escapelist = Conv.newInts(1);
		escapelist[0] = LuaCode.NO_JUMP;
		flist = test_then_block(ls); // IF cond THEN block 
		while (ls.t.token === LuaLex.RESERVED.TK_ELSEIF) {
			LuaCode.luaK_concat(fs, escapelist, LuaCode.luaK_jump(fs)); //ref
			LuaCode.luaK_patchtohere(fs, flist);
			flist = test_then_block(ls); // ELSEIF cond THEN block 
		}
		if (ls.t.token === LuaLex.RESERVED.TK_ELSE) {
			LuaCode.luaK_concat(fs, escapelist, LuaCode.luaK_jump(fs)); //ref
			LuaCode.luaK_patchtohere(fs, flist);
			LuaLex.luaX_next(ls); // skip ELSE (after patch, for correct line info) 
			block(ls); // `else' part 
		}
		else {
			LuaCode.luaK_concat(fs, escapelist, flist); //ref
		}
		LuaCode.luaK_patchtohere(fs, escapelist[0]);
		check_match(ls, LuaLex.RESERVED.TK_END, LuaLex.RESERVED.TK_IF, line);
	}

	function localfunc(ls: LuaLex.LexState): void {
		const v = new expdesc(), b = new expdesc();
		const fs = ls.fs;
		new_localvar(ls, str_checkname(ls), 0);
		init_exp(v, expkind.VLOCAL, fs.freereg);
		LuaCode.luaK_reserveregs(fs, 1);
		adjustlocalvars(ls, 1);
		body(ls, b, 0, ls.linenumber);
		LuaCode.luaK_storevar(fs, v, b);
		// debug information will only see the variable after this point! 
		getlocvar(fs, fs.nactvar - 1).startpc = fs.pc;
	}

	function localstat(ls: LuaLex.LexState): void {
		// stat . LOCAL NAME {`,' NAME} [`=' explist1] 
		let nvars = 0;
		let nexps: number;
		const e = new expdesc();
		do {
			new_localvar(ls, str_checkname(ls), nvars++);
		} while (testnext(ls, 44) !== 0); // ','
		if (testnext(ls, 61) !== 0) { // '='
			nexps = explist1(ls, e);
		}
		else {
			e.k = expkind.VVOID;
			nexps = 0;
		}
		adjust_assign(ls, nvars, nexps, e);
		adjustlocalvars(ls, nvars);
	}

	function funcname(ls: LuaLex.LexState, v: expdesc): number {
		// funcname . NAME {field} [`:' NAME] 
		let needself = 0;
		singlevar(ls, v);
		while (ls.t.token === 46) { // '.'
			field(ls, v);
		}
		if (ls.t.token === 58) { // ':'
			needself = 1;
			field(ls, v);
		}
		return needself;
	}

	function funcstat(ls: LuaLex.LexState, line: number): void {
		// funcstat . FUNCTION funcname body 
		let needself: number;
		const v = new expdesc(), b = new expdesc();
		LuaLex.luaX_next(ls); // skip FUNCTION 
		needself = funcname(ls, v);
		body(ls, b, needself, line);
		LuaCode.luaK_storevar(ls.fs, v, b);
		LuaCode.luaK_fixline(ls.fs, line); // definition `happens' in the first line 
	}

	function exprstat(ls: LuaLex.LexState): void {
		// stat . func | assignment 
		const fs = ls.fs;
		const v = new LHS_assign();
		primaryexp(ls, v.v);
		if (v.v.k === expkind.VCALL) { // stat. func 
			LuaOpCodes.SETARG_C(LuaCode.getcode(fs, v.v), 1); // call statement uses no results 
		}
		else {
			// stat . assignment 
			v.prev = null;
			assignment(ls, v, 1);
		}
	}

	function retstat(ls: LuaLex.LexState): void {
		// stat . RETURN explist 
		const fs = ls.fs;
		const e = new expdesc();
		let first: number, nret: number; // registers with returned values 
		LuaLex.luaX_next(ls); // skip RETURN 
		if ((block_follow(ls.t.token) !== 0) || ls.t.token === 59) { // ';'
			first = nret = 0; // return no values 
		}
		else {
			nret = explist1(ls, e); // optional return values 
			if (hasmultret(e.k) !== 0) {
				LuaCode.luaK_setmultret(fs, e);
				if (e.k === expkind.VCALL && nret === 1) {
					// tail call? 
					LuaOpCodes.SET_OPCODE(LuaCode.getcode(fs, e), LuaOpCodes.OpCode.OP_TAILCALL);
					LuaLimits.lua_assert(LuaOpCodes.GETARG_A(LuaCode.getcode(fs, e)) === fs.nactvar);
				}
				first = fs.nactvar;
				nret = Lua.LUA_MULTRET; // return all values 
			}
			else {
				if (nret === 1) { // only one single value? 
					first = LuaCode.luaK_exp2anyreg(fs, e);
				}
				else {
					LuaCode.luaK_exp2nextreg(fs, e); // values must go to the `stack' 
					first = fs.nactvar; // return all `active' values 
					LuaLimits.lua_assert(nret === fs.freereg - first);
				}
			}
		}
		LuaCode.luaK_ret(fs, first, nret);
	}

	function statement(ls: LuaLex.LexState): number {
		const line = ls.linenumber; // may be needed for error messages 
		switch (ls.t.token) {
			case LuaLex.RESERVED.TK_IF: {
				// stat . ifstat 
				ifstat(ls, line);
				return 0;
			}
			case LuaLex.RESERVED.TK_WHILE: {
				// stat . whilestat 
				whilestat(ls, line);
				return 0;
			}
			case LuaLex.RESERVED.TK_DO: {
				// stat . DO block END 
				LuaLex.luaX_next(ls); // skip DO 
				block(ls);
				check_match(ls, LuaLex.RESERVED.TK_END, LuaLex.RESERVED.TK_DO, line);
				return 0;
			}
			case LuaLex.RESERVED.TK_FOR: {
				// stat . forstat 
				forstat(ls, line);
				return 0;
			}
			case LuaLex.RESERVED.TK_REPEAT: {
				// stat . repeatstat 
				repeatstat(ls, line);
				return 0;
			}
			case LuaLex.RESERVED.TK_FUNCTION: {
				funcstat(ls, line); // stat. funcstat 
				return 0;
			}
			case LuaLex.RESERVED.TK_LOCAL: {
				// stat . localstat 
				LuaLex.luaX_next(ls); // skip LOCAL 
				if (testnext(ls, LuaLex.RESERVED.TK_FUNCTION) !== 0) { // local function? 
					localfunc(ls);
				}
				else {
					localstat(ls);
				}
				return 0;
			}
			case LuaLex.RESERVED.TK_RETURN: {
				// stat . retstat 
				retstat(ls);
				return 1; // must be last statement 
			}
			case LuaLex.RESERVED.TK_BREAK: {
				// stat . breakstat 
				LuaLex.luaX_next(ls); // skip BREAK 
				breakstat(ls);
				return 1; // must be last statement 
			}
			default: {
				exprstat(ls);
				return 0; // to avoid warnings 
			}
		}
	}

	function chunk(ls: LuaLex.LexState): void {
		// chunk . { stat [`;'] } 
		let islast = 0;
		enterlevel(ls);
		while ((islast === 0) && (block_follow(ls.t.token) === 0)) {
			islast = statement(ls);
			testnext(ls, 59); // ';'
			LuaLimits.lua_assert(ls.fs.f.maxstacksize >= ls.fs.freereg && ls.fs.freereg >= ls.fs.nactvar);
			ls.fs.freereg = ls.fs.nactvar; // free registers 
		}
		leavelevel(ls);
	}

	// }====================================================================== 
}
