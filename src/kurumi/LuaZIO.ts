// Java LuaZIO.java
namespace LuaZIO {
	export const EOZ = -1; // end of stream

	export function char2int(c: number): number {
		return c;
	}

	export function zgetc(z: ZIO): number {
		if (z.n-- > 0) {
			const ch = char2int(z.p.get(0));
			z.p.inc();
			return ch;
		}
		else {
			return luaZ_fill(z);
		}
	}

	export class Mbuffer {
		buffer: CLib.CharPtr = new CLib.CharPtr();
		n: number = 0; /*uint*/
		buffsize: number = 0; /*uint*/
	}

	export function luaZ_initbuffer(L: LuaState.lua_State, buff: Mbuffer): void {
		buff.buffer = null;
	}

	export function luaZ_buffer(buff: Mbuffer): CLib.CharPtr {
		return buff.buffer;
	}

	export function luaZ_sizebuffer(buff: Mbuffer): number {
		return buff.buffsize;
	}

	export function luaZ_bufflen(buff: Mbuffer): number {
		return buff.n;
	}

	export function luaZ_resetbuffer(buff: Mbuffer): void {
		buff.n = 0;
	}

	export function luaZ_resizebuffer(L: LuaState.lua_State, buff: Mbuffer, size: number): void {
		if (CLib.CharPtr.isEqual(buff.buffer, null)) {
			buff.buffer = new CLib.CharPtr();
		}
		const chars_ref: number[][] = [null as any];
		chars_ref[0] = buff.buffer.chars;
		LuaMem.luaM_reallocvector_char(L, chars_ref, buff.buffsize, size, new ClassType(ClassType.TYPE_CHAR));
		buff.buffer.chars = chars_ref[0];
		buff.buffsize = buff.buffer.chars.length;
	}

	export function luaZ_freebuffer(L: LuaState.lua_State, buff: Mbuffer): void {
		luaZ_resizebuffer(L, buff, 0);
	}

	// --------- Private Part ------------------

	export class ZIO {
		n: number = 0; /*uint*/ /* bytes still unread */
		p: CLib.CharPtr = null; /* current position in buffer */
		reader: Lua.lua_Reader = null;
		data: any = null; /* additional data */
		L: LuaState.lua_State = null; /* Lua state (for reader) */
	}

	export function luaZ_fill(z: ZIO): number {
		const size = [0]; //uint
		const L = z.L;
		LuaLimits.lua_unlock(L);
		const buff = z.reader.exec(L, z.data, size);
		LuaLimits.lua_lock(L);
		if (CLib.CharPtr.isEqual(buff, null) || size[0] === 0) {
			return EOZ;
		}
		z.n = size[0] - 1;
		z.p = new CLib.CharPtr(buff);
		const result = char2int(z.p.get(0));
		z.p.inc();
		return result;
	}

	export function luaZ_lookahead(z: ZIO): number {
		if (z.n === 0) {
			if (luaZ_fill(z) === EOZ) {
				return EOZ;
			}
			else {
				z.n++; // luaZ_fill removed first byte; put back it
				z.p.dec();
			}
		}
		return char2int(z.p.get(0));
	}

	export function luaZ_init(L: LuaState.lua_State, z: ZIO, reader: Lua.lua_Reader, data: any): void {
		z.L = L;
		z.reader = reader;
		z.data = data;
		z.n = 0;
		z.p = null;
	}

	// --------------------------------------------------------------- read ---
	export function luaZ_read(z: ZIO, b: CLib.CharPtr, n: number): number {
		b = new CLib.CharPtr(b);
		while (n !== 0) {
			if (luaZ_lookahead(z) === EOZ) {
				return n; // return number of missing bytes
			}
			const m = (n <= z.n) ? n : z.n;
			CLib.memcpy(b, z.p, m);
			z.n -= m;
			z.p = CLib.CharPtr.plus(z.p, m);
			b = CLib.CharPtr.plus(b, m);
			n -= m;
		}
		return 0;
	}

	// ------------------------------------------------------------------------
	export function luaZ_openspace(L: LuaState.lua_State, buff: Mbuffer, n: number): CLib.CharPtr {
		if (n > buff.buffsize) {
			if (n < LuaLimits.LUA_MINBUFFER) {
				n = LuaLimits.LUA_MINBUFFER;
			}
			luaZ_resizebuffer(L, buff, n);
		}
		return buff.buffer;
	}
}
