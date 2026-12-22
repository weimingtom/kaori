# kaori
[WIP] KopiLua (Kuuko / KuukoBack / Kurumi) typescript port, by DeepSeek V4.1 Flash

## How to run
* node --version   
v24.15.0   
* npm --version   
11.12.1   
* npm install
* npm run build
* npm test
* node tools/run-lua.cjs   
return 1, 2   
return "hello"   
print(1)   

# kurumi Lua 5.1 — TypeScript port

This directory is a TypeScript port of the Java sources in `../java/src/kurumi/`.
All 42 Java files have a corresponding file under `src/kurumi/` (plus a few
support files introduced by the port).

## Layout

```
ts/
  src/kurumi/          # the port (one .ts file per Java file, plus helpers)
    GC.ts              # shared GC base classes (breaks the Java inheritance cycle)
    Conv.ts            # char/byte/number conversion helpers
    Tools.ts           # port of Tools.java (C-style printf implementation)
    globals.d.ts       # minimal Node globals for the single-file build
  test/basic.lua       # smoke test script
  test/extended.lua    # broader library/VM tests
  test/smoke.cjs       # runs both scripts through LuaProgram.MainLua
  tools/build.mjs      # tsc + CommonJS export wrapper
  tools/run-lua.cjs    # stand-alone runner: node tools/run-lua.cjs [options] [script]
  dist/kurumi.js       # generated bundle
```

## Build and test

Requires Node.js (tested with Node 24) and the local TypeScript dev dependency.

```
cd ts
npm install        # only if node_modules is not present
npm run typecheck  # tsc --noEmit
npm run build      # emits dist/kurumi.js
npm test           # build + run the Lua test scripts
npm run lua -- path/to/script.lua
```

`dist/kurumi.js` is a CommonJS bundle exposing the namespaces, so it can also be
required directly:

```js
const { LuaProgram } = require("./dist/kurumi");
LuaProgram.MainLua(["script.lua"]);
```

## Porting approach

- Each Java top-level class becomes a global TypeScript `namespace` (with
  `export`ed members), matching the original `LuaState.lua_State`,
  `CLib.CharPtr`, etc. qualified names. `ClassType`, `StreamProxy` and
  `DateTimeProxy` remain classes because they are instantiated.
- The sources are compiled together with `"module": "none"` and `outFile`; there
  are no top-level imports or exports in the generated source files.
- Java's circular inheritance between `LuaObject.GCheader` and
  `LuaState.GCObject` cannot be expressed with JavaScript classes. The shared
  base classes live in `GC.ts`; `LuaObject` re-exports `ArrayElement`,
  `CommonHeader`, `GCheader`, and `LuaState` re-exports `GCObject`, so the
  original names still resolve.
- Java `char` is a numeric UTF-16 code unit: `char` maps to `number`, `char[]`
  to `number[]`, and Java `String` to a JavaScript string. `Conv.ts` provides
  the bridge. Java `byte` is also numeric; `Conv.toByte` gives Java's signed
  byte result where it is needed.
- Boxed numerics, Java-only casts, collections used by enum scaffolding, and
  `final`/`synchronized`/`@Override` are removed. Java interfaces used as
  delegates keep the `exec` method shape.
- Constructor and method overloads are merged or given overload signatures.
  Methods that write through `Object...` arguments (`CLib.parse_scanf`,
  `CLib.fscanf`) take a plain array parameter.

## Behavioural notes / deliberate fixes

The Java code is a C-derived port and contains a number of Java-specific
translation bugs. Most logic is preserved verbatim, but the following were
corrected so the TypeScript VM behaves like Lua 5.1:

- **Node I/O** (`StreamProxy.ts`): Node `fs` replaces `RandomAccessFile`.
  File modes, `seek`, `close`, pushback and temporary files work; the Java
  version had a broken `write`, `seek` and `close` path.
