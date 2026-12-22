// Java LuaOpCodes.java
namespace LuaOpCodes {
	export enum OpMode {
		iABC,
		iABx,
		iAsBx
	}

	// size and position of opcode arguments.
	export const SIZE_C = 9;
	export const SIZE_B = 9;
	export const SIZE_Bx = (SIZE_C + SIZE_B);
	export const SIZE_A = 8;

	export const SIZE_OP = 6;

	export const POS_OP = 0;
	export const POS_A = (POS_OP + SIZE_OP);
	export const POS_C = (POS_A + SIZE_A);
	export const POS_B = (POS_C + SIZE_C);
	export const POS_Bx = POS_C;

	// limits for opcode arguments.
	export const MAXARG_Bx = ((1 << SIZE_Bx) - 1);
	export const MAXARG_sBx = (MAXARG_Bx >> 1); // `sBx' is signed

	export const MAXARG_A = Conv.toLong(((1 << Conv.toInt(SIZE_A)) - 1) & 0xffffffff);
	export const MAXARG_B = Conv.toLong(((1 << Conv.toInt(SIZE_B)) - 1) & 0xffffffff);
	export const MAXARG_C = Conv.toLong(((1 << Conv.toInt(SIZE_C)) - 1) & 0xffffffff);

	// creates a mask with `n' 1 bits at position `p'
	export function MASK1(n: number, p: number): number {
		return Conv.u32(((~((~0) << n)) << p) & 0xffffffff);
	}

	// creates a mask with `n' 0 bits at position `p'
	export function MASK0(n: number, p: number): number {
		return Conv.u32((~MASK1(n, p)) & 0xffffffff);
	}

	// the following macros help to manipulate instructions
	export function GET_OPCODE(i: number): OpCode;
	export function GET_OPCODE(i: LuaCode.InstructionPtr): OpCode;
	export function GET_OPCODE(i: any): OpCode {
		if (typeof i === "number") {
			return longToOpCode((i >> POS_OP) & MASK1(SIZE_OP, 0));
		}
		return GET_OPCODE(i.get(0));
	}

	export function SET_OPCODE(i: number[], o: number): void;
	export function SET_OPCODE(i: LuaCode.InstructionPtr, opcode: OpCode): void;
	export function SET_OPCODE(i: any, o: any): void {
		if (Array.isArray(i)) {
			i[0] = Conv.u32((i[0] & MASK0(SIZE_OP, POS_OP)) | ((o << POS_OP) & MASK1(SIZE_OP, POS_OP)));
		}
		else {
			const c_ref = [i.codes[i.pc]];
			SET_OPCODE(c_ref, o);
			i.codes[i.pc] = c_ref[0];
		}
	}

	export function GETARG_A(i: number): number;
	export function GETARG_A(i: LuaCode.InstructionPtr): number;
	export function GETARG_A(i: any): number {
		if (typeof i === "number") {
			return Conv.toInt((i >> POS_A) & MASK1(SIZE_A, 0));
		}
		return GETARG_A(i.get(0));
	}

	export function SETARG_A(i: LuaCode.InstructionPtr, u: number): void {
		i.set(0, Conv.toLong((i.get(0) & MASK0(SIZE_A, POS_A)) | ((u << POS_A) & MASK1(SIZE_A, POS_A))));
	}

	export function GETARG_B(i: number): number;
	export function GETARG_B(i: LuaCode.InstructionPtr): number;
	export function GETARG_B(i: any): number {
		if (typeof i === "number") {
			return Conv.toInt((i >> POS_B) & MASK1(SIZE_B, 0));
		}
		return GETARG_B(i.get(0));
	}

	export function SETARG_B(i: LuaCode.InstructionPtr, b: number): void {
		i.set(0, Conv.toLong((i.get(0) & MASK0(SIZE_B, POS_B)) | ((b << POS_B) & MASK1(SIZE_B, POS_B))));
	}

	export function GETARG_C(i: number): number;
	export function GETARG_C(i: LuaCode.InstructionPtr): number;
	export function GETARG_C(i: any): number {
		if (typeof i === "number") {
			return Conv.toInt((i >> POS_C) & MASK1(SIZE_C, 0));
		}
		return GETARG_C(i.get(0));
	}

	export function SETARG_C(i: LuaCode.InstructionPtr, b: number): void {
		i.set(0, Conv.toLong((i.get(0) & MASK0(SIZE_C, POS_C)) | ((b << POS_C) & MASK1(SIZE_C, POS_C))));
	}

