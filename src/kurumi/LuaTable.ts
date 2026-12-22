// Java LuaTable.java
//
// ** $Id: ltable.c,v 2.32.1.2 2007/12/28 15:32:23 roberto Exp $
// ** Lua tables (hash)
// ** See Copyright Notice in lua.h
//

namespace LuaTable {
	/*
	 ** Implementation of tables (aka arrays, objects, or hash tables).
	 ** Tables keep its elements in two parts: an array part and a hash part.
	 ** Non-negative integer keys are all candidates to be kept in the array
	 ** part. The actual size of the array is the largest `n' such that at
	 ** least half the slots between 0 and n are in use.
	 ** Hash uses a mix of chained scatter table with Brent's variation.
	 ** A main invariant of these tables is that, if an element is not
	 ** in its main position (i.e. the `original' position that its hash gives
	 ** to it), then the colliding element is in its own main position.
	 ** Hence even when the load factor reaches 100%, performance remains good.
	 */

	export function gnode(t: LuaObject.Table, i: number): LuaObject.Node {
		return t.node[i];
	}

	export function gkey(n: LuaObject.Node): LuaObject.TKey_nk {
		return n.i_key.nk;
	}

	export function gval(n: LuaObject.Node): LuaObject.TValue {
		return n.i_val;
	}

	export function gnext(n: LuaObject.Node): LuaObject.Node {
		return n.i_key.nk.next;
	}

	export function gnext_set(n: LuaObject.Node, v: LuaObject.Node): void {
		n.i_key.nk.next = v;
	}

	export function key2tval(n: LuaObject.Node): LuaObject.TValue {
		return n.i_key.getTvk();
	}

	// ** max size of array part is 2^MAXBITS
	///#if LUAI_BITSINT > 26
	export const MAXBITS = 26; // in the dotnet port LUAI_BITSINT is 32
	///#else
	//public const int MAXBITS		= (LUAI_BITSINT-2);
	///#endif

	export const MAXASIZE = (1 << MAXBITS);

	//public static Node gnode(Table t, int i)	{return t.node[i];}
	export function hashpow2(t: LuaObject.Table, n: number): LuaObject.Node { //lua_Number
		return gnode(t, Conv.toInt(CLib.lmod(n, LuaObject.sizenode(t))));
	}

	export function hashstr(t: LuaObject.Table, str: LuaObject.TString): LuaObject.Node {
		return hashpow2(t, str.getTsv().hash);
	}

	export function hashboolean(t: LuaObject.Table, p: number): LuaObject.Node {
		return hashpow2(t, p);
	}

	// ** for some types, it is better to avoid modulus by power of 2, as
	// ** they tend to have many 2 factors.
	export function hashmod(t: LuaObject.Table, n: number): LuaObject.Node {
		return gnode(t, (n % ((LuaObject.sizenode(t) - 1) | 1)));
	}

	export function hashpointer(t: LuaObject.Table, p: any): LuaObject.Node {
		// Java called p.hashCode(); Tools.objectId uses hashCode when present and
		// otherwise a stable identity id, so arbitrary JS objects are supported.
		return hashmod(t, Tools.objectId(p));
	}

	// ** number of ints inside a lua_Number
	export const numints = ClassType.GetNumInts(); //const

	//static const Node dummynode_ = {
	//{{null}, LUA_TNIL},  /* value */
	//{{{null}, LUA_TNIL, null}}  /* key */
	//};
	export let dummynode_: LuaObject.Node = new LuaObject.Node(new LuaObject.TValue(new LuaObject.Value(), Lua.LUA_TNIL), new LuaObject.TKey(new LuaObject.Value(), Lua.LUA_TNIL, null));
	export let dummynode: LuaObject.Node = dummynode_;

	// ** hash for lua_Numbers
	function hashnum(t: LuaObject.Table, n: number): LuaObject.Node { //lua_Number
		const a = ClassType.GetBytes(n);
		for (let i = 1; i < a.length; i++) {
			a[0] += a[i];
		}
		return hashmod(t, Conv.toInt(a[0] & 0xff));
	}

