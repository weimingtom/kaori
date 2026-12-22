// Java LuaPrint.java
namespace LuaPrint {
	export function luaU_print(f: LuaObject.Proto, full: number): void {
		PrintFunction(f, full);
	}

	export function PrintString(ts: LuaObject.TString): void {
		let s = LuaObject.getstr(ts);
		const n = ts.getTsv().len;
		CLib.putchar(34); // '"'
		for (let i = 0; i < n; i++) {
			const c = s.get(i);
			switch (c) {
				case 34: { // '"'
					CLib.printf(CLib.CharPtr.toCharPtr("\\\""));
					break;
				}
				case 92: { // '\\'
					CLib.printf(CLib.CharPtr.toCharPtr("\\\\"));
					break;
				}
				case 7: { // '\a'
					CLib.printf(CLib.CharPtr.toCharPtr("\\a"));
					break;
				}
				case 8: { // '\b'
					CLib.printf(CLib.CharPtr.toCharPtr("\\b"));
					break;
				}
				case 12: { // '\f'
					CLib.printf(CLib.CharPtr.toCharPtr("\\f"));
					break;
				}
				case 10: { // '\n'
					CLib.printf(CLib.CharPtr.toCharPtr("\\n"));
					break;
				}
				case 13: { // '\r'
					CLib.printf(CLib.CharPtr.toCharPtr("\\r"));
					break;
				}
				case 9: { // '\t'
					CLib.printf(CLib.CharPtr.toCharPtr("\\t"));
					break;
				}
				case 11: { // '\v'
					CLib.printf(CLib.CharPtr.toCharPtr("\\v"));
					break;
				}
				default: {
					if (CLib.isprint(Conv.toByte(c))) {
						CLib.putchar(c);
					}
					else {
						CLib.printf(CLib.CharPtr.toCharPtr("\\%03u"), Conv.toByte(c));
					}
					break;
				}
			}
		}
		CLib.putchar(34); // '"'
	}

	function PrintConstant(f: LuaObject.Proto, i: number): void {
		const o = f.k[i];
		switch (LuaObject.ttype(o)) {
			case Lua.LUA_TNIL: {
				CLib.printf(CLib.CharPtr.toCharPtr("nil"));
				break;
			}
			case Lua.LUA_TBOOLEAN: {
				CLib.printf(LuaObject.bvalue(o) !== 0 ? CLib.CharPtr.toCharPtr("true") : CLib.CharPtr.toCharPtr("false"));
				break;
			}
			case Lua.LUA_TNUMBER: {
				CLib.printf(CLib.CharPtr.toCharPtr(LuaConf.LUA_NUMBER_FMT), LuaObject.nvalue(o));
				break;
			}
			case Lua.LUA_TSTRING: {
				PrintString(LuaObject.rawtsvalue(o));
				break;
			}
			default: {
				// cannot happen
				CLib.printf(CLib.CharPtr.toCharPtr("? type=%d"), LuaObject.ttype(o));
				break;
			}
		}
	}