	export function GETARG_Bx(i: number): number;
	export function GETARG_Bx(i: LuaCode.InstructionPtr): number;
	export function GETARG_Bx(i: any): number {
		if (typeof i === "number") {
			return Conv.toInt((i >> POS_Bx) & MASK1(SIZE_Bx, 0));
		}
		return GETARG_Bx(i.get(0));
	}

	export function SETARG_Bx(i: LuaCode.InstructionPtr, b: number): void {
		i.set(0, Conv.toLong((i.get(0) & MASK0(SIZE_Bx, POS_Bx)) | ((b << POS_Bx) & MASK1(SIZE_Bx, POS_Bx))));
	}

	export function GETARG_sBx(i: number): number;
	export function GETARG_sBx(i: LuaCode.InstructionPtr): number;
	export function GETARG_sBx(i: any): number {
		if (typeof i === "number") {
			return (GETARG_Bx(i) - MAXARG_sBx);
		}
		return GETARG_sBx(i.get(0));
	}

	export function SETARG_sBx(i: LuaCode.InstructionPtr, b: number): void {
		SETARG_Bx(i, b + MAXARG_sBx);
	}

	export function CREATE_ABC(o: OpCode, a: number, b: number, c: number): number {
		return Conv.toInt((o << POS_OP) | (a << POS_A) | (b << POS_B) | (c << POS_C));
	}

	export function CREATE_ABx(o: OpCode, a: number, bc: number): number {
		return Conv.toInt((o << POS_OP) | (a << POS_A) | (bc << POS_Bx));
	}

	// Macros to operate RK indices

	// this bit 1 means constant (0 means register)
	export const BITRK = (1 << (SIZE_B - 1));

	// test whether value is a constant
	export function ISK(x: number): number {
		return x & BITRK;
	}

	// gets the index of the constant
	export function INDEXK(r: number): number {
		return r & (~BITRK);
	}

	export const MAXINDEXRK = BITRK - 1;

	// code a constant index as a RK value
	export function RKASK(x: number): number {
		return x | BITRK;
	}

	// invalid register that fits in 8 bits
	export const NO_REG = Conv.toInt(MAXARG_A);

	/*===========================================================================
	   We assume that instructions are unsigned numbers.
	   All instructions have an opcode in the first 6 bits.
	   Instructions can have the following fields:
	       `A' : 8 bits
	       `B' : 9 bits
	       `C' : 9 bits
	       `Bx' : 18 bits (`B' and `C' together)
	       `sBx' : signed Bx
	   ===========================================================================*/

	export enum OpCode {
		OP_MOVE = 0,
		OP_LOADK = 1,
		OP_LOADBOOL = 2,
		OP_LOADNIL = 3,
		OP_GETUPVAL = 4,
		OP_GETGLOBAL = 5,
		OP_GETTABLE = 6,
		OP_SETGLOBAL = 7,
		OP_SETUPVAL = 8,
		OP_SETTABLE = 9,
		OP_NEWTABLE = 10,
		OP_SELF = 11,
		OP_ADD = 12,
		OP_SUB = 13,
		OP_MUL = 14,
		OP_DIV = 15,
		OP_MOD = 16,
		OP_POW = 17,
		OP_UNM = 18,
		OP_NOT = 19,
		OP_LEN = 20,
		OP_CONCAT = 21,
		OP_JMP = 22,
		OP_EQ = 23,
		OP_LT = 24,
		OP_LE = 25,
		OP_TEST = 26,
		OP_TESTSET = 27,
		OP_CALL = 28,
		OP_TAILCALL = 29,
		OP_RETURN = 30,
		OP_FORLOOP = 31,
		OP_FORPREP = 32,
		OP_TFORLOOP = 33,
		OP_SETLIST = 34,
		OP_CLOSE = 35,
		OP_CLOSURE = 36,
		OP_VARARG = 37
	}

