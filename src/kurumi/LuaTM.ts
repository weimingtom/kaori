namespace LuaTM {
	/*
	 * WARNING: if you change the order of this enumeration,
	 * grep "ORDER TM"
	 */
	export enum TMS {
		TM_INDEX = 0,
		TM_NEWINDEX = 1,
		TM_GC = 2,
		TM_MODE = 3,
		TM_EQ = 4,  /* last tag method with `fast' access */
		TM_ADD = 5,
		TM_SUB = 6,
		TM_MUL = 7,
		TM_DIV = 8,
		TM_MOD = 9,
		TM_POW = 10,
		TM_UNM = 11,
		TM_LEN = 12,
		TM_LT = 13,
		TM_LE = 14,
		TM_CONCAT = 15,
		TM_CALL = 16,
		TM_N = 17		/* number of elements in the enum */
	}

	export function convertTMStoInt(tms: TMS): number {
		switch (tms) {
			case TMS.TM_INDEX:
				return 0;
			case TMS.TM_NEWINDEX:
				return 1;
			case TMS.TM_GC:
				return 2;
			case TMS.TM_MODE:
				return 3;
			case TMS.TM_EQ:
				return 4;
			case TMS.TM_ADD:
				return 5;
			case TMS.TM_SUB:
				return 6;
			case TMS.TM_MUL:
				return 7;
			case TMS.TM_DIV:
				return 8;
			case TMS.TM_MOD:
				return 9;
			case TMS.TM_POW:
				return 10;
			case TMS.TM_UNM:
				return 11;
			case TMS.TM_LEN:
				return 12;
			case TMS.TM_LT:
				return 13;
			case TMS.TM_LE:
				return 14;
			case TMS.TM_CONCAT:
				return 15;
			case TMS.TM_CALL:
				return 16;
			case TMS.TM_N:
				return 17;
		}
		throw new Error("convertTMStoInt error");
	}

	export function gfasttm(g: LuaState.global_State, et: LuaObject.Table, e: TMS): LuaObject.TValue {
		return (et == null) ? null : ((et.flags & (1 << e)) != 0) ? null : luaT_gettm(et, e, g.tmname[e]);
	}

	export function fasttm(l: LuaState.lua_State, et: LuaObject.Table, e: TMS): LuaObject.TValue {
		return gfasttm(LuaState.G(l), et, e);
	}

	export const luaT_typenames: CLib.CharPtr[] = [
		CLib.CharPtr.toCharPtr("nil"),
		CLib.CharPtr.toCharPtr("boolean"),
		CLib.CharPtr.toCharPtr("userdata"),
		CLib.CharPtr.toCharPtr("number"),
		CLib.CharPtr.toCharPtr("string"),
		CLib.CharPtr.toCharPtr("table"),
		CLib.CharPtr.toCharPtr("function"),
		CLib.CharPtr.toCharPtr("userdata"),
		CLib.CharPtr.toCharPtr("thread"),
		CLib.CharPtr.toCharPtr("proto"),
		CLib.CharPtr.toCharPtr("upval")
	];

	export const luaT_eventname: CLib.CharPtr[] = [
		CLib.CharPtr.toCharPtr("__index"),
		CLib.CharPtr.toCharPtr("__newindex"),
		CLib.CharPtr.toCharPtr("__gc"),
		CLib.CharPtr.toCharPtr("__mode"),
		CLib.CharPtr.toCharPtr("__eq"),
		CLib.CharPtr.toCharPtr("__add"),
		CLib.CharPtr.toCharPtr("__sub"),
		CLib.CharPtr.toCharPtr("__mul"),
		CLib.CharPtr.toCharPtr("__div"),
		CLib.CharPtr.toCharPtr("__mod"),
		CLib.CharPtr.toCharPtr("__pow"),
		CLib.CharPtr.toCharPtr("__unm"),
		CLib.CharPtr.toCharPtr("__len"),
		CLib.CharPtr.toCharPtr("__lt"),
		CLib.CharPtr.toCharPtr("__le"),
		CLib.CharPtr.toCharPtr("__concat"),
		CLib.CharPtr.toCharPtr("__call")
	];

	export function luaT_init(L: LuaState.lua_State): void {
		let i: number;
		for (i = 0; i < TMS.TM_N; i++) {
			LuaState.G(L).tmname[i] = LuaString.luaS_new(L, luaT_eventname[i]);
			LuaString.luaS_fix(LuaState.G(L).tmname[i]); // never collect these names
		}
	}

//
//		 ** function to be used with macro "fasttm": optimized for absence of
//		 ** tag methods
//
	export function luaT_gettm(events: LuaObject.Table, event_: TMS, ename: LuaObject.TString): LuaObject.TValue {
		//const
		const tm: LuaObject.TValue = LuaTable.luaH_getstr(events, ename);
		LuaLimits.lua_assert(convertTMStoInt(event_) <= convertTMStoInt(TMS.TM_EQ));
		if (LuaObject.ttisnil(tm)) {
			// no tag method?
			events.flags = Conv.toByte(events.flags | (1 << event_)); // cache this fact
			return null;
		}
		else {
			return tm;
		}
	}

	export function luaT_gettmbyobj(L: LuaState.lua_State, o: LuaObject.TValue, event_: TMS): LuaObject.TValue {
		let mt: LuaObject.Table;
		switch (LuaObject.ttype(o)) {
			case Lua.LUA_TTABLE: {
					mt = LuaObject.hvalue(o).metatable;
					break;
				}
			case Lua.LUA_TUSERDATA: {
					mt = LuaObject.uvalue(o).metatable;
					break;
				}
			default: {
					mt = LuaState.G(L).mt[LuaObject.ttype(o)];
					break;
				}
		}
		return ((mt != null) ? LuaTable.luaH_getstr(mt, LuaState.G(L).tmname[event_]) : LuaObject.luaO_nilobject);
	}
}
