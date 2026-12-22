// Java LuaOSLib.java
namespace LuaOSLib {
	function os_pushresult(L: LuaState.lua_State, i: number, filename: CLib.CharPtr): number {
		const en = CLib.errno(); // calls to Lua API may change this value
		if (i !== 0) {
			LuaAPI.lua_pushboolean(L, 1);
			return 1;
		}
		else {
			LuaAPI.lua_pushnil(L);
			LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s: %s"), filename, CLib.strerror(en));
			LuaAPI.lua_pushinteger(L, en);
			return 3;
		}
	}

	function os_execute(L: LuaState.lua_State): number {
		const strCmdLine = CLib.CharPtr.toCharPtr("" + LuaAuxLib.luaL_optstring(L, 1, null));
		LuaAPI.lua_pushinteger(L, ClassType.processExec(strCmdLine.toString()));
		return 1;
	}

	function os_remove(L: LuaState.lua_State): number {
		const filename = LuaAuxLib.luaL_checkstring(L, 1);
		let result = 1;
		try {
			StreamProxy.Delete(filename.toString());
		}
		catch (e) {
			result = 0;
		}
		return os_pushresult(L, result, filename);
	}

	function os_rename(L: LuaState.lua_State): number {
		const fromname = LuaAuxLib.luaL_checkstring(L, 1);
		const toname = LuaAuxLib.luaL_checkstring(L, 2);
		let result: number;
		try {
			StreamProxy.Move(fromname.toString(), toname.toString());
			result = 1; // os_pushresult treats non-zero as success
		}
		catch (e) {
			result = 0; // todo: this should be a proper error code
		}
		return os_pushresult(L, result, fromname);
	}

	function os_tmpname(L: LuaState.lua_State): number {
		LuaAPI.lua_pushstring(L, CLib.CharPtr.toCharPtr(StreamProxy.GetTempFileName()));
		return 1;
	}

	function os_getenv(L: LuaState.lua_State): number {
		LuaAPI.lua_pushstring(L, CLib.getenv(LuaAuxLib.luaL_checkstring(L, 1))); // if null push nil
		return 1;
	}