	export function opCodeToLong(code: OpCode): number {
		switch (code) {
			case OpCode.OP_MOVE: return 0;
			case OpCode.OP_LOADK: return 1;
			case OpCode.OP_LOADBOOL: return 2;
			case OpCode.OP_LOADNIL: return 3;
			case OpCode.OP_GETUPVAL: return 4;
			case OpCode.OP_GETGLOBAL: return 5;
			case OpCode.OP_GETTABLE: return 6;
			case OpCode.OP_SETGLOBAL: return 7;
			case OpCode.OP_SETUPVAL: return 8;
			case OpCode.OP_SETTABLE: return 9;
			case OpCode.OP_NEWTABLE: return 10;
			case OpCode.OP_SELF: return 11;
			case OpCode.OP_ADD: return 12;
			case OpCode.OP_SUB: return 13;
			case OpCode.OP_MUL: return 14;
			case OpCode.OP_DIV: return 15;
			case OpCode.OP_MOD: return 16;
			case OpCode.OP_POW: return 17;
			case OpCode.OP_UNM: return 18;
			case OpCode.OP_NOT: return 19;
			case OpCode.OP_LEN: return 20;
			case OpCode.OP_CONCAT: return 21;
			case OpCode.OP_JMP: return 22;
			case OpCode.OP_EQ: return 23;
			case OpCode.OP_LT: return 24;
			case OpCode.OP_LE: return 25;
			case OpCode.OP_TEST: return 26;
			case OpCode.OP_TESTSET: return 27;
			case OpCode.OP_CALL: return 28;
			case OpCode.OP_TAILCALL: return 29;
			case OpCode.OP_RETURN: return 30;
			case OpCode.OP_FORLOOP: return 31;
			case OpCode.OP_FORPREP: return 32;
			case OpCode.OP_TFORLOOP: return 33;
			case OpCode.OP_SETLIST: return 34;
			case OpCode.OP_CLOSE: return 35;
			case OpCode.OP_CLOSURE: return 36;
			case OpCode.OP_VARARG: return 37;
		}
		throw new Error("OpCode error");
	}

	export function longToOpCode(code: number): OpCode {
		switch (Conv.toInt(code)) {
			case 0: return OpCode.OP_MOVE;
			case 1: return OpCode.OP_LOADK;
			case 2: return OpCode.OP_LOADBOOL;
			case 3: return OpCode.OP_LOADNIL;
			case 4: return OpCode.OP_GETUPVAL;
			case 5: return OpCode.OP_GETGLOBAL;
			case 6: return OpCode.OP_GETTABLE;
			case 7: return OpCode.OP_SETGLOBAL;
			case 8: return OpCode.OP_SETUPVAL;
			case 9: return OpCode.OP_SETTABLE;
			case 10: return OpCode.OP_NEWTABLE;
			case 11: return OpCode.OP_SELF;
			case 12: return OpCode.OP_ADD;
			case 13: return OpCode.OP_SUB;
			case 14: return OpCode.OP_MUL;
			case 15: return OpCode.OP_DIV;
			case 16: return OpCode.OP_MOD;
			case 17: return OpCode.OP_POW;
			case 18: return OpCode.OP_UNM;
			case 19: return OpCode.OP_NOT;
			case 20: return OpCode.OP_LEN;
			case 21: return OpCode.OP_CONCAT;
			case 22: return OpCode.OP_JMP;
			case 23: return OpCode.OP_EQ;
			case 24: return OpCode.OP_LT;
			case 25: return OpCode.OP_LE;
			case 26: return OpCode.OP_TEST;
			case 27: return OpCode.OP_TESTSET;
			case 28: return OpCode.OP_CALL;
			case 29: return OpCode.OP_TAILCALL;
			case 30: return OpCode.OP_RETURN;
			case 31: return OpCode.OP_FORLOOP;
			case 32: return OpCode.OP_FORPREP;
			case 33: return OpCode.OP_TFORLOOP;
			case 34: return OpCode.OP_SETLIST;
			case 35: return OpCode.OP_CLOSE;
			case 36: return OpCode.OP_CLOSURE;
			case 37: return OpCode.OP_VARARG;
		}
		throw new Error("OpCode error");
	}

	export enum OpArgMask {
		OpArgN,
		OpArgU,
		OpArgR,
		OpArgK
	}

	// grep "ORDER OP" if you change these enums
	export function getOpMode(m: OpCode): OpMode {
		switch (luaP_opmodes[m] & 3) {
			default:
			case 0:
				return OpMode.iABC;
			case 1:
				return OpMode.iABx;
			case 2:
				return OpMode.iAsBx;
		}
	}

	export function getBMode(m: OpCode): OpArgMask {
		switch ((luaP_opmodes[m] >> 4) & 3) {
			default:
			case 0:
				return OpArgMask.OpArgN;
			case 1:
				return OpArgMask.OpArgU;
			case 2:
				return OpArgMask.OpArgR;
			case 3:
				return OpArgMask.OpArgK;
		}
	}

	export function getCMode(m: OpCode): OpArgMask {
		switch ((luaP_opmodes[m] >> 2) & 3) {
			default:
			case 0:
				return OpArgMask.OpArgN;
			case 1:
				return OpArgMask.OpArgU;
			case 2:
				return OpArgMask.OpArgR;
			case 3:
				return OpArgMask.OpArgK;
		}
	}