	function PrintCode(f: LuaObject.Proto): void {
		const code = f.code;
		const n = f.sizecode;
		for (let pc = 0; pc < n; pc++) {
			const i = f.code[pc];
			const o = LuaOpCodes.GET_OPCODE(i);
			const a = LuaOpCodes.GETARG_A(i);
			const b = LuaOpCodes.GETARG_B(i);
			const c = LuaOpCodes.GETARG_C(i);
			const bx = LuaOpCodes.GETARG_Bx(i);
			const sbx = LuaOpCodes.GETARG_sBx(i);
			const line = LuaDebug.getline(f, pc);
			CLib.printf(CLib.CharPtr.toCharPtr("\t%d\t"), pc + 1);
			if (line > 0) {
				CLib.printf(CLib.CharPtr.toCharPtr("[%d]\t"), line);
			}
			else {
				CLib.printf(CLib.CharPtr.toCharPtr("[-]\t"));
			}
			CLib.printf(CLib.CharPtr.toCharPtr("%-9s\t"), LuaOpCodes.luaP_opnames[o]);
			switch (LuaOpCodes.getOpMode(o)) {
				case LuaOpCodes.OpMode.iABC: {
					CLib.printf(CLib.CharPtr.toCharPtr("%d"), a);
					if (LuaOpCodes.getBMode(o) !== LuaOpCodes.OpArgMask.OpArgN) {
						CLib.printf(CLib.CharPtr.toCharPtr(" %d"), (LuaOpCodes.ISK(b) !== 0) ? (-1 - LuaOpCodes.INDEXK(b)) : b);
					}
					if (LuaOpCodes.getCMode(o) !== LuaOpCodes.OpArgMask.OpArgN) {
						CLib.printf(CLib.CharPtr.toCharPtr(" %d"), (LuaOpCodes.ISK(c) !== 0) ? (-1 - LuaOpCodes.INDEXK(c)) : c);
					}
					break;
				}
				case LuaOpCodes.OpMode.iABx: {
					if (LuaOpCodes.getBMode(o) === LuaOpCodes.OpArgMask.OpArgK) {
						CLib.printf(CLib.CharPtr.toCharPtr("%d %d"), a, -1 - bx);
					}
					else {
						CLib.printf(CLib.CharPtr.toCharPtr("%d %d"), a, bx);
					}
					break;
				}
				case LuaOpCodes.OpMode.iAsBx:
					if (o === LuaOpCodes.OpCode.OP_JMP) {
						CLib.printf(CLib.CharPtr.toCharPtr("%d"), sbx);
					}
					else {
						CLib.printf(CLib.CharPtr.toCharPtr("%d %d"), a, sbx);
					}
					break;
			}
			switch (o) {
				case LuaOpCodes.OpCode.OP_LOADK: {
					CLib.printf(CLib.CharPtr.toCharPtr("\t; "));
					PrintConstant(f, bx);
					break;
				}
				case LuaOpCodes.OpCode.OP_GETUPVAL:
				case LuaOpCodes.OpCode.OP_SETUPVAL: {
					CLib.printf(CLib.CharPtr.toCharPtr("\t; %s"), (f.sizeupvalues > 0) ? LuaObject.getstr(f.upvalues[b]) : CLib.CharPtr.toCharPtr("-"));
					break;
				}
				case LuaOpCodes.OpCode.OP_GETGLOBAL:
				case LuaOpCodes.OpCode.OP_SETGLOBAL: {
					CLib.printf(CLib.CharPtr.toCharPtr("\t; %s"), LuaObject.svalue(f.k[bx]));
					break;
				}
				case LuaOpCodes.OpCode.OP_GETTABLE:
				case LuaOpCodes.OpCode.OP_SELF: {
					if (LuaOpCodes.ISK(c) !== 0) {
						CLib.printf(CLib.CharPtr.toCharPtr("\t; "));
						PrintConstant(f, LuaOpCodes.INDEXK(c));
					}
					break;
				}
				case LuaOpCodes.OpCode.OP_SETTABLE:
				case LuaOpCodes.OpCode.OP_ADD:
				case LuaOpCodes.OpCode.OP_SUB:
				case LuaOpCodes.OpCode.OP_MUL:
				case LuaOpCodes.OpCode.OP_DIV:
				case LuaOpCodes.OpCode.OP_POW:
				case LuaOpCodes.OpCode.OP_EQ:
				case LuaOpCodes.OpCode.OP_LT:
				case LuaOpCodes.OpCode.OP_LE: {
					if (LuaOpCodes.ISK(b) !== 0 || LuaOpCodes.ISK(c) !== 0) {
						CLib.printf(CLib.CharPtr.toCharPtr("\t; "));
						if (LuaOpCodes.ISK(b) !== 0) {
							PrintConstant(f, LuaOpCodes.INDEXK(b));
						}
						else {
							CLib.printf(CLib.CharPtr.toCharPtr("-"));
						}
						CLib.printf(CLib.CharPtr.toCharPtr(" "));
						if (LuaOpCodes.ISK(c) !== 0) {
							PrintConstant(f, LuaOpCodes.INDEXK(c));
						}
						else {
							CLib.printf(CLib.CharPtr.toCharPtr("-"));
						}
					}
					break;
				}
				case LuaOpCodes.OpCode.OP_JMP:
				case LuaOpCodes.OpCode.OP_FORLOOP:
				case LuaOpCodes.OpCode.OP_FORPREP: {
					CLib.printf(CLib.CharPtr.toCharPtr("\t; to %d"), sbx + pc + 2);
					break;
				}
				case LuaOpCodes.OpCode.OP_CLOSURE: {
					CLib.printf(CLib.CharPtr.toCharPtr("\t; %p"), CLib.VOID(f.p[bx]));
					break;
				}
				case LuaOpCodes.OpCode.OP_SETLIST: {
					if (c === 0) {
						CLib.printf(CLib.CharPtr.toCharPtr("\t; %d"), Conv.toInt(code[++pc]));
					}
					else {
						CLib.printf(CLib.CharPtr.toCharPtr("\t; %d"), c);
					}
					break;
				}
				default: {
					break;
				}
			}
			CLib.printf(CLib.CharPtr.toCharPtr("\n"));
		}
	}