	function os_clock(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, DateTimeProxy.getClock());
		return 1;
	}

	// Time/Date operations
	function setfield(L: LuaState.lua_State, key: CLib.CharPtr, value: number): void {
		LuaAPI.lua_pushinteger(L, value);
		LuaAPI.lua_setfield(L, -2, key);
	}

	function setboolfield(L: LuaState.lua_State, key: CLib.CharPtr, value: number): void {
		if (value < 0) { // undefined?
			return; // does not set field
		}
		LuaAPI.lua_pushboolean(L, value);
		LuaAPI.lua_setfield(L, -2, key);
	}

	function getboolfield(L: LuaState.lua_State, key: CLib.CharPtr): number {
		LuaAPI.lua_getfield(L, -1, key);
		const res = Lua.lua_isnil(L, -1) ? -1 : LuaAPI.lua_toboolean(L, -1);
		Lua.lua_pop(L, 1);
		return res;
	}

	function getfield(L: LuaState.lua_State, key: CLib.CharPtr, d: number): number {
		let res: number;
		LuaAPI.lua_getfield(L, -1, key);
		if (LuaAPI.lua_isnumber(L, -1) !== 0) {
			res = Conv.toInt(LuaAPI.lua_tointeger(L, -1));
		}
		else {
			if (d < 0) {
				return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("field " + LuaConf.getLUA_QS().toString() + " missing in date table"), key);
			}
			res = d;
		}
		Lua.lua_pop(L, 1);
		return res;
	}

	const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
	const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

	function padNum(n: number, width: number, fill: string = "0"): string {
		let s = String(Math.abs(n));
		while (s.length < width) s = fill + s;
		return s;
	}

	/** A small C-locale strftime implementation (UTC, matching DateTimeProxy). */
	function strftime(format: string, d: Date): string {
		let out = "";
		for (let i = 0; i < format.length; i++) {
			const c = format.charAt(i);
			if (c !== "%") {
				out += c;
				continue;
			}
			i++;
			if (i >= format.length) {
				out += "%";
				break;
			}
			const spec = format.charAt(i);
			const year = d.getUTCFullYear();
			const month = d.getUTCMonth();
			const day = d.getUTCDate();
			const hour = d.getUTCHours();
			const min = d.getUTCMinutes();
			const sec = d.getUTCSeconds();
			const wday = d.getUTCDay(); // 0 = Sunday
			const yday = Math.floor((Date.UTC(year, month, day) - Date.UTC(year, 0, 1)) / 86400000);
			const h12 = (hour % 12 === 0) ? 12 : hour % 12;
			const wdayMon = (wday + 6) % 7; // 0 = Monday
			switch (spec) {
				case "a": out += WEEKDAY_NAMES[wday].substring(0, 3); break;
				case "A": out += WEEKDAY_NAMES[wday]; break;
				case "b": case "h": out += MONTH_NAMES[month].substring(0, 3); break;
				case "B": out += MONTH_NAMES[month]; break;
				case "c": out += strftime("%a %b %e %H:%M:%S %Y", d); break;
				case "C": out += padNum(Math.floor(year / 100), 2); break;
				case "d": out += padNum(day, 2); break;
				case "D": out += padNum(month + 1, 2) + "/" + padNum(day, 2) + "/" + padNum(((year % 100) + 100) % 100, 2); break;
				case "e": out += padNum(day, 2, " "); break;
				case "F": out += padNum(year, 4) + "-" + padNum(month + 1, 2) + "-" + padNum(day, 2); break;
				case "H": out += padNum(hour, 2); break;
				case "I": out += padNum(h12, 2); break;
				case "j": out += padNum(yday + 1, 3); break;
				case "m": out += padNum(month + 1, 2); break;
				case "M": out += padNum(min, 2); break;
				case "n": out += "\n"; break;
				case "p": out += (hour < 12) ? "AM" : "PM"; break;
				case "r": out += strftime("%I:%M:%S %p", d); break;
				case "R": out += strftime("%H:%M", d); break;
				case "s": out += String(Math.floor(d.getTime() / 1000)); break;
				case "S": out += padNum(sec, 2); break;
				case "t": out += "\t"; break;
				case "T": out += strftime("%H:%M:%S", d); break;
				case "u": out += String(wday === 0 ? 7 : wday); break;
				case "U": out += padNum(Math.floor((yday + 7 - wday) / 7), 2); break;
				case "w": out += String(wday); break;
				case "W": out += padNum(Math.floor((yday + 7 - wdayMon) / 7), 2); break;
				case "x": out += strftime("%m/%d/%y", d); break;
				case "X": out += strftime("%H:%M:%S", d); break;
				case "y": out += padNum(((year % 100) + 100) % 100, 2); break;
				case "Y": out += padNum(year, 4); break;
				case "z": out += "+0000"; break;
				case "Z": out += "GMT"; break;
				case "%": out += "%"; break;
				default: out += "%" + spec; break;
			}
		}
		return out;
	}

	function os_date(L: LuaState.lua_State): number {
		let s = LuaAuxLib.luaL_optstring(L, 1, CLib.CharPtr.toCharPtr("%c"));
		if (s.get(0) === 33 /* '!' */) {
			s.inc(); // skip `!' (DateTimeProxy is always UTC)
		}
		const stm = new DateTimeProxy();
		if (!Lua.lua_isnoneornil(L, 2)) {
			stm.setTime(LuaAuxLib.luaL_checknumber(L, 2) * 1000);
		}
		else {
			stm.setNow();
		}
		if (CLib.strcmp(s, CLib.CharPtr.toCharPtr("*t")) === 0) {
			LuaAPI.lua_createtable(L, 0, 9); // 9 = number of fields
			setfield(L, CLib.CharPtr.toCharPtr("sec"), stm.getSecond());
			setfield(L, CLib.CharPtr.toCharPtr("min"), stm.getMinute());
			setfield(L, CLib.CharPtr.toCharPtr("hour"), stm.getHour());
			setfield(L, CLib.CharPtr.toCharPtr("day"), stm.getDay());
			setfield(L, CLib.CharPtr.toCharPtr("month"), stm.getMonth());
			setfield(L, CLib.CharPtr.toCharPtr("year"), stm.getYear());
			setfield(L, CLib.CharPtr.toCharPtr("wday"), Conv.toInt(stm.getDayOfWeek()));
			setfield(L, CLib.CharPtr.toCharPtr("yday"), stm.getDayOfYear());
			setboolfield(L, CLib.CharPtr.toCharPtr("isdst"), stm.IsDaylightSavingTime() ? 1 : 0);
		}
		else {
			LuaAPI.lua_pushstring(L, CLib.CharPtr.toCharPtr(strftime(s.toString(), stm.getDate())));
		}
		return 1;
	}

	function os_time(L: LuaState.lua_State): number {
		let t = new DateTimeProxy();
		if (Lua.lua_isnoneornil(L, 1)) { // called without args?
			t.setNow(); // get current time
		}
		else {
			LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
			LuaAPI.lua_settop(L, 1); // make sure table is at the top
			const sec = getfield(L, CLib.CharPtr.toCharPtr("sec"), 0);
			const min = getfield(L, CLib.CharPtr.toCharPtr("min"), 0);
			const hour = getfield(L, CLib.CharPtr.toCharPtr("hour"), 12);
			const day = getfield(L, CLib.CharPtr.toCharPtr("day"), -1);
			const month = getfield(L, CLib.CharPtr.toCharPtr("month"), -1) - 1;
			const year = getfield(L, CLib.CharPtr.toCharPtr("year"), -1);
			const isdst = getboolfield(L, CLib.CharPtr.toCharPtr("isdst")); // todo: implement this
			t = new DateTimeProxy(year, month, day, hour, min, sec);
		}
		LuaAPI.lua_pushnumber(L, Math.floor(t.getTicks() / 1000)); // Lua time values are integer seconds
		return 1;
	}

	function os_difftime(L: LuaState.lua_State): number {
		const ticks = Conv.toLong(LuaAuxLib.luaL_checknumber(L, 1)) - Conv.toLong(LuaAuxLib.luaL_optnumber(L, 2, 0));
		LuaAPI.lua_pushnumber(L, ticks); // arguments are already seconds
		return 1;
	}

	// locale not supported yet
	function os_setlocale(L: LuaState.lua_State): number {
		const l = LuaAuxLib.luaL_optstring(L, 1, null);
		LuaAPI.lua_pushstring(L, CLib.CharPtr.toCharPtr("C"));
		return (l == null || l.toString() === "C") ? 1 : 0;
	}

	function os_exit(L: LuaState.lua_State): number {
		process.exit(CLib.EXIT_SUCCESS);
		return 0;
	}

	export class LuaOSLib_delegate implements Lua.lua_CFunction {
		private name: string;

		constructor(name: string) {
			this.name = name;
		}

		public exec(L: LuaState.lua_State): number {
			if (this.name === "os_clock") {
				return os_clock(L);
			}
			else if (this.name === "os_date") {
				return os_date(L);
			}
			else if (this.name === "os_difftime") {
				return os_difftime(L);
			}
			else if (this.name === "os_execute") {
				return os_execute(L);
			}
			else if (this.name === "os_exit") {
				return os_exit(L);
			}
			else if (this.name === "os_getenv") {
				return os_getenv(L);
			}
			else if (this.name === "os_remove") {
				return os_remove(L);
			}
			else if (this.name === "os_rename") {
				return os_rename(L);
			}
			else if (this.name === "os_setlocale") {
				return os_setlocale(L);
			}
			else if (this.name === "os_time") {
				return os_time(L);
			}
			else if (this.name === "os_tmpname") {
				return os_tmpname(L);
			}
			else {
				return 0;
			}
		}
	}

	const syslib: LuaAuxLib.luaL_Reg[] = [
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("clock"), new LuaOSLib_delegate("os_clock")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("date"), new LuaOSLib_delegate("os_date")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("difftime"), new LuaOSLib_delegate("os_difftime")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("execute"), new LuaOSLib_delegate("os_execute")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("exit"), new LuaOSLib_delegate("os_exit")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("getenv"), new LuaOSLib_delegate("os_getenv")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("remove"), new LuaOSLib_delegate("os_remove")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("rename"), new LuaOSLib_delegate("os_rename")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("setlocale"), new LuaOSLib_delegate("os_setlocale")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("time"), new LuaOSLib_delegate("os_time")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("tmpname"), new LuaOSLib_delegate("os_tmpname")),
		new LuaAuxLib.luaL_Reg(null, null)
	];

	// Open OS library
	export function luaopen_os(L: LuaState.lua_State): number {
		LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_OSLIBNAME), syslib);
		return 1;
	}
}