	// ** returns the `main' position of an element in a table (that is, the index
	// ** of its hash value)
	function mainposition(t: LuaObject.Table, key: LuaObject.TValue): LuaObject.Node {
		switch (LuaObject.ttype(key)) {
			case Lua.LUA_TNUMBER: {
					return hashnum(t, LuaObject.nvalue(key));
				}
			case Lua.LUA_TSTRING: {
					return hashstr(t, LuaObject.rawtsvalue(key));
				}
			case Lua.LUA_TBOOLEAN: {
					return hashboolean(t, LuaObject.bvalue(key));
				}
			case Lua.LUA_TLIGHTUSERDATA: {
					return hashpointer(t, LuaObject.pvalue(key));
				}
			default: {
					return hashpointer(t, LuaObject.gcvalue(key));
				}
		}
	}

	// ** returns the index for `key' if `key' is an appropriate key to live in
	// ** the array part of the table, -1 otherwise.
	function arrayindex(key: LuaObject.TValue): number {
		if (LuaObject.ttisnumber(key)) {
			const n = LuaObject.nvalue(key); //lua_Number
			const k = Conv.newInts(1);
			LuaConf.lua_number2int(k, n); //out
			if (LuaConf.luai_numeq(LuaLimits.cast_num(k[0]), n)) {
				return k[0];
			}
		}
		return -1; // `key' did not match some condition
	}