	export function SS(x: number): string {
		return (x === 1) ? "" : "s";
	}

	function PrintHeader(f: LuaObject.Proto): void {
		let s = LuaObject.getstr(f.source);
		if (s.get(0) === 64 /* '@' */ || s.get(0) === 61 /* '=' */) {
			s = s.next();
		}
		else if (s.get(0) === Lua.LUA_SIGNATURE.charCodeAt(0)) {
			s = CLib.CharPtr.toCharPtr("(bstring)");
		}
		else {
			s = CLib.CharPtr.toCharPtr("(string)");
		}
		CLib.printf(CLib.CharPtr.toCharPtr("\n%s <%s:%d,%d> (%d Instruction%s, %d bytes at %p)\n"), (f.linedefined === 0) ? "main" : "function", s, f.linedefined, f.lastlinedefined, f.sizecode, SS(f.sizecode), f.sizecode * CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LONG)), CLib.VOID(f));
		CLib.printf(CLib.CharPtr.toCharPtr("%d%s param%s, %d slot%s, %d upvalue%s, "), f.numparams, (f.is_vararg !== 0) ? "+" : "", SS(f.numparams), f.maxstacksize, SS(f.maxstacksize), f.nups, SS(f.nups));
		CLib.printf(CLib.CharPtr.toCharPtr("%d local%s, %d constant%s, %d function%s\n"), f.sizelocvars, SS(f.sizelocvars), f.sizek, SS(f.sizek), f.sizep, SS(f.sizep));
	}

	function PrintConstants(f: LuaObject.Proto): void {
		const n = f.sizek;
		CLib.printf(CLib.CharPtr.toCharPtr("constants (%d) for %p:\n"), n, CLib.VOID(f));
		for (let i = 0; i < n; i++) {
			CLib.printf(CLib.CharPtr.toCharPtr("\t%d\t"), i + 1);
			PrintConstant(f, i);
			CLib.printf(CLib.CharPtr.toCharPtr("\n"));
		}
	}

	function PrintLocals(f: LuaObject.Proto): void {
		const n = f.sizelocvars;
		CLib.printf(CLib.CharPtr.toCharPtr("locals (%d) for %p:\n"), n, CLib.VOID(f));
		for (let i = 0; i < n; i++) {
			CLib.printf(CLib.CharPtr.toCharPtr("\t%d\t%s\t%d\t%d\n"), i, LuaObject.getstr(f.locvars[i].varname), f.locvars[i].startpc + 1, f.locvars[i].endpc + 1);
		}
	}

	function PrintUpvalues(f: LuaObject.Proto): void {
		const n = f.sizeupvalues;
		CLib.printf(CLib.CharPtr.toCharPtr("upvalues (%d) for %p:\n"), n, CLib.VOID(f));
		if (f.upvalues == null) {
			return;
		}
		for (let i = 0; i < n; i++) {
			CLib.printf(CLib.CharPtr.toCharPtr("\t%d\t%s\n"), i, LuaObject.getstr(f.upvalues[i]));
		}
	}

	export function PrintFunction(f: LuaObject.Proto, full: number): void {
		const n = f.sizep;
		PrintHeader(f);
		PrintCode(f);
		if (full !== 0) {
			PrintConstants(f);
			PrintLocals(f);
			PrintUpvalues(f);
		}
		for (let i = 0; i < n; i++) {
			PrintFunction(f.p[i], full);
		}
	}
}
