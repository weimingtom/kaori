// Java LuaProgram.java
namespace LuaProgram {
	let globalL: LuaState.lua_State = null;

	let progname: CLib.CharPtr = CLib.CharPtr.toCharPtr(LuaConf.LUA_PROGNAME);

	function lstop(L: LuaState.lua_State, ar: Lua.lua_Debug): void {
		LuaDebug.lua_sethook(L, null, 0, 0);
		LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("interrupted!"));
	}

	export class lstop_delegate implements Lua.lua_Hook {
		public exec(L: LuaState.lua_State, ar: Lua.lua_Debug): void {
			lstop(L, ar);
		}
	}

	function laction(i: number): void {
		LuaDebug.lua_sethook(globalL, new lstop_delegate(), Lua.LUA_MASKCALL | Lua.LUA_MASKRET | Lua.LUA_MASKCOUNT, 1);
	}

	function print_usage(): void {
		StreamProxy.ErrorWrite("usage: " + progname.toString() + " [options] [script [args]].\n" + "Available options are:\n" + "  -e stat  execute string " + LuaConf.LUA_QL("stat").toString() + "\n" + "  -l name  require library " + LuaConf.LUA_QL("name").toString() + "\n" + "  -i       enter interactive mode after executing " + LuaConf.LUA_QL("script").toString() + "\n" + "  -v       show version information\n" + "  --       stop handling options\n" + "  -        execute stdin and stop handling options\n");
	}

	function l_message(pname: CLib.CharPtr, msg: CLib.CharPtr): void {
		if (CLib.CharPtr.isNotEqual(pname, null)) {
			CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s: "), pname);
		}
		CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s\n"), msg);
		CLib.fflush(CLib.stderr);
	}

	function report(L: LuaState.lua_State, status: number): number {
		if ((status !== 0) && !Lua.lua_isnil(L, -1)) {
			let msg = Lua.lua_tostring(L, -1);
			if (CLib.CharPtr.isEqual(msg, null)) {
				msg = CLib.CharPtr.toCharPtr("(error object is not a string)");
			}
			l_message(progname, msg);
			Lua.lua_pop(L, 1);
		}
		return status;
	}

	function traceback(L: LuaState.lua_State): number {
		if (LuaAPI.lua_isstring(L, 1) === 0) { // 'message' not a string?
			return 1; // keep it intact
		}
		LuaAPI.lua_getfield(L, Lua.LUA_GLOBALSINDEX, CLib.CharPtr.toCharPtr("debug"));
		if (!Lua.lua_istable(L, -1)) {
			Lua.lua_pop(L, 1);
			return 1;
		}
		LuaAPI.lua_getfield(L, -1, CLib.CharPtr.toCharPtr("traceback"));
		if (!Lua.lua_isfunction(L, -1)) {
			Lua.lua_pop(L, 2);
			return 1;
		}
		LuaAPI.lua_pushvalue(L, 1); // pass error message
		LuaAPI.lua_pushinteger(L, 2); // skip this function and traceback
		LuaAPI.lua_call(L, 2, 1); // call debug.traceback
		return 1;
	}

	function docall(L: LuaState.lua_State, narg: number, clear: number): number {
		let status: number;
		const base_ = LuaAPI.lua_gettop(L) - narg; // function index
		Lua.lua_pushcfunction(L, new traceback_delegate()); // push traceback function
		LuaAPI.lua_insert(L, base_); // put it under chunk and args
		status = LuaAPI.lua_pcall(L, narg, ((clear !== 0) ? 0 : Lua.LUA_MULTRET), base_);
		LuaAPI.lua_remove(L, base_); // remove traceback function
		if (status !== 0) {
			LuaAPI.lua_gc(L, Lua.LUA_GCCOLLECT, 0);
		}
		return status;
	}

	function print_version(): void {
		l_message(null, CLib.CharPtr.toCharPtr(Lua.LUA_RELEASE + "  " + Lua.LUA_COPYRIGHT));
	}

	function getargs(L: LuaState.lua_State, argv: string[], n: number): number {
		let i: number;
		const argc = argv.length; // count total number of arguments
		const narg = argc - (n + 1); // number of arguments to the script
		LuaAuxLib.luaL_checkstack(L, narg + 3, CLib.CharPtr.toCharPtr("too many arguments to script"));
		for (i = n + 1; i < argc; i++) {
			LuaAPI.lua_pushstring(L, CLib.CharPtr.toCharPtr(argv[i]));
		}
		LuaAPI.lua_createtable(L, narg, n + 1);
		for (i = 0; i < argc; i++) {
			LuaAPI.lua_pushstring(L, CLib.CharPtr.toCharPtr(argv[i]));
			LuaAPI.lua_rawseti(L, -2, i - n);
		}
		return narg;
	}

	function dofile(L: LuaState.lua_State, name: CLib.CharPtr): number {
		const status = (LuaAuxLib.luaL_loadfile(L, name) !== 0) || (docall(L, 0, 1) !== 0) ? 1 : 0;
		return report(L, status);
	}

	function dostring(L: LuaState.lua_State, s: CLib.CharPtr, name: CLib.CharPtr): number {
		const status = (LuaAuxLib.luaL_loadbuffer(L, s, CLib.strlen(s), name) !== 0) || (docall(L, 0, 1) !== 0) ? 1 : 0;
		return report(L, status);
	}

	function dolibrary(L: LuaState.lua_State, name: CLib.CharPtr): number {
		Lua.lua_getglobal(L, CLib.CharPtr.toCharPtr("require"));
		LuaAPI.lua_pushstring(L, name);
		return report(L, docall(L, 1, 1));
	}

	function get_prompt(L: LuaState.lua_State, firstline: number): CLib.CharPtr {
		let p: CLib.CharPtr;
		LuaAPI.lua_getfield(L, Lua.LUA_GLOBALSINDEX, (firstline !== 0) ? CLib.CharPtr.toCharPtr("_PROMPT") : CLib.CharPtr.toCharPtr("_PROMPT2"));
		p = Lua.lua_tostring(L, -1);
		if (CLib.CharPtr.isEqual(p, null)) {
			p = ((firstline !== 0) ? CLib.CharPtr.toCharPtr(LuaConf.LUA_PROMPT) : CLib.CharPtr.toCharPtr(LuaConf.LUA_PROMPT2));
		}
		Lua.lua_pop(L, 1); // remove global
		return p;
	}

	function incomplete(L: LuaState.lua_State, status: number): number {
		if (status === Lua.LUA_ERRSYNTAX) {
			const lmsg = [0]; //uint
			const msg = LuaAPI.lua_tolstring(L, -1, lmsg); //out
			const tp = CLib.CharPtr.plus(msg, lmsg[0] - (CLib.strlen(LuaConf.LUA_QL("<eof>"))));
			if (CLib.CharPtr.isEqual(CLib.strstr(msg, LuaConf.LUA_QL("<eof>")), tp)) {
				Lua.lua_pop(L, 1);
				return 1;
			}
		}
		return 0; // else...
	}

	function pushline(L: LuaState.lua_State, firstline: number): number {
		const buffer = CLib.CharPtr.toCharPtr(Conv.newChars(LuaConf.LUA_MAXINPUT));
		const b = new CLib.CharPtr(buffer);
		const prmt = get_prompt(L, firstline);
		if (!LuaConf.lua_readline(L, b, prmt)) {
			return 0; // no input
		}
		const l = CLib.strlen(b);
		if (l > 0 && b.get(l - 1) === 10 /* '\n' */) { // line ends with newline?
			b.set(l - 1, 0); // remove it
		}
		if ((firstline !== 0) && (b.get(0) === 61 /* '=' */)) { // first line starts with `=' ?
			LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("return %s"), CLib.CharPtr.plus(b, 1)); // change it to `return'
		}
		else {
			LuaAPI.lua_pushstring(L, b);
		}
		LuaConf.lua_freeline(L, b);
		return 1;
	}

	function loadline(L: LuaState.lua_State): number {
		let status: number;
		LuaAPI.lua_settop(L, 0);
		if (pushline(L, 1) === 0) {
			return -1; // no input
		}
		for (;;) {
			// repeat until gets a complete line
			status = LuaAuxLib.luaL_loadbuffer(L, Lua.lua_tostring(L, 1), Lua.lua_strlen(L, 1), CLib.CharPtr.toCharPtr("=stdin"));
			if (incomplete(L, status) === 0) {
				break; // cannot try to add lines?
			}
			if (pushline(L, 0) === 0) { // no more input?
				return -1;
			}
			Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("\n")); // add a new line...
			LuaAPI.lua_insert(L, -2); //...between the two lines
			LuaAPI.lua_concat(L, 3); // join them
		}
		LuaConf.lua_saveline(L, 1);
		LuaAPI.lua_remove(L, 1); // remove line
		return status;
	}

	function dotty(L: LuaState.lua_State): void {
		let status: number;
		const oldprogname = progname;
		progname = null;
		while ((status = loadline(L)) !== -1) {
			if (status === 0) {
				status = docall(L, 0, 0);
			}
			report(L, status);
			if (status === 0 && LuaAPI.lua_gettop(L) > 0) {
				// any result to print?
				Lua.lua_getglobal(L, CLib.CharPtr.toCharPtr("print"));
				LuaAPI.lua_insert(L, 1);
				if (LuaAPI.lua_pcall(L, LuaAPI.lua_gettop(L) - 1, 0, 0) !== 0) {
					l_message(progname, LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("error calling " + LuaConf.LUA_QL("print").toString() + " (%s)"), Lua.lua_tostring(L, -1)));
				}
			}
		}
		LuaAPI.lua_settop(L, 0); // clear stack
		CLib.fputs(CLib.CharPtr.toCharPtr("\n"), CLib.stdout);
		CLib.fflush(CLib.stdout);
		progname = oldprogname;
	}

	function handle_script(L: LuaState.lua_State, argv: string[], n: number): number {
		let status: number;
		let fname: CLib.CharPtr;
		const narg = getargs(L, argv, n); // collect arguments
		Lua.lua_setglobal(L, CLib.CharPtr.toCharPtr("arg"));
		fname = CLib.CharPtr.toCharPtr(argv[n]);
		if (CLib.strcmp(fname, CLib.CharPtr.toCharPtr("-")) === 0 && CLib.strcmp(CLib.CharPtr.toCharPtr(argv[n - 1]), CLib.CharPtr.toCharPtr("--")) !== 0) {
			fname = null; // stdin
		}
		status = LuaAuxLib.luaL_loadfile(L, fname);
		LuaAPI.lua_insert(L, -(narg + 1));
		if (status === 0) {
			status = docall(L, narg, 0);
		}
		else {
			Lua.lua_pop(L, narg);
		}
		return report(L, status);
	}

	function collectargs(argv: string[], pi: number[], pv: number[], pe: number[]): number {
		let i: number;
		for (i = 1; i < argv.length; i++) {
			if (Conv.charAt(argv[i], 0) !== 45 /* '-' */) { // not an option?
				return i;
			}
			const ch = Conv.charAt(argv[i], 1);
			switch (ch) {
				case 45 /* '-' */: {
					if (argv[i].length !== 2) {
						return -1;
					}
					return (i + 1) >= argv.length ? i + 1 : 0;
				}
				case 0: {
					return i;
				}
				case 105 /* 'i' */: {
					if (argv[i].length !== 2) {
						return -1;
					}
					pi[0] = 1;
					if (argv[i].length !== 2) {
						return -1;
					}
					pv[0] = 1;
					break;
				}
				case 118 /* 'v' */: {
					if (argv[i].length !== 2) {
						return -1;
					}
					pv[0] = 1;
					break;
				}
				case 101 /* 'e' */: {
					pe[0] = 1;
					if (argv[i].length === 2) {
						i++;
						if (argv[i] == null) {
							return -1;
						}
					}
					break;
				}
				case 108 /* 'l' */: {
					if (argv[i].length === 2) {
						i++;
						if (i >= argv.length) {
							return -1;
						}
					}
					break;
				}
				default: {
					return -1; // invalid option
				}
			}
		}
		return 0;
	}

	function runargs(L: LuaState.lua_State, argv: string[], n: number): number {
		for (let i = 1; i < n; i++) {
			if (argv[i] == null) {
				continue;
			}
			LuaLimits.lua_assert(Conv.charAt(argv[i], 0) === 45 /* '-' */);
			const ch = Conv.charAt(argv[i], 1);
			switch (ch) {
				case 101 /* 'e' */: {
					let chunk = argv[i].substring(2);
					if (chunk === "") {
						chunk = argv[++i];
					}
					LuaLimits.lua_assert(chunk != null);
					if (dostring(L, CLib.CharPtr.toCharPtr(chunk), CLib.CharPtr.toCharPtr("=(command line)")) !== 0) {
						return 1;
					}
					break;
				}
				case 108 /* 'l' */: {
					let filename = argv[i].substring(2);
					if (filename === "") {
						filename = argv[++i];
					}
					LuaLimits.lua_assert(filename != null);
					if (dolibrary(L, CLib.CharPtr.toCharPtr(filename)) !== 0) {
						return 1; // stop if file fails
					}
					break;
				}
				default: {
					break;
				}
			}
		}
		return 0;
	}

	function handle_luainit(L: LuaState.lua_State): number {
		const init = CLib.getenv(CLib.CharPtr.toCharPtr(LuaConf.LUA_INIT));
		if (CLib.CharPtr.isEqual(init, null)) {
			return 0; // status OK
		}
		else if (init.get(0) === 64 /* '@' */) {
			return dofile(L, CLib.CharPtr.plus(init, 1));
		}
		else {
			return dostring(L, init, CLib.CharPtr.toCharPtr("=" + LuaConf.LUA_INIT));
		}
	}

	export class SmainLua {
		argc: number = 0;
		argv: string[] = null;
		status: number = 0;
	}

	function pmain(L: LuaState.lua_State): number {
		const s = LuaAPI.lua_touserdata(L, 1) as SmainLua;
		const argv = s.argv;
		let script: number;
		const has_i = [0];
		const has_v = [0];
		const has_e = [0];
		has_i[0] = 0;
		has_v[0] = 0;
		has_e[0] = 0;
		globalL = L;
		if ((argv.length > 0) && (argv[0] !== "")) {
			progname = CLib.CharPtr.toCharPtr(argv[0]);
		}
		LuaAPI.lua_gc(L, Lua.LUA_GCSTOP, 0); // stop collector during initialization
		LuaInit.luaL_openlibs(L); // open libraries
		LuaAPI.lua_gc(L, Lua.LUA_GCRESTART, 0);
		s.status = handle_luainit(L);
		if (s.status !== 0) {
			return 0;
		}
		script = collectargs(argv, has_i, has_v, has_e);
		if (script < 0) {
			// invalid args?
			print_usage();
			s.status = 1;
			return 0;
		}
		if (has_v[0] !== 0) {
			print_version();
		}
		s.status = runargs(L, argv, (script > 0) ? script : s.argc);
		if (s.status !== 0) {
			return 0;
		}
		if (script !== 0) {
			s.status = handle_script(L, argv, script);
		}
		if (s.status !== 0) {
			return 0;
		}
		if (has_i[0] !== 0) {
			dotty(L);
		}
		else if ((script === 0) && (has_e[0] === 0) && (has_v[0] === 0)) {
			if (LuaConf.lua_stdin_is_tty() !== 0) {
				print_version();
				dotty(L);
			}
			else {
				dofile(L, null); // executes stdin as a file
			}
		}
		return 0;
	}

	export class pmain_delegate implements Lua.lua_CFunction {
		public exec(L: LuaState.lua_State): number {
			return pmain(L);
		}
	}

	export class traceback_delegate implements Lua.lua_CFunction {
		public exec(L: LuaState.lua_State): number {
			return traceback(L);
		}
	}

	export function MainLua(args: string[]): number {
		// prepend the exe name to the arg list as it's done in C
		// so that we don't have to change any of the args indexing
		// code above
		const inargs = args || [];
		const newargs = new Array<string>(inargs.length + 1).fill(null);
		newargs[0] = "lua";
		for (let idx = 0; idx < inargs.length; idx++) {
			newargs[idx + 1] = inargs[idx];
		}
		args = newargs;

		const s = new SmainLua();
		const L = Lua.lua_open(); // create state
		if (L == null) {
			l_message(CLib.CharPtr.toCharPtr(args[0]), CLib.CharPtr.toCharPtr("cannot create state: not enough memory"));
			return CLib.EXIT_FAILURE;
		}
		s.argc = args.length;
		s.argv = args;
		const status = LuaAPI.lua_cpcall(L, new pmain_delegate(), s);
		report(L, status);
		LuaState.lua_close(L);
		return (status !== 0) || (s.status !== 0) ? CLib.EXIT_FAILURE : CLib.EXIT_SUCCESS;
	}
}