- **EOF handling**: `CLib.fgets` stops at EOF and NUL-terminates (the Java loop
  could grow the buffer forever against Node's auto-growing arrays);
  `CLib.fread` guards negative sizes; `LuaIOLib` reads `"*a"` with the intended
  unsigned maximum length.
- **`io.read("*n")`**: `CLib.fscanf("%lf")` now scans from the supplied stream
  instead of reading stdin, and the token reader leaves trailing separators for
  the next read.
- **Unsigned bytes**: decimal escapes in the lexer accept 0–255, `string.char`
  accepts 0–255, `string.byte` returns 0–255, and pattern/bracket classes use
  unsigned bytes (the Java port used signed `Byte.MAX_VALUE`/`(byte)` values).
- **Byte-level output and errors**: `print`/`io.write`/`fprintf` write raw bytes
  instead of re-encoding them as UTF-8; `StreamProxy` records write failures so
  writing to an input-only or closed file returns `nil, message, errno` as Lua
  expects.
- **C-locale character classes**: `CLib.isalpha`/`isdigit`/`islower`/`isupper`/
  `tolower`/`toupper` use the C locale (ASCII) so bytes ≥ 128 are not silently
  treated as letters/identifiers; `os.setlocale` supports the `"C"` locale and
  `os.setlocale()` returns it.
- **GC/stack traversal**: the `CallInfo` walk in `LuaGC.traversestack` stops at
  `L->ci` without dereferencing the next array slot (JS arrays do not have C's
  one-past pointer).
- **Debug library**: `debug.gethook` returns `nil` for no hook, the Lua hook
  function for internal hooks, and `"external hook"` for non-Lua hooks, matching
  Lua 5.1.
- **`setvbuf`**: accepted as a no-op (Node handles buffering); note that stdio's
  buffering timing is not emulated.
- **`luaL_opt`**: restored the C semantics `lua_isnoneornil(L, n) ? d : f(L, n)`
  (the Java version tested the default value as a stack index).
- **`table.sort`**: the partition loop's `j_ref` is initialized from `j`, not
  `i`; sorting arrays longer than three elements now works.
- **C math functions**: `CLib.fmod`, `modf` and `frexp` use C semantics instead
  of floor/truncation quirks; `CLib.HUGE_VAL` is `Infinity`, so `math.huge` is
  infinite as in standard Lua.
- **Number formatting**: `tostring` and `string.format` use `%.14g`
  (`Tools.cFormat`), matching Lua 5.1. The Java `Tools.sprintf` special-casing
  for `java.util.Formatter` was removed from `sprintf`; `cFormat` implements the
  C `%g/%f/%e/%d/%u/%o/%x/%c/%s/%p/%q` formats used here, including fixed-point
  expansion for large values.
- **`os` library**: `os.time` returns integer seconds and the date table's year
  is not shifted by 1900; `os.difftime` returns seconds; `os.rename` reports
  success correctly; `os.date` honors its optional timestamp argument and
  implements the common C-locale `strftime` conversions (the Java version only
  handled `"*t"` and threw for everything else).
- **Bytecode dump/load**: `ClassType.ObjToBytes`/`bytesToObj`/`ToArray` and the
  missing `TYPE_DOUBLE` size are implemented, and `LuaStrLib.writer` appends the
  pointer's bytes directly. `string.dump`, `loadstring` of dumped functions and
  `luac` file generation now work.
- **`luac` argument handling**: the remaining arguments are sliced from the
  first non-option; the Java code copied the wrong range.
- `math.random` uses a local implementation of Java's `java.util.Random`
  algorithm (BigInt state), so seeded sequences are deterministic.

## Known limitations inherited from the Java port

- Dynamic C libraries are disabled (`package.loadlib` reports the Java port's
  `DLMSG` stub), and `os.execute` is a stub returning 0.
- `io.popen`/`io.pclose` report the original "not supported" paths.
- `DateTimeProxy` is UTC/GMT only; `os.date` does not implement local time zones
  or non-C locales.
- stdio buffering modes (`setvbuf("full")` etc.) are accepted but writes are not
  delayed; this differs from C stdio's flush timing.
- JavaScript numbers are doubles. Bitwise operations use 32-bit JS semantics and
  `Conv` helpers cover the explicit casts, but Java `long`/`int` overflow and
  values beyond 2^53 are not exact 64-bit arithmetic.
- Extremely large string lengths are not rejected with a Lua memory error the
  way the C implementation's allocator would.
- A few methods that were already stubs in Java (mostly `ClassType`'s
  `*_csharp` helpers) remain stubs.

## Tests

`test/basic.lua` covers core language features (arithmetic, tables, closures,
metatables, strings/patterns, table/math libraries, coroutines, load, pcall).
`test/extended.lua` adds binary strings, lexer escapes, larger sorts, full
pattern/format cases, numeric edge cases, file I/O (write/read/seek/numbers/
lines/type), `os` (time/date/rename/remove), `require`, `debug`, GC, coroutines,
`load`/`loadfile`, `string.dump`/binary chunks, upvalues, varargs and tail calls.
Run both with `npm test`.

The port was also spot-checked with the official Lua 5.1 test scripts under
`-e "_U=true"`: `strings`, `literals`, `math`, `sort`, `vararg`, `closure`,
`events`, `locals`, `constructs`, `code`, `nextvar`, `errors`, `calls`, `gc`,
`db`, `pm`, `verybig`, `attrib` and `api` complete successfully. `files.lua`
gets as far as the stdio-buffering test (which expects `setvbuf("full")` to
defer writes); its remaining checks cover that buffering behavior. `main.lua`
spawns the stand-alone `lua` executable through `os.execute`, which is a stub
from the Java source, and `big.lua` expects a string-length memory error from
the C allocator. These are listed under known limitations rather than silently
patched.
