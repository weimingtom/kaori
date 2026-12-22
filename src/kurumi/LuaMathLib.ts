// Java LuaMathLib.java
namespace LuaMathLib {
	export const PI = 3.14159265358979323846;
	export const RADIANS_PER_DEGREE = PI / 180.0;

	class JavaRandom {
		private seed: any;

		constructor(seed?: number) {
			if (seed === undefined) seed = Date.now();
			this.seed = (BigInt(seed) ^ BigInt(0x5DEECE66D)) & ((BigInt(1) << BigInt(48)) - BigInt(1));
		}

		private next(bits: number): number {
			this.seed = (this.seed * BigInt(0x5DEECE66D) + BigInt(0xB)) & ((BigInt(1) << BigInt(48)) - BigInt(1));
			return Number(this.seed >> BigInt(48 - bits));
		}

		public nextDouble(): number {
			return (this.next(26) * 134217728 + this.next(27)) / 9007199254740992;
		}
	}

	function math_abs(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.abs(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_sin(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.sin(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_sinh(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.sinh(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_cos(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.cos(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_cosh(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.cosh(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_tan(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.tan(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_tanh(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.tanh(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_asin(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.asin(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_acos(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.acos(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_atan(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.atan(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_atan2(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.atan2(LuaAuxLib.luaL_checknumber(L, 1), LuaAuxLib.luaL_checknumber(L, 2)));
		return 1;
	}

	function math_ceil(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.ceil(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_floor(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.floor(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_fmod(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, CLib.fmod(LuaAuxLib.luaL_checknumber(L, 1), LuaAuxLib.luaL_checknumber(L, 2)));
		return 1;
	}

	function math_modf(L: LuaState.lua_State): number {
		const ip = [0.0];
		const fp = CLib.modf(LuaAuxLib.luaL_checknumber(L, 1), ip); //out
		LuaAPI.lua_pushnumber(L, ip[0]);
		LuaAPI.lua_pushnumber(L, fp);
		return 2;
	}

	function math_sqrt(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.sqrt(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_pow(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.pow(LuaAuxLib.luaL_checknumber(L, 1), LuaAuxLib.luaL_checknumber(L, 2)));
		return 1;
	}

	function math_log(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.log(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_log10(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.log10(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_exp(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, Math.exp(LuaAuxLib.luaL_checknumber(L, 1)));
		return 1;
	}

	function math_deg(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, LuaAuxLib.luaL_checknumber(L, 1) / RADIANS_PER_DEGREE);
		return 1;
	}

	function math_rad(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, LuaAuxLib.luaL_checknumber(L, 1) * RADIANS_PER_DEGREE);
		return 1;
	}

	function math_frexp(L: LuaState.lua_State): number {
		const e = [0];
		LuaAPI.lua_pushnumber(L, CLib.frexp(LuaAuxLib.luaL_checknumber(L, 1), e)); //out
		LuaAPI.lua_pushinteger(L, e[0]);
		return 2;
	}

	function math_ldexp(L: LuaState.lua_State): number {
		LuaAPI.lua_pushnumber(L, CLib.ldexp(LuaAuxLib.luaL_checknumber(L, 1), LuaAuxLib.luaL_checkint(L, 2)));
		return 1;
	}

	function math_min(L: LuaState.lua_State): number {
		const n = LuaAPI.lua_gettop(L); // number of arguments
		let dmin = LuaAuxLib.luaL_checknumber(L, 1);
		for (let i = 2; i <= n; i++) {
			const d = LuaAuxLib.luaL_checknumber(L, i);
			if (d < dmin) {
				dmin = d;
			}
		}
		LuaAPI.lua_pushnumber(L, dmin);
		return 1;
	}

	function math_max(L: LuaState.lua_State): number {
		const n = LuaAPI.lua_gettop(L); // number of arguments
		let dmax = LuaAuxLib.luaL_checknumber(L, 1);
		for (let i = 2; i <= n; i++) {
			const d = LuaAuxLib.luaL_checknumber(L, i);
			if (d > dmax) {
				dmax = d;
			}
		}
		LuaAPI.lua_pushnumber(L, dmax);
		return 1;
	}

	let rng = new JavaRandom();

	function math_random(L: LuaState.lua_State): number {
		const r = rng.nextDouble();
		switch (LuaAPI.lua_gettop(L)) {
			// check number of arguments
			case 0: {
				// no arguments
				LuaAPI.lua_pushnumber(L, r); // Number between 0 and 1
				break;
			}
			case 1: {
				// only upper limit
				const u = LuaAuxLib.luaL_checkint(L, 1);
				LuaAuxLib.luaL_argcheck(L, 1 <= u, 1, "interval is empty");
				LuaAPI.lua_pushnumber(L, Math.floor(r * u) + 1); // int between 1 and `u'
				break;
			}
			case 2: {
				// lower and upper limits
				const l = LuaAuxLib.luaL_checkint(L, 1);
				const u = LuaAuxLib.luaL_checkint(L, 2);
				LuaAuxLib.luaL_argcheck(L, l <= u, 2, "interval is empty");
				LuaAPI.lua_pushnumber(L, Math.floor(r * (u - l + 1)) + l); // int between `l' and `u'
				break;
			}
			default: {
				return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("wrong number of arguments"));
			}
		}
		return 1;
	}

	function math_randomseed(L: LuaState.lua_State): number {
		rng = new JavaRandom(LuaAuxLib.luaL_checkint(L, 1));
		return 0;
	}

	export class LuaMathLib_delegate implements Lua.lua_CFunction {
		private name: string;

		constructor(name: string) {
			this.name = name;
		}

		public exec(L: LuaState.lua_State): number {
			if (this.name === "math_abs") {
				return math_abs(L);
			}
			else if (this.name === "math_acos") {
				return math_acos(L);
			}
			else if (this.name === "math_asin") {
				return math_asin(L);
			}
			else if (this.name === "math_atan2") {
				return math_atan2(L);
			}
			else if (this.name === "math_atan") {
				return math_atan(L);
			}
			else if (this.name === "math_ceil") {
				return math_ceil(L);
			}
			else if (this.name === "math_cosh") {
				return math_cosh(L);
			}
			else if (this.name === "math_cos") {
				return math_cos(L);
			}
			else if (this.name === "math_deg") {
				return math_deg(L);
			}
			else if (this.name === "math_exp") {
				return math_exp(L);
			}
			else if (this.name === "math_floor") {
				return math_floor(L);
			}
			else if (this.name === "math_fmod") {
				return math_fmod(L);
			}
			else if (this.name === "math_frexp") {
				return math_frexp(L);
			}
			else if (this.name === "math_ldexp") {
				return math_ldexp(L);
			}
			else if (this.name === "math_log10") {
				return math_log10(L);
			}
			else if (this.name === "math_log") {
				return math_log(L);
			}
			else if (this.name === "math_max") {
				return math_max(L);
			}
			else if (this.name === "math_min") {
				return math_min(L);
			}
			else if (this.name === "math_modf") {
				return math_modf(L);
			}
			else if (this.name === "math_pow") {
				return math_pow(L);
			}
			else if (this.name === "math_rad") {
				return math_rad(L);
			}
			else if (this.name === "math_random") {
				return math_random(L);
			}
			else if (this.name === "math_randomseed") {
				return math_randomseed(L);
			}
			else if (this.name === "math_sinh") {
				return math_sinh(L);
			}
			else if (this.name === "math_sin") {
				return math_sin(L);
			}
			else if (this.name === "math_sqrt") {
				return math_sqrt(L);
			}
			else if (this.name === "math_tanh") {
				return math_tanh(L);
			}
			else if (this.name === "math_tan") {
				return math_tan(L);
			}
			else {
				return 0;
			}
		}
	}

	const mathlib: LuaAuxLib.luaL_Reg[] = [
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("abs"), new LuaMathLib_delegate("math_abs")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("acos"), new LuaMathLib_delegate("math_acos")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("asin"), new LuaMathLib_delegate("math_asin")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("atan2"), new LuaMathLib_delegate("math_atan2")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("atan"), new LuaMathLib_delegate("math_atan")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("ceil"), new LuaMathLib_delegate("math_ceil")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("cosh"), new LuaMathLib_delegate("math_cosh")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("cos"), new LuaMathLib_delegate("math_cos")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("deg"), new LuaMathLib_delegate("math_deg")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("exp"), new LuaMathLib_delegate("math_exp")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("floor"), new LuaMathLib_delegate("math_floor")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("fmod"), new LuaMathLib_delegate("math_fmod")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("frexp"), new LuaMathLib_delegate("math_frexp")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("ldexp"), new LuaMathLib_delegate("math_ldexp")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("log10"), new LuaMathLib_delegate("math_log10")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("log"), new LuaMathLib_delegate("math_log")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("max"), new LuaMathLib_delegate("math_max")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("min"), new LuaMathLib_delegate("math_min")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("modf"), new LuaMathLib_delegate("math_modf")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("pow"), new LuaMathLib_delegate("math_pow")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("rad"), new LuaMathLib_delegate("math_rad")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("random"), new LuaMathLib_delegate("math_random")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("randomseed"), new LuaMathLib_delegate("math_randomseed")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("sinh"), new LuaMathLib_delegate("math_sinh")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("sin"), new LuaMathLib_delegate("math_sin")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("sqrt"), new LuaMathLib_delegate("math_sqrt")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("tanh"), new LuaMathLib_delegate("math_tanh")),
		new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("tan"), new LuaMathLib_delegate("math_tan")),
		new LuaAuxLib.luaL_Reg(null, null)
	];

	export function luaopen_math(L: LuaState.lua_State): number {
		LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_MATHLIBNAME), mathlib);
		LuaAPI.lua_pushnumber(L, PI);
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("pi"));
		LuaAPI.lua_pushnumber(L, CLib.HUGE_VAL);
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("huge"));
		LuaAPI.lua_getfield(L, -1, CLib.CharPtr.toCharPtr("fmod"));
		LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("mod"));
		return 1;
	}
}
