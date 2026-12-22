// Java LuaInit.java
namespace LuaInit {
	export class LuaInit_delegate implements Lua.lua_CFunction {
		private name: string;

		constructor(name: string) {
			this.name = name;
		}

		public exec(L: LuaState.lua_State): number {
			if (this.name === "LuaBaseLib.luaopen_base") {
				return LuaBaseLib.luaopen_base(L);
			}
			else if (this.name === "LuaLoadLib.luaopen_package") {
				return LuaLoadLib.luaopen_package(L);
			}
			else if (this.name === "LuaTableLib.luaopen_table") {
				return LuaTableLib.luaopen_table(L);
			}
			else if (this.name === "LuaIOLib.luaopen_io") {
				return LuaIOLib.luaopen_io(L);
			}
			else if (this.name === "LuaOSLib.luaopen_os") {
				return LuaOSLib.luaopen_os(L);
			}
			else if (this.name === "LuaStrLib.luaopen_string") {
				return LuaStrLib.luaopen_string(L);
			}
			else if (this.name === "LuaMathLib.luaopen_math") {
				return LuaMathLib.luaopen_math(L);
			}
			else if (this.name === "LuaDebugLib.luaopen_debug") {
				return LuaDebugLib.luaopen_debug(L);
			}
			else {
				return 0;
			}
		}
	}

	const lualibs: LuaAuxLib.luaL_Reg[] = [
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr(""), new LuaInit_delegate("LuaBaseLib.luaopen_base")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr(LuaLib.LUA_LOADLIBNAME), new LuaInit_delegate("LuaLoadLib.luaopen_package")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr(LuaLib.LUA_TABLIBNAME), new LuaInit_delegate("LuaTableLib.luaopen_table")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr(LuaLib.LUA_IOLIBNAME), new LuaInit_delegate("LuaIOLib.luaopen_io")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr(LuaLib.LUA_OSLIBNAME), new LuaInit_delegate("LuaOSLib.luaopen_os")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr(LuaLib.LUA_STRLIBNAME), new LuaInit_delegate("LuaStrLib.luaopen_string")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr(LuaLib.LUA_MATHLIBNAME), new LuaInit_delegate("LuaMathLib.luaopen_math")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr(LuaLib.LUA_DBLIBNAME), new LuaInit_delegate("LuaDebugLib.luaopen_debug")),
		new LuaAuxLib.luaL_Reg(null, null)
	];

	export function luaL_openlibs(L: LuaState.lua_State): void {
		for (let i = 0; i < lualibs.length - 1; i++) {
			const lib = lualibs[i];
			Lua.lua_pushcfunction(L, lib.func);
			LuaAPI.lua_pushstring(L, lib.name);
			LuaAPI.lua_call(L, 1, 0);
		}
	}
}