	export function testAMode(m: OpCode): number {
		return luaP_opmodes[m] & (1 << 6);
	}

	export function testTMode(m: OpCode): number {
		return luaP_opmodes[m] & (1 << 7);
	}

	// number of list items to accumulate before a SETLIST instruction
	export const LFIELDS_PER_FLUSH = 50;

	// ORDER OP
	export const luaP_opnames: CLib.CharPtr[] = [
		CLib.CharPtr.toCharPtr("MOVE"),
		CLib.CharPtr.toCharPtr("LOADK"),
		CLib.CharPtr.toCharPtr("LOADBOOL"),
		CLib.CharPtr.toCharPtr("LOADNIL"),
		CLib.CharPtr.toCharPtr("GETUPVAL"),
		CLib.CharPtr.toCharPtr("GETGLOBAL"),
		CLib.CharPtr.toCharPtr("GETTABLE"),
		CLib.CharPtr.toCharPtr("SETGLOBAL"),
		CLib.CharPtr.toCharPtr("SETUPVAL"),
		CLib.CharPtr.toCharPtr("SETTABLE"),
		CLib.CharPtr.toCharPtr("NEWTABLE"),
		CLib.CharPtr.toCharPtr("SELF"),
		CLib.CharPtr.toCharPtr("ADD"),
		CLib.CharPtr.toCharPtr("SUB"),
		CLib.CharPtr.toCharPtr("MUL"),
		CLib.CharPtr.toCharPtr("DIV"),
		CLib.CharPtr.toCharPtr("MOD"),
		CLib.CharPtr.toCharPtr("POW"),
		CLib.CharPtr.toCharPtr("UNM"),
		CLib.CharPtr.toCharPtr("NOT"),
		CLib.CharPtr.toCharPtr("LEN"),
		CLib.CharPtr.toCharPtr("CONCAT"),
		CLib.CharPtr.toCharPtr("JMP"),
		CLib.CharPtr.toCharPtr("EQ"),
		CLib.CharPtr.toCharPtr("LT"),
		CLib.CharPtr.toCharPtr("LE"),
		CLib.CharPtr.toCharPtr("TEST"),
		CLib.CharPtr.toCharPtr("TESTSET"),
		CLib.CharPtr.toCharPtr("CALL"),
		CLib.CharPtr.toCharPtr("TAILCALL"),
		CLib.CharPtr.toCharPtr("RETURN"),
		CLib.CharPtr.toCharPtr("FORLOOP"),
		CLib.CharPtr.toCharPtr("FORPREP"),
		CLib.CharPtr.toCharPtr("TFORLOOP"),
		CLib.CharPtr.toCharPtr("SETLIST"),
		CLib.CharPtr.toCharPtr("CLOSE"),
		CLib.CharPtr.toCharPtr("CLOSURE"),
		CLib.CharPtr.toCharPtr("VARARG")
	];

	function opmode(t: number, a: number, b: OpArgMask, c: OpArgMask, m: OpMode): number {
		let bValue = 0;
		let cValue = 0;
		let mValue = 0;
		switch (b) {
			case OpArgMask.OpArgN:
				bValue = 0;
				break;
			case OpArgMask.OpArgU:
				bValue = 1;
				break;
			case OpArgMask.OpArgR:
				bValue = 2;
				break;
			case OpArgMask.OpArgK:
				bValue = 3;
				break;
		}
		switch (c) {
			case OpArgMask.OpArgN:
				cValue = 0;
				break;
			case OpArgMask.OpArgU:
				cValue = 1;
				break;
			case OpArgMask.OpArgR:
				cValue = 2;
				break;
			case OpArgMask.OpArgK:
				cValue = 3;
				break;
		}
		switch (m) {
			case OpMode.iABC:
				mValue = 0;
				break;
			case OpMode.iABx:
				mValue = 1;
				break;
			case OpMode.iAsBx:
				mValue = 2;
				break;
		}
		return Conv.toByte(((t) << 7) | ((a) << 6) | ((bValue) << 4) | ((cValue) << 2) | (mValue));
	}

	// T  A    B       C     mode		   opcode
		const luaP_opmodes: number[] = [ opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABx), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABx), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABx), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iAsBx), opmode(1, 0, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(1, 0, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(1, 0, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(1, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(1, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iAsBx), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iAsBx), opmode(1, 0, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABx), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC) ] ;

	export const NUM_OPCODES = OpCode.OP_VARARG;
}