	// ** returns the index of a `key' for table traversals. First goes all
	// ** elements in the array part, then elements in the hash part. The
	// ** beginning of a traversal is signalled by -1.
	function findindex(L: LuaState.lua_State, t: LuaObject.Table, key: LuaObject.TValue): number { //StkId
		let i: number;
		if (LuaObject.ttisnil(key)) {
			return -1; // first iteration
		}
		i = arrayindex(key);
		if (0 < i && i <= t.sizearray) { // is `key' inside array part?
			return i - 1; // yes; that's the index (corrected to C)
		}
		else {
			let n = mainposition(t, key);
			do {
				// check whether `key' is somewhere in the chain
				// key may be dead already, but it is ok to use it in `next'
				if ((LuaObject.luaO_rawequalObj(key2tval(n), key) !== 0) || (LuaObject.ttype(gkey(n)) === LuaObject.LUA_TDEADKEY && LuaObject.iscollectable(key) && LuaObject.gcvalue(gkey(n)) === LuaObject.gcvalue(key))) {
					i = LuaLimits.cast_int(LuaObject.Node.minus(n, gnode(t, 0))); // key index in hash table
					// hash elements are numbered after array ones
					return i + t.sizearray;
				}
				else {
					n = gnext(n);
				}
			} while (LuaObject.Node.isNotEqual(n, null));
			LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("invalid key to " + LuaConf.LUA_QL("next"))); // key not found
			return 0; // to avoid warnings
		}
	}

	export function luaH_next(L: LuaState.lua_State, t: LuaObject.Table, key: LuaObject.TValue): number { //StkId
		let i = findindex(L, t, key); // find original element
		for (i++; i < t.sizearray; i++) {
			// try first array part
			if (!LuaObject.ttisnil(t.array[i])) {
				// a non-nil value?
				LuaObject.setnvalue(key, LuaLimits.cast_num(i + 1));
				LuaObject.setobj2s(L, LuaObject.TValue.plus(key, 1), t.array[i]);
				return 1;
			}
		}
		for (i -= t.sizearray; i < LuaObject.sizenode(t); i++) {
			// then hash part
			if (!LuaObject.ttisnil(gval(gnode(t, i)))) {
				// a non-nil value?
				LuaObject.setobj2s(L, key, key2tval(gnode(t, i)));
				LuaObject.setobj2s(L, LuaObject.TValue.plus(key, 1), gval(gnode(t, i)));
				return 1;
			}
		}
		return 0; // no more elements
	}

	// ** {=============================================================
	// ** Rehash
	// ** ==============================================================

	function computesizes(nums: number[], narray: number[]): number { //ref
		let i: number;
		let twotoi: number; // 2^i
		let a = 0; // number of elements smaller than 2^i
		let na = 0; // number of elements to go to array part
		let n = 0; // optimal size for array part
		for (i = 0, twotoi = 1; twotoi / 2 < narray[0]; i++, twotoi *= 2) {
			if (nums[i] > 0) {
				a += nums[i];
				if (a > twotoi / 2) {
					// more than half elements present?
					n = twotoi; // optimal size (till now)
					na = a; // all elements smaller than n will go to array part
				}
			}
			if (a === narray[0]) {
				break; // all elements already counted
			}
		}
		narray[0] = n;
		LuaLimits.lua_assert(narray[0] / 2 <= na && na <= narray[0]);
		return na;
	}

	function countint(key: LuaObject.TValue, nums: number[]): number {
		const k = arrayindex(key);
		if (0 < k && k <= MAXASIZE) {
			// is `key' an appropriate array index?
			nums[LuaObject.ceillog2(k)]++; // count as such
			return 1;
		}
		else {
			return 0;
		}
	}

	function numusearray(t: LuaObject.Table, nums: number[]): number {
		let lg: number;
		let ttlg: number; // 2^lg
		let ause = 0; // summation of `nums'
		let i = 1; // count to traverse all array keys
		for (lg = 0, ttlg = 1; lg <= MAXBITS; lg++, ttlg *= 2) {
			// for each slice
			let lc = 0; // counter
			let lim = ttlg;
			if (lim > t.sizearray) {
				lim = t.sizearray; // adjust upper limit
				if (i > lim) {
					break; // no more elements to count
				}
			}
			// count elements in range (2^(lg-1), 2^lg]
			for (; i <= lim; i++) {
				if (!LuaObject.ttisnil(t.array[i - 1])) {
					lc++;
				}
			}
			nums[lg] += lc;
			ause += lc;
		}
		return ause;
	}

	function numusehash(t: LuaObject.Table, nums: number[], pnasize: number[]): number { //ref
		let totaluse = 0; // total number of elements
		let ause = 0; // summation of `nums'
		let i = LuaObject.sizenode(t);
		while ((i--) !== 0) {
			const n = t.node[i];
			if (!LuaObject.ttisnil(gval(n))) {
				ause += countint(key2tval(n), nums);
				totaluse++;
			}
		}
		pnasize[0] += ause;
		return totaluse;
	}

	function setarrayvector(L: LuaState.lua_State, t: LuaObject.Table, size: number): void {
		const array_ref: LuaObject.TValue[][] = Conv.newArray<LuaObject.TValue[]>(1, null as any);
		array_ref[0] = t.array;
		LuaMem.luaM_reallocvector_TValue(L, array_ref, t.sizearray, size, new ClassType(ClassType.TYPE_TVALUE)); //, TValue - ref
		t.array = array_ref[0];
		for (let i = t.sizearray; i < size; i++) {
			LuaObject.setnilvalue(t.array[i]);
		}
		t.sizearray = size;
	}

	function setnodevector(L: LuaState.lua_State, t: LuaObject.Table, size: number): void {
		let lsize: number;
		if (size === 0) {
			// no elements to hash part?
			t.node = [dummynode]; // use common `dummynode'
			lsize = 0;
		}
		else {
			let i: number;
			lsize = LuaObject.ceillog2(size);
			if (lsize > MAXBITS) {
				LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("table overflow"));
			}
			size = LuaObject.twoto(lsize);
			const nodes = LuaMem.luaM_newvector_Node(L, size, new ClassType(ClassType.TYPE_NODE));
			t.node = nodes;
			for (i = 0; i < size; i++) {
				const n = gnode(t, i);
				gnext_set(n, null);
				LuaObject.setnilvalue(gkey(n));
				LuaObject.setnilvalue(gval(n));
			}
		}
		t.lsizenode = LuaLimits.cast_byte(lsize);
		t.lastfree = size; // all positions are free
	}

	function resize(L: LuaState.lua_State, t: LuaObject.Table, nasize: number, nhsize: number): void {
		let i: number;
		const oldasize = t.sizearray;
		const oldhsize = t.lsizenode;
		const nold = t.node; // save old hash...
		if (nasize > oldasize) { // array part must grow?
			setarrayvector(L, t, nasize);
		}
		// create new hash part with appropriate size
		setnodevector(L, t, nhsize);
		if (nasize < oldasize) {
			// array part must shrink?
			t.sizearray = nasize;
			// re-insert elements from vanishing slice
			for (i = nasize; i < oldasize; i++) {
				if (!LuaObject.ttisnil(t.array[i])) {
					LuaObject.setobjt2t(L, luaH_setnum(L, t, i + 1), t.array[i]);
				}
			}
			// shrink array
			const array_ref: LuaObject.TValue[][] = Conv.newArray<LuaObject.TValue[]>(1, null as any);
			array_ref[0] = t.array;
			LuaMem.luaM_reallocvector_TValue(L, array_ref, oldasize, nasize, new ClassType(ClassType.TYPE_TVALUE)); //, TValue - ref
			t.array = array_ref[0];
		}
		// re-insert elements from hash part
		for (i = LuaObject.twoto(oldhsize) - 1; i >= 0; i--) {
			const old = nold[i];
			if (!LuaObject.ttisnil(gval(old))) {
				LuaObject.setobjt2t(L, luaH_set(L, t, key2tval(old)), gval(old));
			}
		}
		if (LuaObject.Node.isNotEqual(nold[0], dummynode)) {
			LuaMem.luaM_freearray_Node(L, nold, new ClassType(ClassType.TYPE_NODE)); // free old array
		}
	}

	export function luaH_resizearray(L: LuaState.lua_State, t: LuaObject.Table, nasize: number): void {
		const nsize = (LuaObject.Node.isEqual(t.node[0], dummynode)) ? 0 : LuaObject.sizenode(t);
		resize(L, t, nasize, nsize);
	}

	function rehash(L: LuaState.lua_State, t: LuaObject.Table, ek: LuaObject.TValue): void {
		const nasize = Conv.newInts(1);
		let na: number;
		const nums = Conv.newInts(MAXBITS + 1); // nums[i] = number of keys between 2^(i-1) and 2^i
		let i: number;
		let totaluse: number;
		for (i = 0; i <= MAXBITS; i++) {
			nums[i] = 0; // reset counts
		}
		nasize[0] = numusearray(t, nums); // count keys in array part
		totaluse = nasize[0]; // all those keys are integer keys
		totaluse += numusehash(t, nums, nasize); // count keys in hash part - ref
		// count extra key
		nasize[0] += countint(ek, nums);
		totaluse++;
		// compute new size for array part
		na = computesizes(nums, nasize); //ref
		// resize the table to new computed sizes
		resize(L, t, nasize[0], totaluse - na);
	}

	// ** }=============================================================

	export function luaH_new(L: LuaState.lua_State, narray: number, nhash: number): LuaObject.Table {
		const t = LuaMem.luaM_new_Table(L, new ClassType(ClassType.TYPE_TABLE));
		LuaGC.luaC_link(L, LuaState.obj2gco(t), Conv.toByte(Lua.LUA_TTABLE));
		t.metatable = null;
		t.flags = LuaLimits.cast_byte(~0);
		// temporary values (kept only if some malloc fails)
		t.array = null;
		t.sizearray = 0;
		t.lsizenode = 0;
		t.node = [dummynode];
		setarrayvector(L, t, narray);
		setnodevector(L, t, nhash);
		return t;
	}

	export function luaH_free(L: LuaState.lua_State, t: LuaObject.Table): void {
		if (LuaObject.Node.isNotEqual(t.node[0], dummynode)) {
			LuaMem.luaM_freearray_Node(L, t.node, new ClassType(ClassType.TYPE_NODE));
		}
		LuaMem.luaM_freearray_TValue(L, t.array, new ClassType(ClassType.TYPE_TVALUE));
		LuaMem.luaM_free_Table(L, t, new ClassType(ClassType.TYPE_TABLE));
	}

	function getfreepos(t: LuaObject.Table): LuaObject.Node {
		while (t.lastfree-- > 0) {
			if (LuaObject.ttisnil(gkey(t.node[t.lastfree]))) {
				return t.node[t.lastfree];
			}
		}
		return null; // could not find a free place
	}

	// ** inserts a new key into a hash table; first, check whether key's main
	// ** position is free. If not, check whether colliding node is in its main
	// ** position or not: if it is not, move colliding node to an empty place and
	// ** put new key in its main position; otherwise (colliding node is in its main
	// ** position), new key goes to an empty position.
	function newkey(L: LuaState.lua_State, t: LuaObject.Table, key: LuaObject.TValue): LuaObject.TValue {
		let mp = mainposition(t, key);
		if (!LuaObject.ttisnil(gval(mp)) || LuaObject.Node.isEqual(mp, dummynode)) {
			let othern: LuaObject.Node;
			const n = getfreepos(t); // get a free place
			if (LuaObject.Node.isEqual(n, null)) {
				// cannot find a free place?
				rehash(L, t, key); // grow table
				return luaH_set(L, t, key); // re-insert key into grown table
			}
			LuaLimits.lua_assert(LuaObject.Node.isNotEqual(n, dummynode));
			othern = mainposition(t, key2tval(mp));
			if (LuaObject.Node.isNotEqual(othern, mp)) {
				// is colliding node out of its main position?
				// yes; move colliding node into free position
				while (LuaObject.Node.isNotEqual(gnext(othern), mp)) {
					othern = gnext(othern); // find previous
				}
				gnext_set(othern, n); // redo the chain with `n' in place of `mp'
				n.i_val = new LuaObject.TValue(mp.i_val); // copy colliding node into free pos. (mp.next also goes)
				n.i_key = new LuaObject.TKey(mp.i_key);
				gnext_set(mp, null); // now `mp' is free
				LuaObject.setnilvalue(gval(mp));
			}
			else {
				// colliding node is in its own main position
				// new node will go into free position
				gnext_set(n, gnext(mp)); // chain new position
				gnext_set(mp, n);
				mp = n;
			}
		}
		gkey(mp).value.copyFrom(key.value);
		gkey(mp).tt = key.tt;
		LuaGC.luaC_barriert(L, t, key);
		LuaLimits.lua_assert(LuaObject.ttisnil(gval(mp)));
		return gval(mp);
	}

	// ** search function for integers
	export function luaH_getnum(t: LuaObject.Table, key: number): LuaObject.TValue {
		// (1 <= key && key <= t.sizearray)
		// Java: (long)(((long)(key - 1)) & 0xffffffffL) < (long)(((long)t.sizearray) & 0xffffffffL)
		if (Conv.u32(key - 1) < Conv.u32(t.sizearray)) { //uint - uint
			return t.array[key - 1];
		}
		else {
			const nk = LuaLimits.cast_num(key); //lua_Number
			let n = hashnum(t, nk);
			do {
				// check whether `key' is somewhere in the chain
				if (LuaObject.ttisnumber(gkey(n)) && LuaConf.luai_numeq(LuaObject.nvalue(gkey(n)), nk)) {
					return gval(n); // that's it
				}
				else {
					n = gnext(n);
				}
			} while (LuaObject.Node.isNotEqual(n, null));
			return LuaObject.luaO_nilobject;
		}
	}

	// ** search function for strings
	export function luaH_getstr(t: LuaObject.Table, key: LuaObject.TString): LuaObject.TValue {
		let n = hashstr(t, key);
		do {
			// check whether `key' is somewhere in the chain
			if (LuaObject.ttisstring(gkey(n)) && LuaObject.rawtsvalue(gkey(n)) === key) {
				return gval(n); // that's it
			}
			else {
				n = gnext(n);
			}
		} while (LuaObject.Node.isNotEqual(n, null));
		return LuaObject.luaO_nilobject;
	}

	// ** main search function
	export function luaH_get(t: LuaObject.Table, key: LuaObject.TValue): LuaObject.TValue {
		switch (LuaObject.ttype(key)) {
			case Lua.LUA_TNIL: {
					return LuaObject.luaO_nilobject;
				}
			case Lua.LUA_TSTRING: {
					return luaH_getstr(t, LuaObject.rawtsvalue(key));
				}
			case Lua.LUA_TNUMBER: {
					const k = Conv.newInts(1);
					const n = LuaObject.nvalue(key); //lua_Number
					LuaConf.lua_number2int(k, n); //out
					if (LuaConf.luai_numeq(LuaLimits.cast_num(k[0]), LuaObject.nvalue(key))) { // index is int?
						return luaH_getnum(t, k[0]); // use specialized version
					}
					// else go through ... actually on second thoughts don't, because this is C#
					let node = mainposition(t, key);
					do {
						// check whether `key' is somewhere in the chain
						if (LuaObject.luaO_rawequalObj(key2tval(node), key) !== 0) {
							return gval(node); // that's it
						}
						else {
							node = gnext(node);
						}
					} while (LuaObject.Node.isNotEqual(node, null));
					return LuaObject.luaO_nilobject;
				}
			default: {
					let node = mainposition(t, key);
					do {
						// check whether `key' is somewhere in the chain
						if (LuaObject.luaO_rawequalObj(key2tval(node), key) !== 0) {
							return gval(node); // that's it
						}
						else {
							node = gnext(node);
						}
					} while (LuaObject.Node.isNotEqual(node, null));
					return LuaObject.luaO_nilobject;
				}
		}
	}

	export function luaH_set(L: LuaState.lua_State, t: LuaObject.Table, key: LuaObject.TValue): LuaObject.TValue {
		const p = luaH_get(t, key);
		t.flags = 0;
		if (p !== LuaObject.luaO_nilobject) {
			return p; // (LuaObject.TValue)p
		}
		else {
			if (LuaObject.ttisnil(key)) {
				LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("table index is nil"));
			}
			else if (LuaObject.ttisnumber(key) && LuaConf.luai_numisnan(LuaObject.nvalue(key))) {
				LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("table index is NaN"));
			}
			return newkey(L, t, key);
		}
	}

	export function luaH_setnum(L: LuaState.lua_State, t: LuaObject.Table, key: number): LuaObject.TValue {
		const p = luaH_getnum(t, key);
		if (p !== LuaObject.luaO_nilobject) {
			return p; // (LuaObject.TValue)p
		}
		else {
			const k = new LuaObject.TValue();
			LuaObject.setnvalue(k, LuaLimits.cast_num(key));
			return newkey(L, t, k);
		}
	}

	export function luaH_setstr(L: LuaState.lua_State, t: LuaObject.Table, key: LuaObject.TString): LuaObject.TValue {
		const p = luaH_getstr(t, key);
		if (p !== LuaObject.luaO_nilobject) {
			return p; // (LuaObject.TValue)p
		}
		else {
			const k = new LuaObject.TValue();
			LuaObject.setsvalue(L, k, key);
			return newkey(L, t, k);
		}
	}

	export function unbound_search(t: LuaObject.Table, j: number): number { //uint
		let i = j; // i is zero or a present index - uint
		j++;
		// find `i' and `j' such that i is present and j is not
		while (!LuaObject.ttisnil(luaH_getnum(t, Conv.toInt(j)))) {
			i = j;
			j *= 2;
			if (j > LuaLimits.MAX_INT) { //uint
				// overflow?
				// table was built with bad purposes: resort to linear search
				i = 1;
				while (!LuaObject.ttisnil(luaH_getnum(t, Conv.toInt(i)))) {
					i++;
				}
				return Conv.toInt(i - 1);
			}
		}
		// now do a binary search between them
		while (j - i > 1) {
			const m = Conv.toInt((i + j) / 2); //uint
			if (LuaObject.ttisnil(luaH_getnum(t, m))) {
				j = m;
			}
			else {
				i = m;
			}
		}
		return Conv.toInt(i);
	}

	// ** Try to find a boundary in table `t'. A `boundary' is an integer index
	// ** such that t[i] is non-nil and t[i+1] is nil (and 0 if t[1] is nil).
	export function luaH_getn(t: LuaObject.Table): number {
		let j = Conv.toInt(t.sizearray); //uint - uint
		if (j > 0 && LuaObject.ttisnil(t.array[j - 1])) {
			// there is a boundary in the array part: (binary) search for it
			let i = 0; //uint
			while (j - i > 1) {
				const m = Conv.toInt((i + j) / 2); //uint
				if (LuaObject.ttisnil(t.array[m - 1])) {
					j = m;
				}
				else {
					i = m;
				}
			}
			return Conv.toInt(i);
		}
		// else must find a boundary in hash part
		else if (LuaObject.Node.isEqual(t.node[0], dummynode)) { // hash part is empty?
			return Conv.toInt(j); // that is easy...
		}
		else {
			return unbound_search(t, j);
		}
	}

	///#if defined(LUA_DEBUG)

	//Node *luaH_mainposition (const Table *t, const TValue *key) {
	//  return mainposition(t, key);
	//}

	//int luaH_isdummy (Node *n) { return n == dummynode; }

	///#endif
}
