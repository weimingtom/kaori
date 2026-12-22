// Java LuacProgram.java
namespace LuacProgram {
	const PROGNAME = CLib.CharPtr.toCharPtr("luac"); // default program name
	const OUTPUT = CLib.CharPtr.toCharPtr(PROGNAME + ".out"); // default output file

	let listing = 0; // list bytecodes?
	let dumping = 1; // dump bytecodes?
	let stripping = 0; // strip debug information?
	const Output = OUTPUT; // default output file name
	let output = Output; // actual output file name
	let progname = PROGNAME; // actual program name

	function fatal(message: CLib.CharPtr): void {
		CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s: %s\n"), progname, message);
		process.exit(CLib.EXIT_FAILURE);
	}

	function cannot(what: CLib.CharPtr): void {
		CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s: cannot %s %s: %s\n"), progname, what, output, CLib.strerror(CLib.errno()));
		process.exit(CLib.EXIT_FAILURE);
	}

	function usage(message: CLib.CharPtr): void {
		if (message.get(0) === 45 /* '-' */) {
			CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s: unrecognized option " + LuaConf.getLUA_QS().toString() + "\n"), progname, message);
		}
		else {
			CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s: %s\n"), progname, message);
		}
		CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("usage: %s [options] [filenames].\n" + "Available options are:\n" + "  -        process stdin\n" + "  -l       list\n" + "  -o name  output to file " + LuaConf.LUA_QL("name").toString() + " (default is \"%s\")\n" + "  -p       parse only\n" + "  -s       strip debug information\n" + "  -v       show version information\n" + "  --       stop handling options\n"), progname, Output);
		process.exit(CLib.EXIT_FAILURE);
	}

	function doargs(argc: number, argv: string[]): number {
		let i: number;
		let version = 0;
		if ((argv.length > 0) && (argv[0] !== "")) {
			progname = CLib.CharPtr.toCharPtr(argv[0]);
		}
		for (i = 1; i < argc; i++) {
			if (Conv.charAt(argv[i], 0) !== 45 /* '-' */) { // end of options; keep it
				break;
			}
			else if (CLib.strcmp(CLib.CharPtr.toCharPtr(argv[i]), CLib.CharPtr.toCharPtr("--")) === 0) { // end of options; skip it
				++i;
				if (version !== 0) {
					++version;
				}
				break;
			}
			else if (CLib.strcmp(CLib.CharPtr.toCharPtr(argv[i]), CLib.CharPtr.toCharPtr("-")) === 0) { // end of options; use stdin
				break;
			}
			else if (CLib.strcmp(CLib.CharPtr.toCharPtr(argv[i]), CLib.CharPtr.toCharPtr("-l")) === 0) { // list
				++listing;
			}
			else if (CLib.strcmp(CLib.CharPtr.toCharPtr(argv[i]), CLib.CharPtr.toCharPtr("-o")) === 0) { // output file
				output = CLib.CharPtr.toCharPtr(argv[++i]);
				if (CLib.CharPtr.isEqual(output, null) || (output.get(0) === 0)) {
					usage(CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("-o").toString() + " needs argument"));
				}
				if (CLib.strcmp(CLib.CharPtr.toCharPtr(argv[i]), CLib.CharPtr.toCharPtr("-")) === 0) {
					output = null;
				}
			}
			else if (CLib.strcmp(CLib.CharPtr.toCharPtr(argv[i]), CLib.CharPtr.toCharPtr("-p")) === 0) { // parse only
				dumping = 0;
			}
			else if (CLib.strcmp(CLib.CharPtr.toCharPtr(argv[i]), CLib.CharPtr.toCharPtr("-s")) === 0) { // strip debug information
				stripping = 1;
			}
			else if (CLib.strcmp(CLib.CharPtr.toCharPtr(argv[i]), CLib.CharPtr.toCharPtr("-v")) === 0) { // show version
				++version;
			}
			else { // unknown option
				usage(CLib.CharPtr.toCharPtr(argv[i]));
			}
		}
		if (i === argc && ((listing !== 0) || (dumping === 0))) {
			dumping = 0;
			argv[--i] = Output.toString();
		}
		if (version !== 0) {
			CLib.printf(CLib.CharPtr.toCharPtr("%s  %s\n"), Lua.LUA_RELEASE, Lua.LUA_COPYRIGHT);
			if (version === argc - 1) {
				process.exit(CLib.EXIT_SUCCESS);
			}
		}
		return i;
	}

	function toproto(L: LuaState.lua_State, i: number): LuaObject.Proto {
		return LuaObject.clvalue(LuaObject.TValue.plus(L.top, i)).l.p;
	}

	function combine(L: LuaState.lua_State, n: number): LuaObject.Proto {
		if (n === 1) {
			return toproto(L, -1);
		}
		else {
			let pc: number;
			const f = LuaFunc.luaF_newproto(L);
			LuaObject.setptvalue2s(L, L.top, f);
			LuaDo.incr_top(L);
			f.source = LuaString.luaS_newliteral(L, CLib.CharPtr.toCharPtr("=(" + PROGNAME.toString() + ")"));
			f.maxstacksize = 1;
			pc = 2 * n + 1;
			f.code = LuaMem.luaM_newvector_long(L, pc, new ClassType(ClassType.TYPE_LONG));
			f.sizecode = pc;
			f.p = LuaMem.luaM_newvector_Proto(L, n, new ClassType(ClassType.TYPE_PROTO));
			f.sizep = n;
			pc = 0;
			for (let i = 0; i < n; i++) {
				f.p[i] = toproto(L, i - n - 1);
				f.code[pc++] = Conv.toLong(LuaOpCodes.CREATE_ABx(LuaOpCodes.OpCode.OP_CLOSURE, 0, i)); //uint
				f.code[pc++] = Conv.toLong(LuaOpCodes.CREATE_ABC(LuaOpCodes.OpCode.OP_CALL, 0, 1, 1)); //uint
			}
			f.code[pc++] = Conv.toLong(LuaOpCodes.CREATE_ABC(LuaOpCodes.OpCode.OP_RETURN, 0, 1, 0)); //uint
			return f;
		}
	}

	function writer(L: LuaState.lua_State, p: CLib.CharPtr, size: number, u: any): number {
		return ((CLib.fwrite(p, Conv.toInt(size), 1, (u as StreamProxy)) !== 1) && (size !== 0)) ? 1 : 0;
	}

	export class writer_delegate implements Lua.lua_Writer {
		public exec(L: LuaState.lua_State, p: CLib.CharPtr, sz: number, ud: any): number {
			return writer(L, p, sz, ud);
		}
	}

	export class SmainLuac {
		argc: number = 0;
		argv: string[] = null;
		status: number = 0;
	}

	function pmain(L: LuaState.lua_State): number {
		const s = LuaAPI.lua_touserdata(L, 1) as SmainLuac;
		const argc = s.argc;
		const argv = s.argv;
		let f: LuaObject.Proto;
		if (LuaAPI.lua_checkstack(L, argc) === 0) {
			fatal(CLib.CharPtr.toCharPtr("too many input files"));
		}
		for (let i = 0; i < argc; i++) {
			const filename = (CLib.strcmp(CLib.CharPtr.toCharPtr(argv[i]), CLib.CharPtr.toCharPtr("-")) === 0) ? null : CLib.CharPtr.toCharPtr(argv[i]);
			if (LuaAuxLib.luaL_loadfile(L, filename) !== 0) {
				fatal(Lua.lua_tostring(L, -1));
			}
		}
		f = combine(L, argc);
		if (listing !== 0) {
			LuaPrint.luaU_print(f, (listing > 1) ? 1 : 0);
		}
		if (dumping !== 0) {
			const D = (CLib.CharPtr.isEqual(output, null)) ? CLib.stdout : CLib.fopen(output, CLib.CharPtr.toCharPtr("wb"));
			if (D == null) {
				cannot(CLib.CharPtr.toCharPtr("open"));
			}
			LuaLimits.lua_lock(L);
			LuaDump.luaU_dump(L, f, new writer_delegate(), D, stripping);
			LuaLimits.lua_unlock(L);
			if (CLib.ferror(D) !== 0) {
				cannot(CLib.CharPtr.toCharPtr("write"));
			}
			if (CLib.fclose(D) !== 0) {
				cannot(CLib.CharPtr.toCharPtr("close"));
			}
		}
		return 0;
	}

	export function MainLuac(args: string[]): number {
		// prepend the exe name to the arg list as it's done in C
		// so that we don't have to change any of the args indexing
		// code above
		const inargs = args || [];
		const newargs = new Array<string>(inargs.length + 1).fill(null);
		newargs[0] = "luac";
		for (let idx = 0; idx < inargs.length; idx++) {
			newargs[idx + 1] = inargs[idx];
		}
		args = newargs;

		const s = new SmainLuac();
		let argc = args.length;
		const i = doargs(argc, args);
		// Drop the program name and the options: keep argv[i..].
		const newargs2 = newargs.slice(i);
		argc -= i;
		args = newargs2;
		if (argc <= 0) {
			usage(CLib.CharPtr.toCharPtr("no input files given"));
		}
		const L = Lua.lua_open();
		if (L == null) {
			fatal(CLib.CharPtr.toCharPtr("not enough memory for state"));
		}
		s.argc = argc;
		s.argv = args;
		if (LuaAPI.lua_cpcall(L, new pmain_delegate(), s) !== 0) {
			fatal(Lua.lua_tostring(L, -1));
		}
		LuaState.lua_close(L);
		return CLib.EXIT_SUCCESS;
	}

	export class pmain_delegate implements Lua.lua_CFunction {
		public exec(L: LuaState.lua_State): number {
			return pmain(L);
		}
	}
}
