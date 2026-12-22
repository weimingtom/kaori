// Shared garbage-collector object hierarchy.
//
// In the Java sources this hierarchy is split between LuaObject (CommonHeader,
// GCheader, ArrayElement) and LuaState (GCObject), and the two classes inherit
// from each other.  TypeScript/JavaScript evaluates class definitions eagerly,
// so such a cycle cannot be expressed.  The cycle is broken here by defining
// the shared base classes once; LuaObject re-exports CommonHeader/GCheader/
// ArrayElement and LuaState re-exports GCObject, keeping the original names.
var GC;
(function (GC) {
    class ArrayElement {
        set_index(index) { }
        set_array(array) { }
    }
    GC.ArrayElement = ArrayElement;
    class CommonHeader extends ArrayElement {
        constructor() {
            super(...arguments);
            this.next = null;
            this.tt = 0;
            this.marked = 0;
        }
    }
    GC.CommonHeader = CommonHeader;
    class GCheader extends CommonHeader {
    }
    GC.GCheader = GCheader;
    class GCObject extends GCheader {
        set_index(index) { }
        set_array(array) { }
        getGch() { return this; }
        getTs() { return this; }
        getU() { return this; }
        getCl() { return this; }
        getH() { return this; }
        getP() { return this; }
        getUv() { return this; }
        getTh() { return this; }
    }
    GC.GCObject = GCObject;
})(GC || (GC = {}));
// Conversion helpers introduced by the Java -> TypeScript port.
//
// Java `char` is a UTF-16 code unit (a number).  The port keeps that model:
// chars are numbers, char[] is number[], while Java String maps to the
// immutable JavaScript string.  These helpers are the bridge between the two.
var Conv;
(function (Conv) {
    /** Java: str.toCharArray() */
    function stringToChars(s) {
        const result = new Array(s.length);
        for (let i = 0; i < s.length; i++)
            result[i] = s.charCodeAt(i);
        return result;
    }
    Conv.stringToChars = stringToChars;
    /** Java: new String(chars) / new String(chars, offset, count) */
    function charsToString(chars, offset = 0, count) {
        if (chars == null)
            return "";
        if (count === undefined)
            count = chars.length - offset;
        if (count <= 0)
            return "";
        const parts = [];
        let result = "";
        for (let i = 0; i < count; i++) {
            parts.push(String.fromCharCode(chars[offset + i] & 0xffff));
            if (parts.length >= 4096) {
                result += parts.join("");
                parts.length = 0;
            }
        }
        if (parts.length > 0)
            result += parts.join("");
        return result;
    }
    Conv.charsToString = charsToString;
    /** Java: str.charAt(i) (returns a char, i.e. a UTF-16 code unit) */
    function charAt(s, i) {
        return s.charCodeAt(i);
    }
    Conv.charAt = charAt;
    /** Java: (char)x */
    function toChar(x) {
        return x & 0xffff;
    }
    Conv.toChar = toChar;
    /** Java: (byte)x */
    function toByte(x) {
        return (x << 24) >> 24;
    }
    Conv.toByte = toByte;
    /** Unsigned byte value (C's unsigned char), used by Lua's string library. */
    function toUByte(x) {
        return x & 0xff;
    }
    Conv.toUByte = toUByte;
    /** Java: (short)x */
    function toShort(x) {
        return (x << 16) >> 16;
    }
    Conv.toShort = toShort;
    /** Java: (int)x (truncation towards zero, 32-bit wrap-around) */
    function toInt(x) {
        return x | 0;
    }
    Conv.toInt = toInt;
    /** Java: (long)x (truncation towards zero; JavaScript has no 64-bit integers) */
    function toLong(x) {
        return Math.trunc(x);
    }
    Conv.toLong = toLong;
    /** new Array<T>(n).fill(value) helper for Java's null/zero-initialised arrays */
    function newArray(n, value) {
        return new Array(n).fill(value);
    }
    Conv.newArray = newArray;
    /** new char[n] (zero-initialised) */
    function newChars(n) {
        return new Array(n).fill(0);
    }
    Conv.newChars = newChars;
    /** new byte[n] / new int[n] / new long[n] */
    function newInts(n) {
        return new Array(n).fill(0);
    }
    Conv.newInts = newInts;
    /** Like Java's unsigned 32-bit value after masking. */
    function u32(x) {
        return x >>> 0;
    }
    Conv.u32 = u32;
})(Conv || (Conv = {}));
// Java Lua.java
var Lua;
(function (Lua) {
    Lua.LUA_VERSION = "Lua 5.1";
    Lua.LUA_RELEASE = "Lua 5.1.4";
    Lua.LUA_VERSION_NUM = 501;
    Lua.LUA_COPYRIGHT = "Copyright (C) 1994-2008 Lua.org, PUC-Rio";
    Lua.LUA_AUTHORS = "R. Ierusalimschy, L. H. de Figueiredo & W. Celes";
    // mark for precompiled code (`<esc>Lua')
    Lua.LUA_SIGNATURE = "\u001bLua";
    // option for multiple returns in `lua_pcall' and `lua_call'
    Lua.LUA_MULTRET = (-1);
    // pseudo-indices
    Lua.LUA_REGISTRYINDEX = (-10000);
    Lua.LUA_ENVIRONINDEX = (-10001);
    Lua.LUA_GLOBALSINDEX = (-10002);
    function lua_upvalueindex(i) {
        return Lua.LUA_GLOBALSINDEX - i;
    }
    Lua.lua_upvalueindex = lua_upvalueindex;
    // thread status; 0 is OK
    Lua.LUA_YIELD = 1;
    Lua.LUA_ERRRUN = 2;
    Lua.LUA_ERRSYNTAX = 3;
    Lua.LUA_ERRMEM = 4;
    Lua.LUA_ERRERR = 5;
    // basic types
    Lua.LUA_TNONE = -1;
    Lua.LUA_TNIL = 0;
    Lua.LUA_TBOOLEAN = 1;
    Lua.LUA_TLIGHTUSERDATA = 2;
    Lua.LUA_TNUMBER = 3;
    Lua.LUA_TSTRING = 4;
    Lua.LUA_TTABLE = 5;
    Lua.LUA_TFUNCTION = 6;
    Lua.LUA_TUSERDATA = 7;
    Lua.LUA_TTHREAD = 8;
    // minimum Lua stack available to a C function
    Lua.LUA_MINSTACK = 20;
    // garbage-collection function and options
    Lua.LUA_GCSTOP = 0;
    Lua.LUA_GCRESTART = 1;
    Lua.LUA_GCCOLLECT = 2;
    Lua.LUA_GCCOUNT = 3;
    Lua.LUA_GCCOUNTB = 4;
    Lua.LUA_GCSTEP = 5;
    Lua.LUA_GCSETPAUSE = 6;
    Lua.LUA_GCSETSTEPMUL = 7;
    // some useful macros
    function lua_pop(L, n) {
        LuaAPI.lua_settop(L, -(n) - 1);
    }
    Lua.lua_pop = lua_pop;
    function lua_newtable(L) {
        LuaAPI.lua_createtable(L, 0, 0);
    }
    Lua.lua_newtable = lua_newtable;
    function lua_register(L, n, f) {
        lua_pushcfunction(L, f);
        lua_setglobal(L, n);
    }
    Lua.lua_register = lua_register;
    function lua_pushcfunction(L, f) {
        LuaAPI.lua_pushcclosure(L, f, 0);
    }
    Lua.lua_pushcfunction = lua_pushcfunction;
    function lua_strlen(L, i) {
        return LuaAPI.lua_objlen(L, i);
    }
    Lua.lua_strlen = lua_strlen;
    function lua_isfunction(L, n) {
        return LuaAPI.lua_type(L, n) === Lua.LUA_TFUNCTION;
    }
    Lua.lua_isfunction = lua_isfunction;
    function lua_istable(L, n) {
        return LuaAPI.lua_type(L, n) === Lua.LUA_TTABLE;
    }
    Lua.lua_istable = lua_istable;
    function lua_islightuserdata(L, n) {
        return LuaAPI.lua_type(L, n) === Lua.LUA_TLIGHTUSERDATA;
    }
    Lua.lua_islightuserdata = lua_islightuserdata;
    function lua_isnil(L, n) {
        return LuaAPI.lua_type(L, n) === Lua.LUA_TNIL;
    }
    Lua.lua_isnil = lua_isnil;
    function lua_isboolean(L, n) {
        return LuaAPI.lua_type(L, n) === Lua.LUA_TBOOLEAN;
    }
    Lua.lua_isboolean = lua_isboolean;
    function lua_isthread(L, n) {
        return LuaAPI.lua_type(L, n) === Lua.LUA_TTHREAD;
    }
    Lua.lua_isthread = lua_isthread;
    function lua_isnone(L, n) {
        return LuaAPI.lua_type(L, n) === Lua.LUA_TNONE;
    }
    Lua.lua_isnone = lua_isnone;
    function lua_isnoneornil(L, n) {
        return LuaAPI.lua_type(L, Conv.toInt(n)) <= 0;
    }
    Lua.lua_isnoneornil = lua_isnoneornil;
    function lua_pushliteral(L, s) {
        //TODO: Implement use using lua_pushlstring instead of lua_pushstring
        //lua_pushlstring(L, "" s, (sizeof(s)/GetUnmanagedSize(typeof(char)))-1)
        LuaAPI.lua_pushstring(L, s);
    }
    Lua.lua_pushliteral = lua_pushliteral;
    function lua_setglobal(L, s) {
        LuaAPI.lua_setfield(L, Lua.LUA_GLOBALSINDEX, s);
    }
    Lua.lua_setglobal = lua_setglobal;
    function lua_getglobal(L, s) {
        LuaAPI.lua_getfield(L, Lua.LUA_GLOBALSINDEX, s);
    }
    Lua.lua_getglobal = lua_getglobal;
    function lua_tostring(L, i) {
        const blah = [0]; //uint
        return LuaAPI.lua_tolstring(L, i, blah);
    }
    Lua.lua_tostring = lua_tostring;
    ////#define lua_open()	luaL_newstate()
    function lua_open() {
        return LuaAuxLib.luaL_newstate();
    }
    Lua.lua_open = lua_open;
    ////#define lua_getregistry(L)	lua_pushvalue(L, LUA_REGISTRYINDEX)
    function lua_getregistry(L) {
        LuaAPI.lua_pushvalue(L, Lua.LUA_REGISTRYINDEX);
    }
    Lua.lua_getregistry = lua_getregistry;
    ////#define lua_getgccount(L)	lua_gc(L, LUA_GCCOUNT, 0)
    function lua_getgccount(L) {
        return LuaAPI.lua_gc(L, Lua.LUA_GCCOUNT, 0);
    }
    Lua.lua_getgccount = lua_getgccount;
    // Event codes
    Lua.LUA_HOOKCALL = 0;
    Lua.LUA_HOOKRET = 1;
    Lua.LUA_HOOKLINE = 2;
    Lua.LUA_HOOKCOUNT = 3;
    Lua.LUA_HOOKTAILRET = 4;
    // Event masks
    Lua.LUA_MASKCALL = (1 << Lua.LUA_HOOKCALL);
    Lua.LUA_MASKRET = (1 << Lua.LUA_HOOKRET);
    Lua.LUA_MASKLINE = (1 << Lua.LUA_HOOKLINE);
    Lua.LUA_MASKCOUNT = (1 << Lua.LUA_HOOKCOUNT);
    class lua_Debug {
        constructor() {
            this.event_ = 0;
            this.name = null; /* (n) */
            this.namewhat = null; /* (n) `global', `local', `field', `method' */
            this.what = null; /* (S) `Lua', `C', `main', `tail' */
            this.source = null; /* (S) */
            this.currentline = 0; /* (l) */
            this.nups = 0; /* (u) number of upvalues */
            this.linedefined = 0; /* (S) */
            this.lastlinedefined = 0; /* (S) */
            this.short_src = CLib.CharPtr.toCharPtr(Conv.newChars(LuaConf.LUA_IDSIZE)); /* (S) */
            /* private part */
            this.i_ci = 0; /* active function */
        }
    }
    Lua.lua_Debug = lua_Debug;
})(Lua || (Lua = {}));
// Java Tools.java: printf-style formatting used by the Lua core.
//
// Java delegated to java.util.Formatter (String.format).  The VM passes
// C-style formats (most importantly LuaConf.LUA_NUMBER_FMT = "%.14g"), so a
// small C-style formatter is implemented here instead.
var Tools;
(function (Tools) {
    function padNumeric(prefix, digits, width, flags) {
        const left = flags.indexOf("-") >= 0;
        const zero = flags.indexOf("0") >= 0 && !left;
        let body = digits;
        if (zero && prefix.length + body.length < width) {
            body = "0".repeat(width - prefix.length - body.length) + body;
        }
        let result = prefix + body;
        if (result.length < width) {
            if (left)
                result = result + " ".repeat(width - result.length);
            else
                result = " ".repeat(width - result.length) + result;
        }
        return result;
    }
    function padString(s, width, flags) {
        if (s.length >= width)
            return s;
        if (flags.indexOf("-") >= 0)
            return s + " ".repeat(width - s.length);
        return " ".repeat(width - s.length) + s;
    }
    function applyPrecisionInt(digits, precision) {
        if (precision < 0)
            return digits;
        if (precision === 0 && digits === "0")
            return "";
        if (digits.length < precision)
            return "0".repeat(precision - digits.length) + digits;
        return digits;
    }
    function formatUnsigned(value, radix, bits) {
        let big;
        try {
            big = BigInt(Math.trunc(value));
        }
        catch (e) {
            big = BigInt(0);
        }
        big = BigInt.asUintN(bits, big);
        return big.toString(radix);
    }
    function normalizeExponent(s) {
        const m = /^(.*)[eE]([+-]?)(\d+)$/.exec(s);
        if (!m)
            return s;
        const sign = m[2] === "-" ? "-" : "+";
        let exp = m[3];
        if (exp.length < 2)
            exp = "0" + exp;
        return m[1] + "e" + sign + exp;
    }
    function formatFixed(x, precision) {
        if (!isFinite(x))
            return String(x);
        if (Math.abs(x) < 1e21)
            return x.toFixed(precision);
        // JavaScript toFixed switches to exponential notation for |x| >= 1e21;
        // expand the exponential form so %f still produces a fixed-point string.
        const s = Math.abs(x).toExponential(precision);
        const ePos = s.indexOf("e");
        const mant = s.substring(0, ePos);
        const exp = parseInt(s.substring(ePos + 1), 10);
        let digits = mant.replace(".", "");
        const intLen = exp + 1;
        let intPart;
        let fracPart;
        if (digits.length <= intLen) {
            intPart = digits + "0".repeat(intLen - digits.length);
            fracPart = "";
        }
        else {
            intPart = digits.substring(0, intLen);
            fracPart = digits.substring(intLen);
        }
        if (precision > 0) {
            if (fracPart.length < precision)
                fracPart += "0".repeat(precision - fracPart.length);
            else if (fracPart.length > precision)
                fracPart = fracPart.substring(0, precision);
            return intPart + "." + fracPart;
        }
        return intPart;
    }
    function formatGeneral(x, precision, upper, alt) {
        if (isNaN(x))
            return "nan";
        if (!isFinite(x))
            return x < 0 ? "-inf" : "inf";
        const P = precision === 0 ? 1 : precision;
        if (x === 0) {
            if (alt && P > 1)
                return "0." + "0".repeat(P - 1);
            if (alt)
                return "0.";
            return "0";
        }
        const abs = Math.abs(x);
        let expStr = abs.toExponential(P - 1);
        const ePos = expStr.indexOf("e");
        const exp = parseInt(expStr.substring(ePos + 1), 10);
        let out;
        if (exp < -4 || exp >= P) {
            let mant = expStr.substring(0, ePos);
            if (!alt) {
                mant = mant.replace(/0+$/, "");
                if (mant.endsWith("."))
                    mant = mant.substring(0, mant.length - 1);
            }
            else if (mant.indexOf(".") < 0) {
                mant += ".";
            }
            out = mant + "e" + (exp < 0 ? "-" : "+") + Math.abs(exp).toString().padStart(2, "0");
        }
        else {
            const digitsAfter = Math.max(0, P - 1 - exp);
            out = abs.toFixed(digitsAfter);
            if (!alt) {
                if (out.indexOf(".") >= 0) {
                    out = out.replace(/0+$/, "");
                    if (out.endsWith("."))
                        out = out.substring(0, out.length - 1);
                }
            }
            else if (out.indexOf(".") < 0) {
                out += ".";
            }
        }
        if (upper)
            out = out.replace(/e/g, "E");
        return out;
    }
    /** C-style printf formatter.  Arity: one formatted item per argument. */
    function cFormat(format, args) {
        let result = "";
        let argIndex = 0;
        let i = 0;
        while (i < format.length) {
            const ch = format[i];
            if (ch !== "%") {
                result += ch;
                i++;
                continue;
            }
            i++;
            if (i >= format.length) {
                result += "%";
                break;
            }
            if (format[i] === "%") {
                result += "%";
                i++;
                continue;
            }
            let flags = "";
            while (i < format.length && "-+ #0".indexOf(format[i]) >= 0) {
                flags += format[i++];
            }
            let width = 0;
            while (i < format.length && format[i] >= "0" && format[i] <= "9") {
                width = width * 10 + (format.charCodeAt(i) - 48);
                i++;
            }
            let precision = -1;
            if (i < format.length && format[i] === ".") {
                i++;
                precision = 0;
                while (i < format.length && format[i] >= "0" && format[i] <= "9") {
                    precision = precision * 10 + (format.charCodeAt(i) - 48);
                    i++;
                }
            }
            let length = "";
            while (i < format.length && "hlLqjzt".indexOf(format[i]) >= 0) {
                length += format[i++];
            }
            if (i >= format.length) {
                result += "%" + flags + width;
                break;
            }
            const conv = format[i++];
            const isLong = length.indexOf("l") >= 0;
            const bits = isLong ? 64 : 32;
            if (conv === "%") {
                result += "%";
                continue;
            }
            const arg = args[argIndex++];
            let numeric = false;
            let signPrefix = "";
            let digits = "";
            let output;
            switch (conv) {
                case "d":
                case "i": {
                    numeric = true;
                    let n = typeof arg === "number" ? Math.trunc(arg) : Math.trunc(Number(arg));
                    if (isNaN(n))
                        n = 0;
                    let neg = n < 0;
                    let absStr = Math.abs(n).toString();
                    absStr = applyPrecisionInt(absStr, precision);
                    if (neg)
                        signPrefix = "-";
                    else if (flags.indexOf("+") >= 0)
                        signPrefix = "+";
                    else if (flags.indexOf(" ") >= 0)
                        signPrefix = " ";
                    digits = absStr;
                    break;
                }
                case "u":
                case "o":
                case "x":
                case "X": {
                    numeric = true;
                    let n = typeof arg === "number" ? Math.trunc(arg) : Math.trunc(Number(arg));
                    if (isNaN(n))
                        n = 0;
                    const radix = conv === "u" ? 10 : (conv === "o" ? 8 : 16);
                    digits = formatUnsigned(n, radix, bits);
                    if (conv === "X")
                        digits = digits.toUpperCase();
                    digits = applyPrecisionInt(digits, precision);
                    if (flags.indexOf("#") >= 0) {
                        if (conv === "o" && digits.charAt(0) !== "0")
                            signPrefix = "0";
                        else if (conv === "x" && n !== 0)
                            signPrefix = "0x";
                        else if (conv === "X" && n !== 0)
                            signPrefix = "0X";
                    }
                    break;
                }
                case "f":
                case "F": {
                    numeric = true;
                    let x = typeof arg === "number" ? arg : Number(arg);
                    const p = precision < 0 ? 6 : precision;
                    if (isNaN(x)) {
                        digits = "NaN";
                        break;
                    }
                    if (!isFinite(x)) {
                        digits = "Infinity";
                        signPrefix = x < 0 ? "-" : "";
                        break;
                    }
                    if (x < 0) {
                        signPrefix = "-";
                        x = -x;
                    }
                    else if (flags.indexOf("+") >= 0)
                        signPrefix = "+";
                    else if (flags.indexOf(" ") >= 0)
                        signPrefix = " ";
                    digits = formatFixed(x, p);
                    if (conv === "F")
                        digits = digits.toUpperCase();
                    break;
                }
                case "e":
                case "E": {
                    numeric = true;
                    let x = typeof arg === "number" ? arg : Number(arg);
                    const p = precision < 0 ? 6 : precision;
                    if (isNaN(x)) {
                        digits = "NaN";
                        break;
                    }
                    if (!isFinite(x)) {
                        digits = "Infinity";
                        signPrefix = x < 0 ? "-" : "";
                        break;
                    }
                    if (x < 0) {
                        signPrefix = "-";
                        x = -x;
                    }
                    else if (flags.indexOf("+") >= 0)
                        signPrefix = "+";
                    else if (flags.indexOf(" ") >= 0)
                        signPrefix = " ";
                    digits = normalizeExponent(x.toExponential(p));
                    if (conv === "E")
                        digits = digits.replace(/e/g, "E");
                    break;
                }
                case "g":
                case "G": {
                    numeric = true;
                    let x = typeof arg === "number" ? arg : Number(arg);
                    const p = precision < 0 ? 6 : precision;
                    if (x < 0) {
                        signPrefix = "-";
                        x = -x;
                    }
                    else if (flags.indexOf("+") >= 0)
                        signPrefix = "+";
                    else if (flags.indexOf(" ") >= 0)
                        signPrefix = " ";
                    digits = formatGeneral(x, p, conv === "G", flags.indexOf("#") >= 0);
                    break;
                }
                case "c": {
                    const code = typeof arg === "number" ? arg : Number(arg);
                    output = padString(String.fromCharCode(code & 0xffff), width, flags);
                    result += output;
                    continue;
                }
                case "s": {
                    let s;
                    if (arg == null)
                        s = "null";
                    else
                        s = String(arg);
                    if (precision >= 0)
                        s = s.substring(0, precision);
                    output = padString(s, width, flags);
                    result += output;
                    continue;
                }
                case "p": {
                    if (arg == null)
                        output = "null";
                    else {
                        const id = Tools.objectId(arg);
                        output = "0x" + id.toString(16).padStart(8, "0");
                    }
                    result += padString(output, width, flags);
                    continue;
                }
                default: {
                    // Unknown conversion: keep it literally (closest to a non-fatal fallback).
                    result += "%" + flags + (width !== 0 ? String(width) : "") + conv;
                    continue;
                }
            }
            if (numeric) {
                result += padNumeric(signPrefix, digits, width, flags);
            }
            else {
                result += digits;
            }
        }
        return result;
    }
    Tools.cFormat = cFormat;
    const ids = new Map();
    let nextId = 1;
    function objectId(o) {
        if (Object.prototype.hasOwnProperty.call(o, "hashCode") && typeof o.hashCode === "function") {
            return o.hashCode() | 0;
        }
        let id = ids.get(o);
        if (id === undefined) {
            id = nextId++;
            ids.set(o, id);
        }
        return id;
    }
    Tools.objectId = objectId;
    function sprintf(Format, ...Parameters) {
        // C-style formatting.  The Java port special-cased LUA_NUMBER_FMT to
        // emulate java.util.Formatter; cFormat already implements C's %g, so
        // the special case is unnecessary and would diverge from Lua 5.1's
        // "%.14g" number formatting for large/non-integral values.
        if (Format === "%ld") {
            Format = "%d";
        }
        return Tools.cFormat(Format, Parameters);
    }
    Tools.sprintf = sprintf;
    function printf(Format, ...Parameters) {
        StreamProxy.Write(Tools.sprintf(Format, ...Parameters));
    }
    Tools.printf = printf;
})(Tools || (Tools = {}));
// Java StreamProxy.java: synchronous RandomAccessFile / standard-stream adapter.
//
// The Java version is backed by java.io.RandomAccessFile and System.out/err/in.
// The TypeScript version uses Node's fs module with a file descriptor, a
// tracked file position, and an optional one-byte pushback slot (ungetc).
class StreamProxy {
    // Java had both a private no-argument constructor (used by the static
    // factories) and a (path, modeStr) constructor.  TS allows one
    // implementation, so the parameters are optional.
    constructor(path, modeStr) {
        this.type = StreamProxy.TYPE_FILE;
        this.isOK = false;
        // Replaces Java's RandomAccessFile _file.
        this._fd = null;
        // File offset of the next byte to read/write.
        this._position = 0;
        // Byte pushed back by ungetc (consumed by Read/ReadByte).
        this._pushback = null;
        // Whether ungetc also moved _position back while setting the pushback byte.
        this._pushbackAdjusted = false;
        // True for append modes ("a", "a+"): the OS writes at end-of-file.
        this._append = false;
        // Set when the most recent Write failed (closed file, write-only mode, ...).
        this.writeError = false;
        this.isOK = false;
        this.type = StreamProxy.TYPE_FILE;
        if (path === undefined || modeStr === undefined) {
            return;
        }
        const fs = require("fs");
        let fd = null;
        try {
            // Lua/C modes: ignore the 'b' and 't' suffixes.
            let mode = String(modeStr).replace(/[bt]/g, "");
            // Also accept Java RandomAccessFile's "rw"/"rws"/"rwd" spellings.
            if (mode === "rw" || mode === "rws" || mode === "rwd")
                mode = "r+";
            let flags;
            switch (mode) {
                case "r":
                    flags = "r";
                    break;
                case "r+":
                    flags = "r+";
                    break;
                case "w":
                    flags = "w";
                    break;
                case "w+":
                    flags = "w+";
                    break;
                case "a":
                    flags = "a";
                    this._append = true;
                    break;
                case "a+":
                    flags = "a+";
                    this._append = true;
                    break;
                default:
                    // Unsupported mode: fall through with isOK left false.
                    return;
            }
            fd = fs.openSync(path, flags);
            this._fd = fd;
            this._position = this._append ? fs.fstatSync(fd).size : 0;
            this.isOK = true;
        }
        catch (e) {
            if (fd !== null) {
                try {
                    fs.closeSync(fd);
                }
                catch (e2) { }
            }
            this._fd = null;
            this._position = 0;
            this._pushback = null;
            this._pushbackAdjusted = false;
            this._append = false;
            this.isOK = false;
        }
        this.type = StreamProxy.TYPE_FILE;
    }
    Flush() {
        if (this.type === StreamProxy.TYPE_FILE) {
            const fd = this._fd;
            if (fd !== null) {
                try {
                    const fs = require("fs");
                    fs.fsyncSync(fd);
                }
                catch (e) { }
            }
        }
    }
    Close() {
        if (this.type === StreamProxy.TYPE_FILE) {
            const fd = this._fd;
            if (fd !== null) {
                try {
                    const fs = require("fs");
                    fs.closeSync(fd);
                }
                catch (e) { }
                this._fd = null;
            }
            this._pushback = null;
            this._pushbackAdjusted = false;
        }
    }
    /** Java: new String(buffer, offset, count) reproduced from byte values. */
    static _bytesToString(bytes, offset, count) {
        const chars = new Array(count);
        for (let i = 0; i < count; i++) {
            chars[i] = bytes[offset + i] & 0xff;
        }
        return Conv.charsToString(chars, 0, count);
    }
    Write(buffer, offset, count) {
        this.writeError = false;
        if (count <= 0)
            return;
        if (this.type === StreamProxy.TYPE_STDOUT) {
            // Lua strings are byte strings: write the bytes verbatim instead of
            // re-encoding them as UTF-8.  (Text output uses the String overload.)
            process.stdout.write(Buffer.from(buffer.slice(offset, offset + count).map(v => v & 0xff)));
        }
        else if (this.type === StreamProxy.TYPE_STDERR) {
            process.stderr.write(Buffer.from(buffer.slice(offset, offset + count).map(v => v & 0xff)));
        }
        else if (this.type === StreamProxy.TYPE_FILE) {
            const fd = this._fd;
            if (fd !== null) {
                try {
                    const fs = require("fs");
                    const s = StreamProxy._bytesToString(buffer, offset, count);
                    const position = this._position;
                    const written = fs.writeSync(fd, s, position, "latin1");
                    if (this._append) {
                        // Append-mode writes always go to end-of-file.
                        this._position = fs.fstatSync(fd).size;
                    }
                    else {
                        this._position = position + written;
                    }
                }
                catch (e) {
                    this.writeError = true;
                }
            }
            else {
                this.writeError = true;
            }
        }
        else {
            // TYPE_STDIN: no-op (as in the original).
            this.writeError = true;
        }
    }
    Read(bytes, offset, count) {
        if (this.type !== StreamProxy.TYPE_FILE || count <= 0)
            return 0;
        const fd = this._fd;
        if (fd === null)
            return 0;
        try {
            const fs = require("fs");
            let got = 0;
            if (this._pushback !== null) {
                bytes[offset] = this._pushback;
                this._pushback = null;
                if (this._pushbackAdjusted) {
                    this._position += 1;
                    this._pushbackAdjusted = false;
                }
                got = 1;
                if (got >= count)
                    return got;
            }
            const remaining = count - got;
            const buf = Buffer.alloc(remaining);
            const n = fs.readSync(fd, buf, 0, remaining, this._position);
            for (let i = 0; i < n; i++) {
                bytes[offset + got + i] = buf[i];
            }
            this._position += n;
            return got + n;
        }
        catch (e) {
            return 0;
        }
    }
    Seek(offset, origin) {
        if (this.type === StreamProxy.TYPE_FILE) {
            const fd = this._fd;
            if (fd !== null) {
                try {
                    const fs = require("fs");
                    let pos;
                    if (origin === CLib.SEEK_SET) {
                        pos = offset;
                    }
                    else if (origin === CLib.SEEK_CUR) {
                        pos = this._position + offset;
                    }
                    else if (origin === CLib.SEEK_END) {
                        pos = fs.fstatSync(fd).size + offset;
                    }
                    else {
                        return 0;
                    }
                    this._position = pos;
                    this._pushback = null;
                    this._pushbackAdjusted = false;
                }
                catch (e) { }
            }
        }
        return 0;
    }
    ReadByte() {
        if (this.type === StreamProxy.TYPE_STDIN) {
            if (this._pushback !== null) {
                const c = this._pushback;
                this._pushback = null;
                return c;
            }
            try {
                const fs = require("fs");
                const buf = Buffer.alloc(1);
                const n = fs.readSync(0, buf, 0, 1, null);
                return n > 0 ? buf[0] : -1;
            }
            catch (e) {
                return -1;
            }
        }
        else if (this.type === StreamProxy.TYPE_FILE) {
            if (this._pushback !== null) {
                const c = this._pushback;
                this._pushback = null;
                if (this._pushbackAdjusted) {
                    this._position += 1;
                    this._pushbackAdjusted = false;
                }
                return c;
            }
            const fd = this._fd;
            if (fd !== null) {
                try {
                    const fs = require("fs");
                    const buf = Buffer.alloc(1);
                    const n = fs.readSync(fd, buf, 0, 1, this._position);
                    this._position += n;
                    return n > 0 ? buf[0] : -1;
                }
                catch (e) {
                    return -1;
                }
            }
            return -1;
        }
        else {
            return -1;
        }
    }
    ungetc(c) {
        if (c < 0)
            return; // ungetc(EOF) is a no-op
        if (this.type === StreamProxy.TYPE_FILE) {
            this._pushback = c & 0xff;
            if (this._position > 0) {
                this._position -= 1;
                this._pushbackAdjusted = true;
            }
            else {
                this._pushbackAdjusted = false;
            }
        }
        else if (this.type === StreamProxy.TYPE_STDIN) {
            this._pushback = c & 0xff;
            this._pushbackAdjusted = false;
        }
    }
    getPosition() {
        if (this.type === StreamProxy.TYPE_FILE && this._fd !== null) {
            return this._position;
        }
        return 0;
    }
    isEof() {
        if (this.type === StreamProxy.TYPE_FILE) {
            const fd = this._fd;
            if (fd !== null) {
                try {
                    if (this._pushback !== null)
                        return false;
                    const fs = require("fs");
                    return this._position >= fs.fstatSync(fd).size;
                }
                catch (e) { }
            }
        }
        return true;
    }
    //--------------------------------------
    static tmpfile() {
        const fs = require("fs");
        const os = require("os");
        const path = require("path");
        const result = new StreamProxy();
        try {
            const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kurumi-"));
            const file = path.join(dir, "tmpfile");
            const fd = fs.openSync(file, "w+");
            result._fd = fd;
            result._position = 0;
            result._pushback = null;
            result._pushbackAdjusted = false;
            result._append = false;
            result.type = StreamProxy.TYPE_FILE;
            result.isOK = true;
        }
        catch (e) {
            result._fd = null;
            result.isOK = false;
        }
        return result;
    }
    static OpenStandardOutput() {
        const result = new StreamProxy();
        result.type = StreamProxy.TYPE_STDOUT;
        result.isOK = true;
        return result;
    }
    static OpenStandardInput() {
        const result = new StreamProxy();
        result.type = StreamProxy.TYPE_STDIN;
        result.isOK = true;
        return result;
    }
    static OpenStandardError() {
        const result = new StreamProxy();
        result.type = StreamProxy.TYPE_STDERR;
        result.isOK = true;
        return result;
    }
    static GetCurrentDirectory() {
        return process.cwd();
    }
    static Delete(path) {
        const fs = require("fs");
        fs.unlinkSync(path);
    }
    static Move(path1, path2) {
        const fs = require("fs");
        fs.renameSync(path1, path2);
    }
    static GetTempFileName() {
        const fs = require("fs");
        const os = require("os");
        const path = require("path");
        try {
            const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kurumi-"));
            const file = path.join(dir, "tmpfile");
            const fd = fs.openSync(file, "w");
            fs.closeSync(fd);
            return file;
        }
        catch (e) {
            return null;
        }
    }
    static ReadLine() {
        const fs = require("fs");
        let line = "";
        let hasRead = false;
        for (;;) {
            try {
                const buf = Buffer.alloc(1);
                const n = fs.readSync(0, buf, 0, 1, null);
                if (n <= 0) {
                    // EOF without a newline: return the partial line, or null
                    // when nothing at all was read.
                    return hasRead ? line : null;
                }
                hasRead = true;
                const c = buf[0];
                if (c === 10) { // '\n'
                    if (line.length > 0 && line.charAt(line.length - 1) === "\r") {
                        line = line.substring(0, line.length - 1); // strip CR of CRLF
                    }
                    return line;
                }
                line += String.fromCharCode(c);
            }
            catch (e) {
                return hasRead ? line : null;
            }
        }
    }
    static Write(str) {
        process.stdout.write(str);
    }
    static WriteLine() {
        process.stdout.write("\n");
    }
    static ErrorWrite(str) {
        process.stderr.write(str);
    }
}
StreamProxy.TYPE_FILE = 0;
StreamProxy.TYPE_STDOUT = 1;
StreamProxy.TYPE_STDIN = 2;
StreamProxy.TYPE_STDERR = 3;
// Java DateTimeProxy.java (Calendar GMT) adapted to JavaScript Date (UTC).
class DateTimeProxy {
    constructor(year, month, day, hour, min, sec) {
        if (year === undefined) {
            this._date = new Date();
        }
        else {
            const d = new Date(0);
            d.setUTCFullYear(year, month, day);
            d.setUTCHours(hour, min, sec, 0);
            this._date = d;
        }
    }
    setUTCNow() {
        this._date = new Date();
    }
    setNow() {
        this._date = new Date();
    }
    getSecond() {
        return this._date.getUTCSeconds();
    }
    getMinute() {
        return this._date.getUTCMinutes();
    }
    getHour() {
        return this._date.getUTCHours();
    }
    getDay() {
        return this._date.getUTCDate();
    }
    getMonth() {
        return this._date.getUTCMonth() + 1;
    }
    getYear() {
        return this._date.getUTCFullYear();
    }
    getDayOfWeek() {
        // Java Calendar: Sunday=1 .. Saturday=7
        return this._date.getUTCDay() + 1;
    }
    getDayOfYear() {
        const start = Date.UTC(this._date.getUTCFullYear(), 0, 1);
        const current = Date.UTC(this._date.getUTCFullYear(), this._date.getUTCMonth(), this._date.getUTCDate());
        return Math.floor((current - start) / 86400000) + 1;
    }
    IsDaylightSavingTime() {
        // The Java implementation used a GMT Calendar, whose DST offset is 0.
        return false;
    }
    getTicks() {
        return this._date.getTime();
    }
    /** Set the represented instant from a Unix time in milliseconds. */
    setTime(ms) {
        this._date = new Date(ms);
    }
    /** Expose the underlying Date (used by os.date's strftime formatting). */
    getDate() {
        return this._date;
    }
    static getClock() {
        return (Date.now() - DateTimeProxy._t0) / 1000.0;
    }
}
DateTimeProxy._t0 = Date.now();
// Java ClassType.java.
//
// ClassType is instantiated with `new ClassType(ClassType.TYPE_XXX)`, so it
// stays a real class (not a namespace).  Java's boxing has been removed:
// Alloc returns raw numbers (0) for the primitive numeric types.
class ClassType {
    constructor(type) {
        this.type = 0;
        this.type = type;
    }
    GetTypeID() {
        return this.type;
    }
    GetTypeString() {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return this.GetTypeString_csharp();
        }
        else {
            //TODO:not sync
            let result = null;
            if (this.type === ClassType.TYPE_CHAR) {
                result = "Char";
            }
            else if (this.type === ClassType.TYPE_INT) {
                result = "Int";
            }
            else if (this.type === ClassType.TYPE_DOUBLE) {
                result = "Double";
            }
            else if (this.type === ClassType.TYPE_LONG) {
                result = "Int64"; //FIXME:
            }
            else if (this.type === ClassType.TYPE_LG) {
                result = "LG";
            }
            else if (this.type === ClassType.TYPE_FILEPTR) {
                result = "FilePtr";
            }
            else if (this.type === ClassType.TYPE_TVALUE) {
                result = "TValue";
            }
            else if (this.type === ClassType.TYPE_CCLOSURE) {
                result = "CClosure";
            }
            else if (this.type === ClassType.TYPE_LCLOSURE) {
                result = "LClosure";
            }
            else if (this.type === ClassType.TYPE_TABLE) {
                result = "Table";
            }
            else if (this.type === ClassType.TYPE_GCOBJECTREF) {
                result = "GCObjectRef";
            }
            else if (this.type === ClassType.TYPE_TSTRING) {
                result = "TString";
            }
            else if (this.type === ClassType.TYPE_NODE) {
                result = "Node";
            }
            else if (this.type === ClassType.TYPE_UDATA) {
                result = "Udata";
            }
            else if (this.type === ClassType.TYPE_LUA_STATE) {
                result = "lua_State";
            }
            else if (this.type === ClassType.TYPE_CALLINFO) {
                result = "CallInfo";
            }
            else if (this.type === ClassType.TYPE_PROTO) {
                result = "Proto";
            }
            else if (this.type === ClassType.TYPE_LOCVAR) {
                result = "LocVar";
            }
            else if (this.type === ClassType.TYPE_CLOSURE) {
                result = "Closure";
            }
            else if (this.type === ClassType.TYPE_UPVAL) {
                result = "UpVal";
            }
            else if (this.type === ClassType.TYPE_INT32) {
                result = "Int32"; //FIXME:
            }
            else if (this.type === ClassType.TYPE_GCOBJECT) {
                result = "GCObject";
            }
            else if (this.type === ClassType.TYPE_CHARPTR) {
                result = "CharPtr";
            }
            //return null;
            if (result === null) {
                return "unknown type";
            }
            else {
                return result;
            }
        }
    }
    Alloc() {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return this.Alloc_csharp();
        }
        else {
            let result = null;
            //FIXME:
            //return System.Activator.CreateInstance(this.GetOriginalType());
            if (this.type === ClassType.TYPE_CHAR) {
                result = 0;
            }
            else if (this.type === ClassType.TYPE_INT) {
                result = 0;
            }
            else if (this.type === ClassType.TYPE_DOUBLE) {
                result = 0;
            }
            else if (this.type === ClassType.TYPE_LONG) {
                result = 0; //FIXME:
            }
            else if (this.type === ClassType.TYPE_LG) {
                result = new LuaState.LG();
            }
            else if (this.type === ClassType.TYPE_FILEPTR) {
                result = new LuaIOLib.FilePtr();
            }
            else if (this.type === ClassType.TYPE_TVALUE) {
                result = new LuaObject.TValue();
            }
            else if (this.type === ClassType.TYPE_CCLOSURE) {
                throw new Error("alloc CClosure error");
                //return new CClosure(null);
            }
            else if (this.type === ClassType.TYPE_LCLOSURE) {
                throw new Error("alloc LClosure error");
                //return new LClosure(null);
            }
            else if (this.type === ClassType.TYPE_TABLE) {
                result = new LuaObject.Table();
            }
            else if (this.type === ClassType.TYPE_GCOBJECTREF) {
                //return null; //FIXME:interface!!!
                throw new Error("alloc GCObjectRef error");
            }
            else if (this.type === ClassType.TYPE_TSTRING) {
                result = new LuaObject.TString();
            }
            else if (this.type === ClassType.TYPE_NODE) {
                result = new LuaObject.Node();
            }
            else if (this.type === ClassType.TYPE_UDATA) {
                result = new LuaObject.Udata();
            }
            else if (this.type === ClassType.TYPE_LUA_STATE) {
                result = new LuaState.lua_State();
            }
            else if (this.type === ClassType.TYPE_CALLINFO) {
                result = new LuaState.CallInfo();
            }
            else if (this.type === ClassType.TYPE_PROTO) {
                result = new LuaObject.Proto();
            }
            else if (this.type === ClassType.TYPE_LOCVAR) {
                result = new LuaObject.LocVar();
            }
            else if (this.type === ClassType.TYPE_CLOSURE) {
                result = new LuaObject.Closure();
            }
            else if (this.type === ClassType.TYPE_UPVAL) {
                result = new LuaObject.UpVal();
            }
            else if (this.type === ClassType.TYPE_INT32) {
                result = 0; //FIXME:
            }
            else if (this.type === ClassType.TYPE_GCOBJECT) {
                result = new LuaState.GCObject();
            }
            else if (this.type === ClassType.TYPE_CHARPTR) {
                result = new CLib.CharPtr();
            }
            //return null;
            if (result === null) {
                throw new Error("alloc unknown type error");
            }
            else {
                //Debug.WriteLine("alloc " + result.GetType().ToString());
                return result;
            }
        }
    }
    CanIndex() {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return this.CanIndex_csharp();
        }
        else {
            if (this.type === ClassType.TYPE_CHAR) {
                return false;
            }
            //else if (type == TYPE_BYTE)
            //{
            //    return false;
            //}
            else if (this.type === ClassType.TYPE_INT) {
                return false;
            }
            else if (this.type === ClassType.TYPE_LOCVAR) {
                return false;
            }
            else if (this.type === ClassType.TYPE_LONG) {
                return false;
            }
            else {
                return true;
            }
        }
    }
    GetUnmanagedSize() {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return this.GetUnmanagedSize_csharp();
        }
        else {
            let result = -1;
            if (this.type === ClassType.TYPE_LG) {
                result = 376;
            }
            else if (this.type === ClassType.TYPE_CALLINFO) {
                result = 24;
            }
            else if (this.type === ClassType.TYPE_TVALUE) {
                result = 16;
            }
            else if (this.type === ClassType.TYPE_TABLE) {
                result = 32;
            }
            else if (this.type === ClassType.TYPE_NODE) {
                result = 32;
            }
            else if (this.type === ClassType.TYPE_GCOBJECT) {
                result = 120;
            }
            else if (this.type === ClassType.TYPE_GCOBJECTREF) {
                result = 4;
            }
            else if (this.type === ClassType.TYPE_CLOSURE) {
                //FIXME: this is zero
                result = 0; // handle this one manually in the code
            }
            else if (this.type === ClassType.TYPE_PROTO) {
                result = 76;
            }
            else if (this.type === ClassType.TYPE_LUA_STATE) {
                result = 120;
            }
            else if (this.type === ClassType.TYPE_TVALUE) {
                result = 16;
            }
            else if (this.type === ClassType.TYPE_TSTRING) {
                result = 16;
            }
            else if (this.type === ClassType.TYPE_LOCVAR) {
                result = 12;
            }
            else if (this.type === ClassType.TYPE_UPVAL) {
                result = 32;
            }
            else if (this.type === ClassType.TYPE_CCLOSURE) {
                result = 40;
            }
            else if (this.type === ClassType.TYPE_LCLOSURE) {
                result = 24;
            }
            else if (this.type === ClassType.TYPE_FILEPTR) {
                result = 4;
            }
            else if (this.type === ClassType.TYPE_UDATA) {
                result = 24;
            }
            else if (this.type === ClassType.TYPE_CHAR) {
                result = 1;
            }
            else if (this.type === ClassType.TYPE_INT32) {
                result = 4;
            }
            else if (this.type === ClassType.TYPE_INT) {
                //FIXME: added, equal to TYPE_INT32
                result = 4;
            }
            else if (this.type === ClassType.TYPE_LONG) {
                result = 8;
            }
            else if (this.type === ClassType.TYPE_DOUBLE) {
                // The Java port forgot this case; dump/undump needs it.
                result = 8;
            }
            if (result < 0) {
                throw new Error("Trying to get unknown sized of unmanaged type " + this.GetTypeString());
            }
            else {
                return result;
            }
        }
    }
    //TODO:need reimplementation
    GetMarshalSizeOf() {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return this.GetMarshalSizeOf_csharp();
        }
        else {
            //new method
            return this.GetUnmanagedSize();
        }
    }
    //only byValue type
    ObjToBytes(b) {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return this.ObjToBytes_csharp(b);
        }
        else {
            // Byte-level serialisation used by string.dump / luac.  Multi-byte
            // values use the little-endian layout of the Java/C# port.
            switch (this.type) {
                case ClassType.TYPE_CHAR: {
                    return [Number(b) & 0xff];
                }
                case ClassType.TYPE_INT:
                case ClassType.TYPE_INT32: {
                    const dv = new DataView(new ArrayBuffer(4));
                    dv.setInt32(0, Conv.toInt(b), true);
                    return [dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)];
                }
                case ClassType.TYPE_LONG: {
                    const big = BigInt.asUintN(64, BigInt(Math.trunc(Number(b))));
                    const out = [];
                    for (let i = 0; i < 8; i++) {
                        out.push(Number((big >> BigInt(8 * i)) & BigInt(0xff)));
                    }
                    return out;
                }
                case ClassType.TYPE_DOUBLE: {
                    const dv = new DataView(new ArrayBuffer(8));
                    dv.setFloat64(0, Number(b), true);
                    const out = [];
                    for (let i = 0; i < 8; i++)
                        out.push(dv.getUint8(i));
                    return out;
                }
                case ClassType.TYPE_CHARPTR: {
                    if (b instanceof CLib.CharPtr) {
                        const out = [];
                        for (let i = b.index; i < b.chars.length && b.chars[i] !== 0; i++) {
                            out.push(b.chars[i] & 0xff);
                        }
                        return out;
                    }
                    return [];
                }
                default:
                    return null;
            }
        }
    }
    //TODO:need reimplementation
    ObjToBytes2(b) {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return this.ObjToBytes2_csharp(b);
        }
        else {
            return this.ObjToBytes(b);
        }
    }
    //TODO:need reimplementation
    bytesToObj(bytes) {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return this.bytesToObj_csharp(bytes);
        }
        else {
            // Reverse of ObjToBytes (little-endian).
            switch (this.type) {
                case ClassType.TYPE_CHAR: {
                    return bytes[0] & 0xff;
                }
                case ClassType.TYPE_INT:
                case ClassType.TYPE_INT32: {
                    const dv = new DataView(new ArrayBuffer(4));
                    for (let i = 0; i < 4; i++)
                        dv.setUint8(i, (bytes[i] || 0) & 0xff);
                    return dv.getInt32(0, true);
                }
                case ClassType.TYPE_LONG: {
                    let big = BigInt(0);
                    for (let i = 7; i >= 0; i--) {
                        big = (big << BigInt(8)) | BigInt((bytes[i] || 0) & 0xff);
                    }
                    big = BigInt.asIntN(64, big);
                    return Number(big);
                }
                case ClassType.TYPE_DOUBLE: {
                    const dv = new DataView(new ArrayBuffer(8));
                    for (let i = 0; i < 8; i++)
                        dv.setUint8(i, (bytes[i] || 0) & 0xff);
                    return dv.getFloat64(0, true);
                }
                case ClassType.TYPE_CHARPTR: {
                    const chars = [];
                    for (let i = 0; i < bytes.length; i++)
                        chars.push(bytes[i] & 0xff);
                    chars.push(0);
                    return CLib.CharPtr.toCharPtr(chars);
                }
                default:
                    return null;
            }
        }
    }
    //number of ints inside a lua_Number
    static GetNumInts() {
        //return sizeof(Double/*lua_Number*/) / sizeof(int); //FIXME:
        return 8 / 4;
    }
    static SizeOfInt() {
        //return sizeof(int); //FIXME:
        return 4;
    }
    static SizeOfLong() {
        //sizeof(long/*uint*/)
        //sizeof(long/*UInt32*//*Instruction*/));
        //return sizeof(long); //FIXME:
        return 8;
    }
    static SizeOfDouble() {
        //sizeof(Double/*lua_Number*/)
        //return sizeof(double);//FIXME:
        return 8;
    }
    static ConvertToSingle(o) {
        //return Convert.ToSingle(o); //FIXME:
        return parseFloat(String(o));
    }
    static ConvertToChar(str) {
        return str.length > 0 ? Conv.charAt(str, 0) : 0;
    }
    // Java had three overloads:
    //   int    ConvertToInt32(String str)
    //   int    ConvertToInt32(long i)
    //   double ConvertToInt32(Object obj)
    // They are merged here; TS returns number in all cases.
    static ConvertToInt32(x) {
        if (typeof x === "number") {
            return Conv.toInt(x);
        }
        return parseInt(String(x), 10);
    }
    static ConvertToInt32_object(i) {
        //return Convert.ToInt32(i);//FIXME:
        return parseInt(String(i), 10);
    }
    static ConvertToDouble(str, isSuccess) {
        if (isSuccess != null) {
            isSuccess[0] = true;
        }
        try {
            if (str == null || String(str).trim().length === 0) {
                throw new Error("invalid number");
            }
            const d = Number(str);
            if (isNaN(d)) {
                throw new Error("invalid number");
            }
            return d;
        }
        catch (e2) {
            if (isSuccess != null) {
                isSuccess[0] = false;
            }
            return 0;
        }
    }
    static isNaN(d) {
        return isNaN(d);
    }
    static log2(x) {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return ClassType.log2_csharp(x);
        }
        else {
            return Conv.toInt(Math.log(x) / Math.log(2));
        }
    }
    static IsPunctuation(c) {
        if (c === 44 || // ','
            c === 46 || // '.'
            c === 59 || // ';'
            c === 58 || // ':'
            c === 33 || // '!'
            c === 63 || // '?'
            c === 47 || // '/'
            c === 92 || // '\\'
            c === 39 || // '\''
            c === 34) { // '"'
            return true;
        }
        else {
            return false;
        }
    }
    static IndexOfAny(str, anyOf) {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return ClassType.IndexOfAny_csharp(str, anyOf);
        }
        else {
            let index = -1;
            for (let i = 0; i < anyOf.length; i++) {
                const index2 = str.indexOf(String.fromCharCode(anyOf[i]));
                if (index2 >= 0) {
                    if (index === -1) {
                        index = index2;
                    }
                    else {
                        if (index2 < index) {
                            index = index2;
                        }
                    }
                }
            }
            return index;
        }
    }
    static Assert(condition, message) {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            if (message !== undefined) {
                ClassType.Assert_csharp(condition, message);
            }
            else {
                ClassType.Assert_csharp(condition);
            }
        }
        else {
            if (!condition) {
                throw new Error(message !== undefined ? message : "Assert");
            }
        }
    }
    static processExec(strCmdLine) {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return ClassType.processExec_csharp(strCmdLine);
        }
        else {
            //TODO:not implemented
            return 0;
            //LuaOSLib.os_execute
        }
    }
    //object[] to T[]
    ToArray(arr) {
        if (ClassType.DONNOT_USE_REIMPLEMENT) {
            return this.ToArray_csharp(arr);
        }
        else {
            // JavaScript arrays are untyped; LuaUndump only needs the elements.
            return arr;
        }
    }
    static GetBytes(d) {
        //FIXME:
        // Java used Double.doubleToRawLongBits(d) and extracted the bytes from
        // least significant to most significant: little-endian byte order.
        const buf = new ArrayBuffer(8);
        const dv = new DataView(buf);
        dv.setFloat64(0, d, true);
        const ret = new Array(8);
        for (let i = 0; i < 8; i++) {
            ret[i] = dv.getUint8(i);
        }
        return ret;
    }
    //--------------------------------
    //csharp only implementations
    //--------------------------------
    //using System.Runtime.Serialization.Formatters.Binary;
    ObjToBytes2_csharp(b) {
        return null;
    }
    GetMarshalSizeOf_csharp() {
        return 0;
    }
    bytesToObj_csharp(bytes) {
        return null;
    }
    ObjToBytes_csharp(b) {
        return null;
    }
    static processExec_csharp(strCmdLine) {
        return 0;
    }
    Alloc_csharp() {
        return null;
    }
    static Assert_csharp(condition, message) {
    }
    GetOriginalType_csharp() {
        return null;
    }
    ToArray_csharp(arr) {
        return null;
    }
    CanIndex_csharp() {
        return false;
    }
    GetTypeString_csharp() {
        return null;
    }
    GetUnmanagedSize_csharp() {
        return 0;
    }
    static IndexOfAny_csharp(str, anyOf) {
        return 0;
    }
    static log2_csharp(x) {
        return 0;
    }
}
//FIXME:remove typeof
//TODO:need reimplementation->search for stub replacement
//TODO:not implemented->search for empty stub
//TODO:not sync
ClassType.DONNOT_USE_REIMPLEMENT = false;
//char //---
ClassType.TYPE_CHAR = 1;
//FIXME:TYPE_INT equal TYPE_INT32
//int //typeof(int/*uint*/)
ClassType.TYPE_INT = 2;
//Double, Lua_Number
ClassType.TYPE_DOUBLE = 3;
// UInt32 Instruction //---
ClassType.TYPE_LONG = 4;
//LG
ClassType.TYPE_LG = 5;
//FilePtr
ClassType.TYPE_FILEPTR = 6;
//TValue; //---
ClassType.TYPE_TVALUE = 7;
//CClosure
ClassType.TYPE_CCLOSURE = 8;
//LClosure
ClassType.TYPE_LCLOSURE = 9;
//Table
ClassType.TYPE_TABLE = 10;
//GCObjectRef
ClassType.TYPE_GCOBJECTREF = 11;
//TString
ClassType.TYPE_TSTRING = 12;
//Node
ClassType.TYPE_NODE = 13;
//Udata
ClassType.TYPE_UDATA = 14;
//lua_State
ClassType.TYPE_LUA_STATE = 15;
//CallInfo //---
ClassType.TYPE_CALLINFO = 16;
//Proto //---
ClassType.TYPE_PROTO = 17;
//LocVar
ClassType.TYPE_LOCVAR = 18;
//---
//Closure
ClassType.TYPE_CLOSURE = 19;
//UpVal
ClassType.TYPE_UPVAL = 20;
//Int32
ClassType.TYPE_INT32 = 21;
//GCObject
ClassType.TYPE_GCOBJECT = 22;
//---
ClassType.TYPE_CHARPTR = 23;
// Java LuaConf.java
//
// ** $Id: luaconf.h,v 1.82.1.7 2008/02/11 16:25:08 roberto Exp $
// ** Configuration file for Lua
// ** See Copyright Notice in lua.h
var LuaConf;
(function (LuaConf) {
    LuaConf.CATCH_EXCEPTIONS = false;
    // Names of the environment variables that Lua checks to set its paths.
    LuaConf.LUA_PATH = "LUA_PATH";
    LuaConf.LUA_CPATH = "LUA_CPATH";
    LuaConf.LUA_INIT = "LUA_INIT";
    // Default paths used to look for Lua libraries and C libraries (Windows build).
    LuaConf.LUA_LDIR = "!\\lua\\";
    LuaConf.LUA_CDIR = "!\\";
    LuaConf.LUA_PATH_DEFAULT = ".\\?.lua;" + LuaConf.LUA_LDIR + "?.lua;" + LuaConf.LUA_LDIR + "?\\init.lua;" + LuaConf.LUA_CDIR + "?.lua;" + LuaConf.LUA_CDIR + "?\\init.lua";
    LuaConf.LUA_CPATH_DEFAULT = ".\\?.dll;" + LuaConf.LUA_CDIR + "?.dll;" + LuaConf.LUA_CDIR + "loadall.dll";
    // Directory separator (for submodules).
    LuaConf.LUA_DIRSEP = "\\";
    // Character that separates templates in a path, and marks used in templates.
    LuaConf.LUA_PATHSEP = ";";
    LuaConf.LUA_PATH_MARK = "?";
    LuaConf.LUA_EXECDIR = "!";
    LuaConf.LUA_IGMARK = "-";
    // LUA_QL describes how error messages quote program elements.
    function LUA_QL(x) {
        return CLib.CharPtr.toCharPtr("'" + x + "'");
    }
    LuaConf.LUA_QL = LUA_QL;
    function getLUA_QS() {
        return LUA_QL("%s");
    }
    LuaConf.getLUA_QS = getLUA_QS;
    // Maximum size for the description of the source of a function.
    LuaConf.LUA_IDSIZE = 60;
    // Detects whether the standard input is a 'tty'.
    function lua_stdin_is_tty() {
        return 1;
    } // assume stdin is a tty
    LuaConf.lua_stdin_is_tty = lua_stdin_is_tty;
    // Default prompts used by stand-alone Lua.
    LuaConf.LUA_PROMPT = "> ";
    LuaConf.LUA_PROMPT2 = ">> ";
    // Default name for the stand-alone Lua program.
    LuaConf.LUA_PROGNAME = "lua";
    // Maximum length for an input line in the stand-alone interpreter.
    LuaConf.LUA_MAXINPUT = 512;
    // Show a prompt and then read a line from the standard input.
    function lua_readline(L, b, p) {
        CLib.fputs(p, CLib.stdout);
        CLib.fflush(CLib.stdout); // show prompt
        return (CLib.CharPtr.isNotEqual(CLib.fgets(b, CLib.stdin), null)); // get line
    }
    LuaConf.lua_readline = lua_readline;
    // Save a read line in a "history".
    function lua_saveline(L, idx) {
    }
    LuaConf.lua_saveline = lua_saveline;
    // Free a line read by lua_readline.
    function lua_freeline(L, b) {
    }
    LuaConf.lua_freeline = lua_freeline;
    // Default pause between garbage-collector cycles (percentage).
    LuaConf.LUAI_GCPAUSE = 200; // 200% (wait memory to double before next GC)
    // Default speed of garbage collection relative to memory allocation (percentage).
    LuaConf.LUAI_GCMUL = 200; // GC runs 'twice the speed' of memory allocation
    function luai_apicheck(L, o) {
    }
    LuaConf.luai_apicheck = luai_apicheck;
    // Number of bits in an int.
    LuaConf.LUAI_BITSINT = 32;
    // Limit on the number of nested calls.
    LuaConf.LUAI_MAXCALLS = 20000;
    // Limit on the number of Lua stack slots that a C function can use.
    LuaConf.LUAI_MAXCSTACK = 8000;
    // Maximum depth for nested C calls (short) and syntactical nested non-terminals.
    LuaConf.LUAI_MAXCCALLS = 200;
    // Maximum number of local variables per function (must be smaller than 250).
    LuaConf.LUAI_MAXVARS = 200;
    // Maximum number of upvalues per function (must be smaller than 250).
    LuaConf.LUAI_MAXUPVALUES = 60;
    // Buffer size used by the lauxlib buffer system.
    LuaConf.LUAL_BUFFERSIZE = 1024; // BUFSIZ; todo: check this - mjf
    // LUA_NUMBER is the type of numbers in Lua.
    LuaConf.LUA_NUMBER_SCAN = "%lf";
    LuaConf.LUA_NUMBER_FMT = "%.14g";
    // Converts a number to a string.
    function lua_number2str(n) {
        // Lua 5.1 formats numbers with LUA_NUMBER_FMT ("%.14g").
        return CLib.CharPtr.toCharPtr(Tools.sprintf(LuaConf.LUA_NUMBER_FMT, n));
    }
    LuaConf.lua_number2str = lua_number2str;
    // Maximum size of the number-to-string conversion.
    LuaConf.LUAI_MAXNUMBER2STR = 32; // 16 digits, sign, point, and \0
    const number_chars = "0123456789+-eE.";
    // Converts a string to a number.
    function lua_str2number(s, end) {
        end[0] = new CLib.CharPtr(s.chars, s.index);
        let str = "";
        while (end[0].get(0) === 32) {
            end[0] = end[0].next();
        }
        while (number_chars.indexOf(String.fromCharCode(end[0].get(0))) >= 0) {
            str += String.fromCharCode(end[0].get(0));
            end[0] = end[0].next();
        }
        const isSuccess = new Array(1).fill(false);
        const result = ClassType.ConvertToDouble(str, isSuccess);
        if (isSuccess[0] === false) {
            end[0] = new CLib.CharPtr(s.chars, s.index);
        }
        return result;
    }
    LuaConf.lua_str2number = lua_str2number;
    function luai_numadd(a, b) {
        return ((a) + (b));
    }
    LuaConf.luai_numadd = luai_numadd;
    class luai_numadd_delegate {
        exec(a, b) {
            return luai_numadd(a, b);
        }
    }
    LuaConf.luai_numadd_delegate = luai_numadd_delegate;
    function luai_numsub(a, b) {
        return ((a) - (b));
    }
    LuaConf.luai_numsub = luai_numsub;
    class luai_numsub_delegate {
        exec(a, b) {
            return luai_numsub(a, b);
        }
    }
    LuaConf.luai_numsub_delegate = luai_numsub_delegate;
    function luai_nummul(a, b) {
        return ((a) * (b));
    }
    LuaConf.luai_nummul = luai_nummul;
    class luai_nummul_delegate {
        exec(a, b) {
            return luai_nummul(a, b);
        }
    }
    LuaConf.luai_nummul_delegate = luai_nummul_delegate;
    function luai_numdiv(a, b) {
        return ((a) / (b));
    }
    LuaConf.luai_numdiv = luai_numdiv;
    class luai_numdiv_delegate {
        exec(a, b) {
            return luai_numdiv(a, b);
        }
    }
    LuaConf.luai_numdiv_delegate = luai_numdiv_delegate;
    function luai_nummod(a, b) {
        return ((a) - Math.floor((a) / (b)) * (b));
    }
    LuaConf.luai_nummod = luai_nummod;
    class luai_nummod_delegate {
        exec(a, b) {
            return luai_nummod(a, b);
        }
    }
    LuaConf.luai_nummod_delegate = luai_nummod_delegate;
    function luai_numpow(a, b) {
        return (Math.pow(a, b));
    }
    LuaConf.luai_numpow = luai_numpow;
    class luai_numpow_delegate {
        exec(a, b) {
            return luai_numpow(a, b);
        }
    }
    LuaConf.luai_numpow_delegate = luai_numpow_delegate;
    function luai_numunm(a) {
        return (-(a));
    }
    LuaConf.luai_numunm = luai_numunm;
    function luai_numeq(a, b) {
        return ((a) === (b));
    }
    LuaConf.luai_numeq = luai_numeq;
    function luai_numlt(a, b) {
        return ((a) < (b));
    }
    LuaConf.luai_numlt = luai_numlt;
    function luai_numle(a, b) {
        return ((a) <= (b));
    }
    LuaConf.luai_numle = luai_numle;
    function luai_numisnan(a) {
        return ClassType.isNaN(a); //lua_Number
    }
    LuaConf.luai_numisnan = luai_numisnan;
    // lua_number2int is a macro to convert lua_Number to int.
    // lua_number2integer is a macro to convert lua_Number to lua_Integer.
    function lua_number2int(i, d) {
        i[0] = Conv.toInt(d);
    }
    LuaConf.lua_number2int = lua_number2int;
    //private
    function lua_number2integer(i, n) {
        i[0] = Conv.toInt(n);
    }
    LuaConf.lua_number2integer = lua_number2integer;
    // LUAI_THROW/LUAI_TRY define how Lua does exception handling.
    class LuaException extends Error {
        constructor(L, c) {
            super();
            this.L = L;
            this.c = c;
        }
    }
    LuaConf.LuaException = LuaException;
    // C++ exceptions
    function LUAI_THROW(L, c) {
        throw new LuaException(L, c);
    }
    LuaConf.LUAI_THROW = LUAI_THROW;
    function LUAI_TRY(L, c, a) {
        if (c.status === 0) {
            c.status = -1;
        }
    }
    LuaConf.LUAI_TRY = LUAI_TRY;
    // Maximum number of captures that a pattern can do during pattern-matching.
    LuaConf.LUA_MAXCAPTURES = 32;
    // lua_popen spawns a new process connected to the current one through
    // the file streams.  (Not supported by this build.)
    function lua_popen(L, c, m) {
        LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LUA_QL("popen") + " not supported"));
        return null;
    }
    LuaConf.lua_popen = lua_popen;
    function lua_pclose(L, file) {
        return 0;
    }
    LuaConf.lua_pclose = lua_pclose;
    // LUAI_EXTRASPACE allows user-specific data just before a lua_State.
    LuaConf.LUAI_EXTRASPACE = 0;
    // luai_userstate* allow user-specific actions on threads.
    function luai_userstateopen(L) {
    }
    LuaConf.luai_userstateopen = luai_userstateopen;
    function luai_userstateclose(L) {
    }
    LuaConf.luai_userstateclose = luai_userstateclose;
    function luai_userstatethread(L, L1) {
    }
    LuaConf.luai_userstatethread = luai_userstatethread;
    function luai_userstatefree(L) {
    }
    LuaConf.luai_userstatefree = luai_userstatefree;
    function luai_userstateresume(L, n) {
    }
    LuaConf.luai_userstateresume = luai_userstateresume;
    function luai_userstateyield(L, n) {
    }
    LuaConf.luai_userstateyield = luai_userstateyield;
    // Length modifier for integer conversions in 'string.format'.
    LuaConf.LUA_INTFRMLEN = "l";
})(LuaConf || (LuaConf = {}));
// Java LuaLimits.java
//
// ** $Id: llimits.h,v 1.69.1.1 2007/12/27 13:02:25 roberto Exp $
// ** Limits, basic types, and some other `installation-dependent' definitions
// ** See Copyright Notice in lua.h
var LuaLimits;
(function (LuaLimits) {
    //typedef LUAI_UINT32 lu_int32;
    //typedef LUAI_UMEM lu_mem;
    //typedef LUAI_MEM l_mem;
    // chars used as small naturals (so that `char' is reserved for characters)
    //typedef unsigned char lu_byte;
    LuaLimits.MAX_SIZET = 2147483647 - 2; //uint - uint
    LuaLimits.MAX_LUMEM = 2147483647 - 2; //UInt32 - lu_mem - lu_mem - UInt32
    LuaLimits.MAX_INT = 2147483647 - 2; // maximum value of an int (-2 for safety)  - Int32
    //
    // ** conversion of pointer to integer
    // ** this is for hashing only; there is no problem if the integer
    // ** cannot hold the whole pointer value
    //
    ///#define IntPoint(p)  ((uint)(lu_mem)(p))
    // type to ensure maximum alignment
    //typedef LUAI_USER_ALIGNMENT_T L_Umaxalign;
    // result of a `usual argument conversion' over lua_Number
    //typedef LUAI_UACNUMBER l_uacNumber;
    // internal assertions for in-house debugging
    ///#if lua_assert
    // The Java port keeps the non-debug versions of the assertion helpers:
    // lua_assert is a no-op, check_exp simply returns its expression, and
    // api_check forwards to lua_assert.
    //[Conditional("DEBUG")]
    function lua_assert(c) {
    }
    LuaLimits.lua_assert = lua_assert;
    function check_exp(c, e) {
        return e;
    }
    LuaLimits.check_exp = check_exp;
    ///#endif
    //[Conditional("DEBUG")]
    function api_check(o, e) {
        lua_assert(e);
    }
    LuaLimits.api_check = api_check;
    ///#define UNUSED(x)	((void)(x))	/* to avoid warnings */
    // Java has cast_byte(int), cast_byte(long), cast_byte(boolean) and
    // cast_byte(double); all numeric types map to number here.
    function cast_byte(i) {
        if (typeof i === "boolean")
            return i ? 1 : 0; //lu_byte - lu_byte
        return Conv.toByte(i); //lu_byte
    }
    LuaLimits.cast_byte = cast_byte;
    // Java has cast_int(int), cast_int(long), cast_int(boolean),
    // cast_int(double) and cast_int(Object).
    function cast_int(i) {
        if (typeof i === "boolean")
            return i ? 1 : 0;
        if (typeof i === "number")
            return Conv.toInt(i);
        ClassType.Assert(false, "Can't convert int.");
        return ClassType.ConvertToInt32_object(i);
    }
    LuaLimits.cast_int = cast_int;
    function cast_int_instruction(i) {
        return ClassType.ConvertToInt32(i);
    }
    LuaLimits.cast_int_instruction = cast_int_instruction;
    // Java has cast_num(int), cast_num(long), cast_num(boolean) and
    // cast_num(Object).
    function cast_num(i) {
        if (typeof i === "boolean")
            return i ? 1 : 0; //lua_Number - lua_Number
        if (typeof i === "number")
            return Number(i); //lua_Number
        //FIXME:
        ClassType.Assert(false, "Can't convert number.");
        return ClassType.ConvertToSingle(i);
    }
    LuaLimits.cast_num = cast_num;
    //
    // ** type for virtual-machine instructions
    // ** must be an unsigned with (at least) 4 bytes (see details in lopcodes.h)
    //
    //typedef lu_int32 Instruction;
    // maximum stack for a Lua function
    LuaLimits.MAXSTACK = 250;
    // minimum size for the string table (must be power of 2)
    LuaLimits.MINSTRTABSIZE = 32;
    // minimum size for string buffer
    LuaLimits.LUA_MINBUFFER = 32;
    ///#if !lua_lock
    function lua_lock(L) {
    }
    LuaLimits.lua_lock = lua_lock;
    function lua_unlock(L) {
    }
    LuaLimits.lua_unlock = lua_unlock;
    ///#endif
    ///#if !luai_threadyield
    function luai_threadyield(L) {
        lua_unlock(L);
        lua_lock(L);
    }
    LuaLimits.luai_threadyield = luai_threadyield;
    ///#endif
    //
    // ** macro to control inclusion of some hard tests on stack reallocation
    //
    ///#ifndef HARDSTACKTESTS
    ///#define condhardstacktests(x)	((void)0)
    ///#else
    ///#define condhardstacktests(x)	x
    ///#endif
})(LuaLimits || (LuaLimits = {}));
// Java CLib.java.
//
// Java `char` is a UTF-16 code unit (a number): char[] is number[], and
// CharPtr.chars is number[].  Java String maps to the JavaScript string.
// The char/int overloads of the character helpers are merged into one
// number-parameter implementation.
var CLib;
(function (CLib) {
    // C-locale character classification, matching Lua 5.1's use of the
    // standard C library (the Java port used Character.isLetter etc., which is
    // Unicode-aware and makes bytes >= 128 valid identifier characters).
    // misc stuff needed for the compile
    function isalpha(c) {
        const ch = Conv.toChar(c);
        return ((ch >= 65) && (ch <= 90)) || ((ch >= 97) && (ch <= 122));
    }
    CLib.isalpha = isalpha;
    function iscntrl(c) {
        const ch = Conv.toChar(c);
        return ((ch >= 0x00) && (ch <= 0x1F)) || ((ch >= 0x7F) && (ch <= 0x9F));
    }
    CLib.iscntrl = iscntrl;
    function isdigit(c) {
        const ch = Conv.toChar(c);
        return (ch >= 48) && (ch <= 57);
    }
    CLib.isdigit = isdigit;
    function islower(c) {
        const ch = Conv.toChar(c);
        return (ch >= 97) && (ch <= 122);
    }
    CLib.islower = islower;
    // The int version (used by LuaStrLib), *not* the same as
    // ClassType.IsPunctuation.
    function ispunct(c) {
        return (c !== 32) && !isalnum(c);
    }
    CLib.ispunct = ispunct;
    function isspace(c) {
        const ch = Conv.toChar(c);
        return (ch === 32) || ((ch >= 0x09) && (ch <= 0x0D));
    }
    CLib.isspace = isspace;
    function isupper(c) {
        const ch = Conv.toChar(c);
        return (ch >= 65) && (ch <= 90);
    }
    CLib.isupper = isupper;
    function isalnum(c) {
        return isalpha(c) || isdigit(c);
    }
    CLib.isalnum = isalnum;
    function isxdigit(c) {
        const ch = Conv.toChar(c);
        return ((ch >= 48) && (ch <= 57)) || ((ch >= 65) && (ch <= 70)) || ((ch >= 97) && (ch <= 102));
    }
    CLib.isxdigit = isxdigit;
    function tolower(c) {
        const ch = Conv.toChar(c);
        return (ch >= 65 && ch <= 90) ? ch + 32 : ch;
    }
    CLib.tolower = tolower;
    function toupper(c) {
        const ch = Conv.toChar(c);
        return (ch >= 97 && ch <= 122) ? ch - 32 : ch;
    }
    CLib.toupper = toupper;
    function strtoul(s, end, base_) {
        try {
            end[0] = new CharPtr(s.chars, s.index);
            // skip over any leading whitespace
            while (end[0].get(0) === 32) { // ' '
                end[0] = end[0].next();
            }
            // ignore any leading 0x
            if ((end[0].get(0) === 48) && (end[0].get(1) === 120)) { // '0', 'x'
                end[0] = end[0].next().next();
            }
            else if ((end[0].get(0) === 48) && (end[0].get(1) === 88)) { // '0', 'X'
                end[0] = end[0].next().next();
            }
            // do we have a leading + or - sign?
            let negate = false;
            if (end[0].get(0) === 43) { // '+'
                end[0] = end[0].next();
            }
            else if (end[0].get(0) === 45) { // '-'
                negate = true;
                end[0] = end[0].next();
            }
            // loop through all chars
            let invalid = false;
            let had_digits = false;
            let result = 0; //ulong
            while (true) {
                // get this char
                const ch = end[0].get(0);
                // which digit is this?
                let this_digit = 0;
                if (isdigit(ch)) {
                    this_digit = ch - 48; // '0'
                }
                else if (isalpha(ch)) {
                    this_digit = tolower(ch) - 97 + 10; // 'a'
                }
                else {
                    break;
                }
                // is this digit valid?
                if (this_digit >= base_) {
                    invalid = true;
                }
                else {
                    had_digits = true;
                    result = result * base_ + this_digit; //ulong - ulong
                }
                end[0] = end[0].next();
            }
            // were any of the digits invalid?
            if (invalid || (!had_digits)) {
                end[0] = s;
                return 9223372036854775807; //Long.MAX_VALUE - UInt64.MaxValue
            }
            // if the value was a negative then negate it here
            if (negate) {
                result = -result; //ulong
            }
            // ok, we're done
            return result; //ulong
        }
        catch (e) {
            end[0] = s;
            return 0;
        }
    }
    CLib.strtoul = strtoul;
    function putchar(ch) {
        CLib.stdout.Write([ch & 0xff], 0, 1);
    }
    CLib.putchar = putchar;
    function isprint(c) {
        return (c >= 32) && (c <= 127);
    }
    CLib.isprint = isprint;
    // `argp` is a plain array (not a rest parameter) so the assignments are
    // visible to the caller.
    function parse_scanf(str, fmt, argp) {
        let parm_index = 0;
        let index = 0;
        while (fmt.get(index) !== 0) {
            if (fmt.get(index++) === 37) { // '%'
                switch (fmt.get(index++)) {
                    case 115: { // 's'
                        argp[parm_index++] = str;
                        break;
                    }
                    case 99: { // 'c'
                        argp[parm_index++] = ClassType.ConvertToChar(str);
                        break;
                    }
                    case 100: { // 'd'
                        argp[parm_index++] = ClassType.ConvertToInt32(str);
                        break;
                    }
                    case 108: { // 'l'
                        argp[parm_index++] = ClassType.ConvertToDouble(str, null);
                        break;
                    }
                    case 102: { // 'f'
                        argp[parm_index++] = ClassType.ConvertToDouble(str, null);
                        break;
                    }
                    //case 'p':
                    //    {
                    //        result += "(pointer)";
                    //        break;
                    //    }
                }
            }
        }
        return parm_index;
    }
    CLib.parse_scanf = parse_scanf;
    function printf(str, ...argv) {
        StreamProxy.Write(Tools.sprintf(str.toString(), ...argv));
    }
    CLib.printf = printf;
    function sprintf(buffer, str, ...argv) {
        const temp = Tools.sprintf(str.toString(), ...argv);
        strcpy(buffer, CharPtr.toCharPtr(temp));
    }
    CLib.sprintf = sprintf;
    function fprintf(stream, str, ...argv) {
        const result = Tools.sprintf(str.toString(), ...argv);
        const chars = Conv.stringToChars(result);
        const bytes = Conv.newInts(chars.length);
        for (let i = 0; i < chars.length; i++) {
            bytes[i] = Conv.toByte(chars[i]);
        }
        stream.Write(bytes, 0, bytes.length);
        return stream.writeError ? 0 : 1;
    }
    CLib.fprintf = fprintf;
    CLib.EXIT_SUCCESS = 0;
    CLib.EXIT_FAILURE = 1;
    function errno() {
        return -1; // todo: fix this - mjf
    }
    CLib.errno = errno;
    function strerror(error) {
        return CharPtr.toCharPtr("error #" + error); // todo: check how this works - mjf
        //FIXME:
    }
    CLib.strerror = strerror;
    function getenv(envname) {
        // todo: fix this - mjf
        //if (envname.Equals("LUA_PATH"))
        //return "MyPath";
        const result = process.env[envname.toString()] ?? null;
        return result !== null ? new CharPtr(result) : null;
    }
    CLib.getenv = getenv;
    class CharPtr {
        // Merged Java constructors: (), (String), (CharPtr), (CharPtr, int),
        // (char[]), (char[], int).
        constructor(strOrPtr, index) {
            if (typeof strOrPtr === "string") {
                this.chars = Conv.stringToChars(strOrPtr + "\0");
                this.index = 0;
            }
            else if (strOrPtr instanceof CharPtr) {
                this.chars = strOrPtr.chars;
                this.index = (index !== undefined) ? index : strOrPtr.index;
            }
            else if (Array.isArray(strOrPtr)) {
                this.chars = strOrPtr;
                this.index = (index !== undefined) ? index : 0;
            }
            else {
                this.chars = null;
                this.index = 0;
            }
        }
        //public char this[int offset] get
        get(offset) {
            return this.chars[this.index + offset];
        }
        //public char this[int offset] set
        set(offset, val) {
            this.chars[this.index + offset] = val;
        }
        //implicit operator CharPtr
        static toCharPtr(strOrChars) {
            return new CharPtr(strOrChars);
        }
        static plus(ptr, offsetOrPtr) {
            if (typeof offsetOrPtr === "number") {
                return new CharPtr(ptr.chars, ptr.index + offsetOrPtr);
            }
            let result = "";
            for (let i = 0; ptr.get(i) !== 0; i++) {
                result += String.fromCharCode(ptr.get(i));
            }
            for (let i = 0; offsetOrPtr.get(i) !== 0; i++) {
                result += String.fromCharCode(offsetOrPtr.get(i));
            }
            return new CharPtr(result);
        }
        static minus(ptr, offsetOrPtr) {
            if (typeof offsetOrPtr === "number") {
                return new CharPtr(ptr.chars, ptr.index - offsetOrPtr);
            }
            ClassType.Assert(ptr.chars === offsetOrPtr.chars);
            return ptr.index - offsetOrPtr.index;
        }
        inc() {
            this.index++;
        }
        dec() {
            this.index--;
        }
        next() {
            return new CharPtr(this.chars, this.index + 1);
        }
        prev() {
            return new CharPtr(this.chars, this.index - 1);
        }
        add(ofs) {
            return new CharPtr(this.chars, this.index + ofs);
        }
        sub(ofs) {
            return new CharPtr(this.chars, this.index - ofs);
        }
        //operator ==
        static isEqualChar(ptrOrCh, chOrPtr) {
            if (ptrOrCh instanceof CharPtr) {
                return ptrOrCh.get(0) === chOrPtr;
            }
            return chOrPtr.get(0) === ptrOrCh;
        }
        //operator !=
        static isNotEqualChar(ptrOrCh, chOrPtr) {
            if (ptrOrCh instanceof CharPtr) {
                return ptrOrCh.get(0) !== chOrPtr;
            }
            return chOrPtr.get(0) !== ptrOrCh;
        }
        //operator <
        static lessThan(ptr1, ptr2) {
            ClassType.Assert(ptr1.chars === ptr2.chars);
            return ptr1.index < ptr2.index;
        }
        //operator <=
        static lessEqual(ptr1, ptr2) {
            ClassType.Assert(ptr1.chars === ptr2.chars);
            return ptr1.index <= ptr2.index;
        }
        static greaterThan(ptr1, ptr2) {
            ClassType.Assert(ptr1.chars === ptr2.chars);
            return ptr1.index > ptr2.index;
        }
        //operator >=
        static greaterEqual(ptr1, ptr2) {
            ClassType.Assert(ptr1.chars === ptr2.chars);
            return ptr1.index >= ptr2.index;
        }
        //operator ==
        static isEqual(ptr1, ptr2) {
            const o1 = (ptr1 instanceof CharPtr) ? ptr1 : null;
            const o2 = (ptr2 instanceof CharPtr) ? ptr2 : null;
            if ((o1 === null) && (o2 === null)) {
                return true;
            }
            if (o1 === null) {
                return false;
            }
            if (o2 === null) {
                return false;
            }
            return (ptr1.chars === ptr2.chars) && (ptr1.index === ptr2.index);
        }
        //operator !=
        static isNotEqual(ptr1, ptr2) {
            return !(CharPtr.isEqual(ptr1, ptr2));
        }
        equals(o) {
            return CharPtr.isEqual(this, (o instanceof CharPtr) ? o : null);
        }
        hashCode() {
            return 0;
        }
        toString() {
            let result = "";
            for (let i = this.index; (i < this.chars.length) && (this.chars[i] !== 0); i++) {
                result += String.fromCharCode(this.chars[i]);
            }
            return result;
        }
    }
    CLib.CharPtr = CharPtr;
    function memcmp(ptr1, ptr2, size) {
        for (let i = 0; i < size; i++) {
            if (ptr1.get(i) !== ptr2.get(i)) {
                if (ptr1.get(i) < ptr2.get(i)) {
                    return -1;
                }
                else {
                    return 1;
                }
            }
        }
        return 0;
    }
    CLib.memcmp = memcmp;
    function memchr(ptr, c, count) {
        for (let i = 0; i < count; i++) {
            if (ptr.get(i) === c) {
                return new CharPtr(ptr.chars, ptr.index + i);
            }
        }
        return null;
    }
    CLib.memchr = memchr;
    function strpbrk(str, charset) {
        for (let i = 0; str.get(i) !== 0; i++) {
            for (let j = 0; charset.get(j) !== 0; j++) {
                if (str.get(i) === charset.get(j)) {
                    return new CharPtr(str.chars, str.index + i);
                }
            }
        }
        return null;
    }
    CLib.strpbrk = strpbrk;
    // find c in str
    function strchr(str, c) {
        for (let index = str.index; str.chars[index] !== 0; index++) {
            if (str.chars[index] === c) {
                return new CharPtr(str.chars, index);
            }
        }
        return null;
    }
    CLib.strchr = strchr;
    function strcpy(dst, src) {
        let i;
        for (i = 0; src.get(i) !== 0; i++) {
            dst.set(i, src.get(i));
        }
        dst.set(i, 0);
        return dst;
    }
    CLib.strcpy = strcpy;
    function strcat(dst, src) {
        let dst_index = 0;
        while (dst.get(dst_index) !== 0) {
            dst_index++;
        }
        let src_index = 0;
        while (src.get(src_index) !== 0) {
            dst.set(dst_index++, src.get(src_index++));
        }
        dst.set(dst_index++, 0);
        return dst;
    }
    CLib.strcat = strcat;
    function strncat(dst, src, count) {
        let dst_index = 0;
        while (dst.get(dst_index) !== 0) {
            dst_index++;
        }
        let src_index = 0;
        while ((src.get(src_index) !== 0) && (count-- > 0)) {
            dst.set(dst_index++, src.get(src_index++));
        }
        return dst;
    }
    CLib.strncat = strncat;
    function strcspn(str, charset) {
        //int index = str.ToString().IndexOfAny(charset.ToString().ToCharArray());
        let index = ClassType.IndexOfAny(str.toString(), Conv.stringToChars(charset.toString()));
        if (index < 0) {
            index = str.toString().length;
        }
        return index; //(uint)
    }
    CLib.strcspn = strcspn;
    function strncpy(dst, src, length) {
        let index = 0;
        while ((src.get(index) !== 0) && (index < length)) {
            dst.set(index, src.get(index));
            index++;
        }
        while (index < length) {
            dst.set(index++, 0);
        }
        return dst;
    }
    CLib.strncpy = strncpy;
    function strlen(str) {
        let index = 0;
        while (str.get(index) !== 0) {
            index++;
        }
        return index;
    }
    CLib.strlen = strlen;
    function fmod(a, b) {
        // C fmod: the result has the sign of the dividend (the Java port used
        // floor-based modulo here, which is Lua's `%` operator, not fmod).
        return a % b;
    }
    CLib.fmod = fmod;
    function modf(a, b) {
        // C modf: integral part truncated towards zero; fractional part has
        // the sign of the argument.
        const integral = Math.trunc(a);
        b[0] = integral;
        return a - integral;
    }
    CLib.modf = modf;
    function lmod(a, b) {
        return Conv.toLong(a) % Conv.toLong(b);
    }
    CLib.lmod = lmod;
    function getc(f) {
        return f.ReadByte();
    }
    CLib.getc = getc;
    function ungetc(c, f) {
        f.ungetc(c);
    }
    CLib.ungetc = ungetc;
    CLib.stdout = StreamProxy.OpenStandardOutput();
    CLib.stdin = StreamProxy.OpenStandardInput();
    CLib.stderr = StreamProxy.OpenStandardError();
    CLib.EOF = -1;
    function fputs(str, stream) {
        if (str == null)
            return;
        const chars = str.chars;
        let end = str.index;
        while (end < chars.length && chars[end] !== 0)
            end++;
        const bytes = [];
        for (let i = str.index; i < end; i++)
            bytes.push(chars[i] & 0xff);
        stream.Write(bytes, 0, bytes.length);
    }
    CLib.fputs = fputs;
    function feof(s) {
        return (s.isEof()) ? 1 : 0;
    }
    CLib.feof = feof;
    function fread(ptr, size, num, stream) {
        const num_bytes = num * size;
        try {
            if (num_bytes < 0)
                return 0; // Java: NegativeArraySizeException is caught
            const bytes = Conv.newInts(num_bytes);
            const result = stream.Read(bytes, 0, num_bytes);
            for (let i = 0; i < result; i++) {
                ptr.set(i, Conv.toChar(bytes[i]));
            }
            // Java int division (also throws for size == 0, caught below).
            return Conv.toInt(result / size);
        }
        catch (e) {
            return 0;
        }
    }
    CLib.fread = fread;
    function fwrite(ptr, size, num, stream) {
        const num_bytes = num * size;
        const bytes = Conv.newInts(num_bytes);
        for (let i = 0; i < num_bytes; i++) {
            bytes[i] = Conv.toByte(ptr.get(i));
        }
        try {
            stream.Write(bytes, 0, num_bytes);
            if (stream.writeError)
                return 0;
        }
        catch (e) {
            return 0;
        }
        return num;
    }
    CLib.fwrite = fwrite;
    function strcmp(s1, s2) {
        if (CharPtr.isEqual(s1, s2)) {
            return 0;
        }
        if (CharPtr.isEqual(s1, null)) {
            return -1;
        }
        if (CharPtr.isEqual(s2, null)) {
            return 1;
        }
        for (let i = 0;; i++) {
            if (s1.get(i) !== s2.get(i)) {
                if (s1.get(i) < s2.get(i)) {
                    return -1;
                }
                else {
                    return 1;
                }
            }
            if (s1.get(i) === 0) {
                return 0;
            }
        }
    }
    CLib.strcmp = strcmp;
    function fgets(str, stream) {
        // C fgets: read at most n-1 chars, stop after a newline or at EOF,
        // NUL-terminate, and return null if no character was read.
        let index = 0;
        const maxChars = str.chars.length - 1;
        try {
            while (index < maxChars) {
                const c = stream.ReadByte();
                if (c === -1) { // EOF
                    if (index === 0)
                        return null;
                    break;
                }
                str.set(index, Conv.toChar(c));
                index++;
                if (c === 10) { // '\n'
                    break;
                }
            }
        }
        catch (e) {
        }
        if (index < str.chars.length) {
            str.set(index, 0);
        }
        return str;
    }
    CLib.fgets = fgets;
    function frexp(x, expptr) {
        if (x === 0 || !isFinite(x)) {
            expptr[0] = 0;
            return x;
        }
        const sign = x < 0 ? -1 : 1;
        const ax = Math.abs(x);
        let e = Math.floor(Math.log2(ax)) + 1;
        let s = ax / Math.pow(2, e);
        if (s < 0.5) {
            s = s * 2;
            e = e - 1;
        }
        expptr[0] = e;
        return sign * s;
    }
    CLib.frexp = frexp;
    function ldexp(x, expptr) {
        return x * Math.pow(2, expptr);
    }
    CLib.ldexp = ldexp;
    function strstr(str, substr) {
        const index = str.toString().indexOf(substr.toString());
        if (index < 0) {
            return null;
        }
        return new CharPtr(CharPtr.plus(str, index));
    }
    CLib.strstr = strstr;
    function strrchr(str, ch) {
        const index = str.toString().lastIndexOf(String.fromCharCode(ch));
        if (index < 0) {
            return null;
        }
        return CharPtr.plus(str, index);
    }
    CLib.strrchr = strrchr;
    function fopen(filename, mode) {
        const str = filename.toString();
        let modeStr = "";
        for (let i = 0; mode.get(i) !== 0; i++) {
            modeStr += String.fromCharCode(mode.get(i));
        }
        try {
            const result = new StreamProxy(str, modeStr);
            if (result.isOK) {
                return result;
            }
            else {
                return null;
            }
        }
        catch (e) {
            return null;
        }
    }
    CLib.fopen = fopen;
    function freopen(filename, mode, stream) {
        try {
            stream.Flush();
            stream.Close();
        }
        catch (e) {
        }
        return fopen(filename, mode);
    }
    CLib.freopen = freopen;
    function fflush(stream) {
        stream.Flush();
    }
    CLib.fflush = fflush;
    function ferror(stream) {
        //FIXME:
        return 0; // todo: fix this - mjf
    }
    CLib.ferror = ferror;
    function fclose(stream) {
        stream.Close();
        return 0;
    }
    CLib.fclose = fclose;
    function tmpfile() {
        //new FileStream(Path.GetTempFileName(), FileMode.Create, FileAccess.ReadWrite);
        return StreamProxy.tmpfile();
    }
    CLib.tmpfile = tmpfile;
    // `argp` is a plain array (not a rest parameter) so parse_scanf can write
    // the results through to the caller.
    function fscanf(f, format, argp) {
        const fmt = format.toString();
        if (fmt === "%lf" || fmt === "%f") {
            // Read one floating point token from `f` (Lua's io.read("*n")).
            // The Java port read a line from stdin here, which made *n unusable
            // on files; this is the C fscanf("%lf") behaviour for ordinary
            // decimal numbers.
            let c = CLib.getc(f);
            while (c !== CLib.EOF && isspace(c)) {
                c = CLib.getc(f);
            }
            if (c === CLib.EOF)
                return 0;
            const chars = [];
            if (c === 43 /* '+' */ || c === 45 /* '-' */) {
                chars.push(c);
                c = CLib.getc(f);
            }
            if (!(isdigit(c) || c === 46 /* '.' */)) {
                if (c !== CLib.EOF)
                    ungetc(c, f);
                return 0;
            }
            while (c !== CLib.EOF) {
                if (isdigit(c) || c === 46) {
                    chars.push(c);
                    c = CLib.getc(f);
                }
                else if (c === 101 /* 'e' */ || c === 69 /* 'E' */) {
                    chars.push(c);
                    c = CLib.getc(f);
                    if (c === 43 || c === 45) {
                        chars.push(c);
                        c = CLib.getc(f);
                    }
                }
                else {
                    break;
                }
            }
            if (c !== CLib.EOF)
                ungetc(c, f);
            const str = Conv.charsToString(chars);
            if (str.length === 0 || isNaN(ClassType.ConvertToDouble(str, null))) {
                return 0;
            }
            argp[0] = ClassType.ConvertToDouble(str, null);
            return 1;
        }
        const buf = CharPtr.toCharPtr(Conv.newChars(4096));
        if (fgets(buf, f) === null)
            return 0;
        return parse_scanf(buf.toString(), format, argp);
    }
    CLib.fscanf = fscanf;
    function fseek(f, offset, origin) {
        return f.Seek(offset, origin);
    }
    CLib.fseek = fseek;
    function ftell(f) {
        return Conv.toInt(f.getPosition());
    }
    CLib.ftell = ftell;
    function clearerr(f) {
        //ClassType.Assert(false, "clearerr not implemented yet - mjf");
        return 0;
    }
    CLib.clearerr = clearerr;
    function setvbuf(stream, buffer, mode, size) {
        // Buffering is handled by Node; accept the setting as a no-op.
        return 0;
    }
    CLib.setvbuf = setvbuf;
    // Merged Java overloads:
    //   memcpy_char(char[] dst, int offset, char[] src, int length)
    //   memcpy_char(char[] dst, char[] src, int srcofs, int length)
    function memcpy_char(dst, arg1, arg2, length) {
        if (typeof arg1 === "number") {
            const offset = arg1;
            const src = arg2;
            for (let i = 0; i < length; i++) {
                dst[offset + i] = src[i];
            }
        }
        else {
            const src = arg1;
            const srcofs = arg2;
            for (let i = 0; i < length; i++) {
                dst[i] = src[srcofs + i];
            }
        }
    }
    CLib.memcpy_char = memcpy_char;
    function memcpy(ptr1, ptr2, size) {
        for (let i = 0; i < size; i++) {
            ptr1.set(i, ptr2.get(i));
        }
    }
    CLib.memcpy = memcpy;
    function VOID(f) {
        return f;
    }
    CLib.VOID = VOID;
    CLib.HUGE_VAL = Infinity; // C HUGE_VAL (the Java port used Double.MAX_VALUE)
    CLib.SHRT_MAX = 32767;
    CLib._IONBF = 0;
    CLib._IOFBF = 1;
    CLib._IOLBF = 2;
    CLib.SEEK_SET = 0;
    CLib.SEEK_CUR = 1;
    CLib.SEEK_END = 2;
    // one of the primary objectives of this port is to match the C version of Lua as closely as
    // possible. a key part of this is also matching the behaviour of the garbage collector, as
    // that affects the operation of things such as weak tables. in order for this to occur the
    // size of structures that are allocated must be reported as identical to their C++ equivelents.
    // that this means that variables such as global_State.totalbytes no longer indicate the true
    // amount of memory allocated.
    function GetUnmanagedSize(t) {
        return t.GetUnmanagedSize();
    }
    CLib.GetUnmanagedSize = GetUnmanagedSize;
})(CLib || (CLib = {}));
// Java LuaZIO.java
var LuaZIO;
(function (LuaZIO) {
    LuaZIO.EOZ = -1; // end of stream
    function char2int(c) {
        return c;
    }
    LuaZIO.char2int = char2int;
    function zgetc(z) {
        if (z.n-- > 0) {
            const ch = char2int(z.p.get(0));
            z.p.inc();
            return ch;
        }
        else {
            return luaZ_fill(z);
        }
    }
    LuaZIO.zgetc = zgetc;
    class Mbuffer {
        constructor() {
            this.buffer = new CLib.CharPtr();
            this.n = 0; /*uint*/
            this.buffsize = 0; /*uint*/
        }
    }
    LuaZIO.Mbuffer = Mbuffer;
    function luaZ_initbuffer(L, buff) {
        buff.buffer = null;
    }
    LuaZIO.luaZ_initbuffer = luaZ_initbuffer;
    function luaZ_buffer(buff) {
        return buff.buffer;
    }
    LuaZIO.luaZ_buffer = luaZ_buffer;
    function luaZ_sizebuffer(buff) {
        return buff.buffsize;
    }
    LuaZIO.luaZ_sizebuffer = luaZ_sizebuffer;
    function luaZ_bufflen(buff) {
        return buff.n;
    }
    LuaZIO.luaZ_bufflen = luaZ_bufflen;
    function luaZ_resetbuffer(buff) {
        buff.n = 0;
    }
    LuaZIO.luaZ_resetbuffer = luaZ_resetbuffer;
    function luaZ_resizebuffer(L, buff, size) {
        if (CLib.CharPtr.isEqual(buff.buffer, null)) {
            buff.buffer = new CLib.CharPtr();
        }
        const chars_ref = [null];
        chars_ref[0] = buff.buffer.chars;
        LuaMem.luaM_reallocvector_char(L, chars_ref, buff.buffsize, size, new ClassType(ClassType.TYPE_CHAR));
        buff.buffer.chars = chars_ref[0];
        buff.buffsize = buff.buffer.chars.length;
    }
    LuaZIO.luaZ_resizebuffer = luaZ_resizebuffer;
    function luaZ_freebuffer(L, buff) {
        luaZ_resizebuffer(L, buff, 0);
    }
    LuaZIO.luaZ_freebuffer = luaZ_freebuffer;
    // --------- Private Part ------------------
    class ZIO {
        constructor() {
            this.n = 0; /*uint*/ /* bytes still unread */
            this.p = null; /* current position in buffer */
            this.reader = null;
            this.data = null; /* additional data */
            this.L = null; /* Lua state (for reader) */
        }
    }
    LuaZIO.ZIO = ZIO;
    function luaZ_fill(z) {
        const size = [0]; //uint
        const L = z.L;
        LuaLimits.lua_unlock(L);
        const buff = z.reader.exec(L, z.data, size);
        LuaLimits.lua_lock(L);
        if (CLib.CharPtr.isEqual(buff, null) || size[0] === 0) {
            return LuaZIO.EOZ;
        }
        z.n = size[0] - 1;
        z.p = new CLib.CharPtr(buff);
        const result = char2int(z.p.get(0));
        z.p.inc();
        return result;
    }
    LuaZIO.luaZ_fill = luaZ_fill;
    function luaZ_lookahead(z) {
        if (z.n === 0) {
            if (luaZ_fill(z) === LuaZIO.EOZ) {
                return LuaZIO.EOZ;
            }
            else {
                z.n++; // luaZ_fill removed first byte; put back it
                z.p.dec();
            }
        }
        return char2int(z.p.get(0));
    }
    LuaZIO.luaZ_lookahead = luaZ_lookahead;
    function luaZ_init(L, z, reader, data) {
        z.L = L;
        z.reader = reader;
        z.data = data;
        z.n = 0;
        z.p = null;
    }
    LuaZIO.luaZ_init = luaZ_init;
    // --------------------------------------------------------------- read ---
    function luaZ_read(z, b, n) {
        b = new CLib.CharPtr(b);
        while (n !== 0) {
            if (luaZ_lookahead(z) === LuaZIO.EOZ) {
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
    LuaZIO.luaZ_read = luaZ_read;
    // ------------------------------------------------------------------------
    function luaZ_openspace(L, buff, n) {
        if (n > buff.buffsize) {
            if (n < LuaLimits.LUA_MINBUFFER) {
                n = LuaLimits.LUA_MINBUFFER;
            }
            luaZ_resizebuffer(L, buff, n);
        }
        return buff.buffer;
    }
    LuaZIO.luaZ_openspace = luaZ_openspace;
})(LuaZIO || (LuaZIO = {}));
// Java LuaLex.java
//
// ** $Id: llex.c,v 2.20.1.1 2007/12/27 13:02:25 roberto Exp $
// ** Lexical Analyzer
// ** See Copyright Notice in lua.h
var LuaLex;
(function (LuaLex) {
    LuaLex.FIRST_RESERVED = 257;
    // maximum length of a reserved word
    LuaLex.TOKEN_LEN = 9; // "function"
    /*
     * WARNING: if you change the order of this enumeration,
     * grep "ORDER RESERVED"
     */
    let RESERVED;
    (function (RESERVED) {
        /* terminal symbols denoted by reserved words */
        RESERVED.TK_AND = LuaLex.FIRST_RESERVED;
        RESERVED.TK_BREAK = LuaLex.FIRST_RESERVED + 1;
        RESERVED.TK_DO = LuaLex.FIRST_RESERVED + 2;
        RESERVED.TK_ELSE = LuaLex.FIRST_RESERVED + 3;
        RESERVED.TK_ELSEIF = LuaLex.FIRST_RESERVED + 4;
        RESERVED.TK_END = LuaLex.FIRST_RESERVED + 5;
        RESERVED.TK_FALSE = LuaLex.FIRST_RESERVED + 6;
        RESERVED.TK_FOR = LuaLex.FIRST_RESERVED + 7;
        RESERVED.TK_FUNCTION = LuaLex.FIRST_RESERVED + 8;
        RESERVED.TK_IF = LuaLex.FIRST_RESERVED + 9;
        RESERVED.TK_IN = LuaLex.FIRST_RESERVED + 10;
        RESERVED.TK_LOCAL = LuaLex.FIRST_RESERVED + 11;
        RESERVED.TK_NIL = LuaLex.FIRST_RESERVED + 12;
        RESERVED.TK_NOT = LuaLex.FIRST_RESERVED + 13;
        RESERVED.TK_OR = LuaLex.FIRST_RESERVED + 14;
        RESERVED.TK_REPEAT = LuaLex.FIRST_RESERVED + 15;
        RESERVED.TK_RETURN = LuaLex.FIRST_RESERVED + 16;
        RESERVED.TK_THEN = LuaLex.FIRST_RESERVED + 17;
        RESERVED.TK_TRUE = LuaLex.FIRST_RESERVED + 18;
        RESERVED.TK_UNTIL = LuaLex.FIRST_RESERVED + 19;
        RESERVED.TK_WHILE = LuaLex.FIRST_RESERVED + 20;
        /* other terminal symbols */
        RESERVED.TK_CONCAT = LuaLex.FIRST_RESERVED + 21;
        RESERVED.TK_DOTS = LuaLex.FIRST_RESERVED + 22;
        RESERVED.TK_EQ = LuaLex.FIRST_RESERVED + 23;
        RESERVED.TK_GE = LuaLex.FIRST_RESERVED + 24;
        RESERVED.TK_LE = LuaLex.FIRST_RESERVED + 25;
        RESERVED.TK_NE = LuaLex.FIRST_RESERVED + 26;
        RESERVED.TK_NUMBER = LuaLex.FIRST_RESERVED + 27;
        RESERVED.TK_NAME = LuaLex.FIRST_RESERVED + 28;
        RESERVED.TK_STRING = LuaLex.FIRST_RESERVED + 29;
        RESERVED.TK_EOS = LuaLex.FIRST_RESERVED + 30;
    })(RESERVED = LuaLex.RESERVED || (LuaLex.RESERVED = {}));
    // number of reserved words
    LuaLex.NUM_RESERVED = LuaLex.RESERVED.TK_WHILE - LuaLex.FIRST_RESERVED + 1;
    class SemInfo {
        constructor(copy) {
            this.r = 0; /*Double*/ /*lua_Number*/
            this.ts = null;
            if (copy !== undefined) {
                this.r = copy.r;
                this.ts = copy.ts;
            }
        }
    } /* semantics information */
    LuaLex.SemInfo = SemInfo;
    class Token {
        constructor(copy) {
            this.token = 0;
            this.seminfo = new LuaLex.SemInfo();
            if (copy !== undefined) {
                this.token = copy.token;
                this.seminfo = new LuaLex.SemInfo(copy.seminfo);
            }
        }
    }
    LuaLex.Token = Token;
    class LexState {
        constructor() {
            this.current = 0; /* current character (charint) */
            this.linenumber = 0; /* input line counter */
            this.lastline = 0; /* line of last token `consumed' */
            this.t = new Token(); /* current token */
            this.lookahead = new Token(); /* look ahead token */
            this.fs = null; /* `FuncState' is private to the parser */
            this.L = null;
            this.z = null; /* input stream */
            this.buff = null; /* buffer for tokens */
            this.source = null; /* current source name */
            this.decpoint = 0; /* locale decimal point */
        }
    }
    LuaLex.LexState = LexState;
    function next(ls) {
        ls.current = LuaZIO.zgetc(ls.z);
    }
    LuaLex.next = next;
    function currIsNewline(ls) {
        return (ls.current === 10 || ls.current === 13);
    }
    LuaLex.currIsNewline = currIsNewline;
    // Read the current character through a call so TypeScript does not keep a
    // literal narrowing of `ls.current` after `next(ls)` / `inclinenumber(ls)`.
    function current(ls) {
        return ls.current;
    }
    // ORDER RESERVED
    LuaLex.luaX_tokens = ["and", "break", "do", "else", "elseif", "end", "false", "for", "function", "if", "in", "local", "nil", "not", "or", "repeat", "return", "then", "true", "until", "while", "..", "...", "==", ">=", "<=", "~=", "<number>", "<name>", "<string>", "<eof>"];
    function save_and_next(ls) {
        save(ls, ls.current);
        next(ls);
    }
    LuaLex.save_and_next = save_and_next;
    function save(ls, c) {
        const b = ls.buff;
        if (b.n + 1 > b.buffsize) {
            let newsize; //uint
            if (b.buffsize >= LuaLimits.MAX_SIZET / 2) {
                luaX_lexerror(ls, CLib.CharPtr.toCharPtr("lexical element too long"), 0);
            }
            newsize = b.buffsize * 2;
            LuaZIO.luaZ_resizebuffer(ls.L, b, Conv.toInt(newsize));
        }
        b.buffer.set(b.n++, Conv.toChar(c));
    }
    function luaX_init(L) {
        let i;
        for (i = 0; i < LuaLex.NUM_RESERVED; i++) {
            const ts = LuaString.luaS_new(L, CLib.CharPtr.toCharPtr(LuaLex.luaX_tokens[i]));
            LuaString.luaS_fix(ts); // reserved words are never collected
            LuaLimits.lua_assert(LuaLex.luaX_tokens[i].length + 1 <= LuaLex.TOKEN_LEN);
            ts.getTsv().reserved = LuaLimits.cast_byte(i + 1); // reserved word
        }
    }
    LuaLex.luaX_init = luaX_init;
    LuaLex.MAXSRC = 80;
    function luaX_token2str(ls, token) {
        if (token < LuaLex.FIRST_RESERVED) {
            LuaLimits.lua_assert(token === Conv.toByte(token));
            return (CLib.iscntrl(token)) ? LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr("char(%d)"), token) : LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr("%c"), token);
        }
        else {
            return CLib.CharPtr.toCharPtr(LuaLex.luaX_tokens[Conv.toInt(token) - LuaLex.FIRST_RESERVED]);
        }
    }
    LuaLex.luaX_token2str = luaX_token2str;
    function txtToken(ls, token) {
        switch (token) {
            case RESERVED.TK_NAME:
            case RESERVED.TK_STRING:
            case RESERVED.TK_NUMBER: {
                save(ls, 0);
                return LuaZIO.luaZ_buffer(ls.buff);
            }
            default: {
                return luaX_token2str(ls, token);
            }
        }
    }
    LuaLex.txtToken = txtToken;
    function luaX_lexerror(ls, msg, token) {
        const buff = CLib.CharPtr.toCharPtr(Conv.newChars(LuaLex.MAXSRC));
        LuaObject.luaO_chunkid(buff, LuaObject.getstr(ls.source), LuaLex.MAXSRC);
        msg = LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr("%s:%d: %s"), buff, ls.linenumber, msg);
        if (token !== 0) {
            LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr("%s near " + LuaConf.getLUA_QS()), msg, txtToken(ls, token));
        }
        LuaDo.luaD_throw(ls.L, Lua.LUA_ERRSYNTAX);
    }
    LuaLex.luaX_lexerror = luaX_lexerror;
    function luaX_syntaxerror(ls, msg) {
        luaX_lexerror(ls, msg, ls.t.token);
    }
    LuaLex.luaX_syntaxerror = luaX_syntaxerror;
    function luaX_newstring(ls, str, l) {
        const L = ls.L;
        const ts = LuaString.luaS_newlstr(L, str, l);
        const o = LuaTable.luaH_setstr(L, ls.fs.h, ts); // entry for `str'
        if (LuaObject.ttisnil(o)) {
            LuaObject.setbvalue(o, 1); // make sure `str' will not be collected
        }
        return ts;
    }
    LuaLex.luaX_newstring = luaX_newstring;
    function inclinenumber(ls) {
        const old = ls.current;
        LuaLimits.lua_assert(currIsNewline(ls));
        next(ls); // skip `\n' or `\r'
        if (currIsNewline(ls) && ls.current !== old) {
            next(ls); // skip `\n\r' or `\r\n'
        }
        if (++ls.linenumber >= LuaLimits.MAX_INT) {
            luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("chunk has too many lines"));
        }
    }
    function luaX_setinput(L, ls, z, source) {
        ls.decpoint = 46; // '.'
        ls.L = L;
        ls.lookahead.token = RESERVED.TK_EOS; // no look-ahead token
        ls.z = z;
        ls.fs = null;
        ls.linenumber = 1;
        ls.lastline = 1;
        ls.source = source;
        LuaZIO.luaZ_resizebuffer(ls.L, ls.buff, LuaLimits.LUA_MINBUFFER); // initialize buffer
        next(ls); // read first char
    }
    LuaLex.luaX_setinput = luaX_setinput;
    //
    //		 ** =======================================================
    //		 ** LEXICAL ANALYZER
    //		 ** =======================================================
    //
    function check_next(ls, set) {
        if (CLib.CharPtr.isEqual(CLib.strchr(set, Conv.toChar(ls.current)), null)) {
            return 0;
        }
        save_and_next(ls);
        return 1;
    }
    function buffreplace(ls, from, to) {
        let n = LuaZIO.luaZ_bufflen(ls.buff); //uint
        const p = LuaZIO.luaZ_buffer(ls.buff);
        while ((n--) !== 0) {
            if (p.get(n) === from) {
                p.set(n, to);
            }
        }
    }
    function trydecpoint(ls, seminfo) {
        // format error: try to update decimal point separator
        // todo: add proper support for localeconv - mjf
        //lconv cv = localeconv();
        const old = ls.decpoint;
        ls.decpoint = 46; // '.' (cv ? cv.decimal_point[0] : '.');
        buffreplace(ls, old, ls.decpoint); // try updated decimal separator
        const r = [0];
        r[0] = seminfo.r;
        const ret = LuaObject.luaO_str2d(LuaZIO.luaZ_buffer(ls.buff), r);
        seminfo.r = r[0];
        if (ret === 0) {
            // format error with correct decimal point: no more options
            buffreplace(ls, ls.decpoint, 46); // undo change (for error message)
            luaX_lexerror(ls, CLib.CharPtr.toCharPtr("malformed number"), RESERVED.TK_NUMBER);
        }
    }
    // LUA_NUMBER
    function read_numeral(ls, seminfo) {
        LuaLimits.lua_assert(CLib.isdigit(ls.current));
        do {
            save_and_next(ls);
        } while (CLib.isdigit(ls.current) || ls.current === 46);
        if (check_next(ls, CLib.CharPtr.toCharPtr("Ee")) !== 0) { // `E'?
            check_next(ls, CLib.CharPtr.toCharPtr("+-")); // optional exponent sign
        }
        while (CLib.isalnum(ls.current) || ls.current === 95) {
            save_and_next(ls);
        }
        save(ls, 0);
        buffreplace(ls, 46, ls.decpoint); // follow locale for decimal point
        const r = [0];
        r[0] = seminfo.r;
        const ret = LuaObject.luaO_str2d(LuaZIO.luaZ_buffer(ls.buff), r);
        seminfo.r = r[0];
        if (ret === 0) { // format error?
            trydecpoint(ls, seminfo); // try to update decimal point separator
        }
    }
    function skip_sep(ls) {
        let count = 0;
        const s = ls.current;
        LuaLimits.lua_assert(s === 91 || s === 93);
        save_and_next(ls);
        while (ls.current === 61) {
            save_and_next(ls);
            count++;
        }
        return (ls.current === s) ? count : (-count) - 1;
    }
    function read_long_string(ls, seminfo, sep) {
        //int cont = 0;
        //(void)(cont);  /* avoid warnings when `cont' is not used */
        save_and_next(ls); // skip 2nd `['
        if (currIsNewline(ls)) { // string starts with a newline?
            inclinenumber(ls); // skip it
        }
        for (;;) {
            let endloop = false;
            switch (current(ls)) {
                case LuaZIO.EOZ: {
                    luaX_lexerror(ls, (seminfo !== null) ? CLib.CharPtr.toCharPtr("unfinished long string") : CLib.CharPtr.toCharPtr("unfinished long comment"), RESERVED.TK_EOS);
                    break; // to avoid warnings
                }
                case 93: {
                    if (skip_sep(ls) === sep) {
                        save_and_next(ls); // skip 2nd `]'
                        //goto endloop;
                        endloop = true;
                        break;
                    }
                    break;
                }
                case 10:
                case 13: {
                    save(ls, 10);
                    inclinenumber(ls);
                    if (seminfo === null) {
                        LuaZIO.luaZ_resetbuffer(ls.buff); // avoid wasting space
                    }
                    break;
                }
                default:
                    {
                        if (seminfo !== null) {
                            save_and_next(ls);
                        }
                        else {
                            next(ls);
                        }
                    }
                    break;
            }
            if (endloop) {
                break;
            }
        }
        //endloop:
        if (seminfo !== null) {
            seminfo.ts = luaX_newstring(ls, CLib.CharPtr.plus(LuaZIO.luaZ_buffer(ls.buff), (2 + sep)), (LuaZIO.luaZ_bufflen(ls.buff) - 2 * (2 + sep))); //(uint)
        }
    }
    function read_string(ls, del, seminfo) {
        save_and_next(ls);
        while (ls.current !== del) {
            switch (current(ls)) {
                case LuaZIO.EOZ: {
                    luaX_lexerror(ls, CLib.CharPtr.toCharPtr("unfinished string"), RESERVED.TK_EOS);
                    continue; // to avoid warnings
                }
                case 10:
                case 13: {
                    luaX_lexerror(ls, CLib.CharPtr.toCharPtr("unfinished string"), RESERVED.TK_STRING);
                    continue; // to avoid warnings
                }
                case 92: {
                    let c = 0;
                    next(ls); // do not save the `\'
                    switch (current(ls)) {
                        case 97: {
                            c = 7; //'\a'; FIXME:
                            break;
                        }
                        case 98: {
                            c = 8;
                            break;
                        }
                        case 102: {
                            c = 12;
                            break;
                        }
                        case 110: {
                            c = 10;
                            break;
                        }
                        case 114: {
                            c = 13;
                            break;
                        }
                        case 116: {
                            c = 9;
                            break;
                        }
                        case 118: {
                            c = 11; //'\v'; FIXME:
                            break;
                        }
                        case 10: // go through
                        case 13: {
                            save(ls, 10);
                            inclinenumber(ls);
                            continue;
                        }
                        case LuaZIO.EOZ: {
                            continue; // will raise an error next loop
                        }
                        default: {
                            if (!CLib.isdigit(ls.current)) {
                                save_and_next(ls); // handles \\, \", \', and \?
                            }
                            else {
                                // \xxx
                                let i = 0;
                                c = 0;
                                do {
                                    c = 10 * c + (ls.current - 48);
                                    next(ls);
                                } while (++i < 3 && CLib.isdigit(ls.current));
                                // C Lua's UCHAR_MAX is 255 (the Java port used Byte.MAX_VALUE = 127 by mistake).
                                if (c > 255) {
                                    luaX_lexerror(ls, CLib.CharPtr.toCharPtr("escape sequence too large"), RESERVED.TK_STRING);
                                }
                                save(ls, c);
                            }
                            continue;
                        }
                    }
                    save(ls, c);
                    next(ls);
                    continue;
                }
                default: {
                    save_and_next(ls);
                    break;
                }
            }
        }
        save_and_next(ls); // skip delimiter
        seminfo.ts = luaX_newstring(ls, CLib.CharPtr.plus(LuaZIO.luaZ_buffer(ls.buff), 1), LuaZIO.luaZ_bufflen(ls.buff) - 2);
    }
    function llex(ls, seminfo) {
        LuaZIO.luaZ_resetbuffer(ls.buff);
        for (;;) {
            switch (current(ls)) {
                case 10:
                case 13: {
                    inclinenumber(ls);
                    continue;
                }
                case 45: {
                    next(ls);
                    if (current(ls) !== 45) {
                        return 45;
                    }
                    // else is a comment
                    next(ls);
                    if (current(ls) === 91) {
                        const sep = skip_sep(ls);
                        LuaZIO.luaZ_resetbuffer(ls.buff); // `skip_sep' may dirty the buffer
                        if (sep >= 0) {
                            read_long_string(ls, null, sep); // long comment
                            LuaZIO.luaZ_resetbuffer(ls.buff);
                            continue;
                        }
                    }
                    // else short comment
                    while (!currIsNewline(ls) && current(ls) !== LuaZIO.EOZ) {
                        next(ls);
                    }
                    continue;
                }
                case 91:
                    {
                        const sep = skip_sep(ls);
                        if (sep >= 0) {
                            read_long_string(ls, seminfo, sep);
                            return RESERVED.TK_STRING;
                        }
                        else if (sep === -1) {
                            return 91;
                        }
                        else {
                            luaX_lexerror(ls, CLib.CharPtr.toCharPtr("invalid long string delimiter"), RESERVED.TK_STRING);
                        }
                    }
                    break;
                case 61: {
                    next(ls);
                    if (current(ls) !== 61) {
                        return 61;
                    }
                    else {
                        next(ls);
                        return RESERVED.TK_EQ;
                    }
                }
                case 60: {
                    next(ls);
                    if (current(ls) !== 61) {
                        return 60;
                    }
                    else {
                        next(ls);
                        return RESERVED.TK_LE;
                    }
                }
                case 62: {
                    next(ls);
                    if (current(ls) !== 61) {
                        return 62;
                    }
                    else {
                        next(ls);
                        return RESERVED.TK_GE;
                    }
                }
                case 126: {
                    next(ls);
                    if (current(ls) !== 61) {
                        return 126;
                    }
                    else {
                        next(ls);
                        return RESERVED.TK_NE;
                    }
                }
                case 34:
                case 39: {
                    read_string(ls, ls.current, seminfo);
                    return RESERVED.TK_STRING;
                }
                case 46: {
                    save_and_next(ls);
                    if (check_next(ls, CLib.CharPtr.toCharPtr(".")) !== 0) {
                        if (check_next(ls, CLib.CharPtr.toCharPtr(".")) !== 0) {
                            return RESERVED.TK_DOTS; //...
                        }
                        else {
                            return RESERVED.TK_CONCAT; //..
                        }
                    }
                    else if (!CLib.isdigit(ls.current)) {
                        return 46;
                    }
                    else {
                        read_numeral(ls, seminfo);
                        return RESERVED.TK_NUMBER;
                    }
                }
                case LuaZIO.EOZ: {
                    return RESERVED.TK_EOS;
                }
                default: {
                    if (CLib.isspace(ls.current)) {
                        LuaLimits.lua_assert(!currIsNewline(ls));
                        next(ls);
                        continue;
                    }
                    else if (CLib.isdigit(ls.current)) {
                        read_numeral(ls, seminfo);
                        return RESERVED.TK_NUMBER;
                    }
                    else if (CLib.isalpha(ls.current) || ls.current === 95) {
                        // identifier or reserved word
                        let ts;
                        do {
                            save_and_next(ls);
                        } while (CLib.isalnum(ls.current) || ls.current === 95);
                        ts = luaX_newstring(ls, LuaZIO.luaZ_buffer(ls.buff), LuaZIO.luaZ_bufflen(ls.buff));
                        if (ts.getTsv().reserved > 0) { // reserved word?
                            return ts.getTsv().reserved - 1 + LuaLex.FIRST_RESERVED;
                        }
                        else {
                            seminfo.ts = ts;
                            return RESERVED.TK_NAME;
                        }
                    }
                    else {
                        const c = ls.current;
                        next(ls);
                        return c; // single-char tokens (+ - /...)
                    }
                }
            }
        }
    }
    function luaX_next(ls) {
        ls.lastline = ls.linenumber;
        if (ls.lookahead.token !== RESERVED.TK_EOS) {
            // is there a look-ahead token?
            ls.t = new Token(ls.lookahead); // use this one
            ls.lookahead.token = RESERVED.TK_EOS; // and discharge it
        }
        else {
            ls.t.token = llex(ls, ls.t.seminfo); // read next token
        }
    }
    LuaLex.luaX_next = luaX_next;
    function luaX_lookahead(ls) {
        LuaLimits.lua_assert(ls.lookahead.token === RESERVED.TK_EOS);
        ls.lookahead.token = llex(ls, ls.lookahead.seminfo);
    }
    LuaLex.luaX_lookahead = luaX_lookahead;
})(LuaLex || (LuaLex = {}));
// Java LuaOpCodes.java
var LuaOpCodes;
(function (LuaOpCodes) {
    let OpMode;
    (function (OpMode) {
        OpMode[OpMode["iABC"] = 0] = "iABC";
        OpMode[OpMode["iABx"] = 1] = "iABx";
        OpMode[OpMode["iAsBx"] = 2] = "iAsBx";
    })(OpMode = LuaOpCodes.OpMode || (LuaOpCodes.OpMode = {}));
    // size and position of opcode arguments.
    LuaOpCodes.SIZE_C = 9;
    LuaOpCodes.SIZE_B = 9;
    LuaOpCodes.SIZE_Bx = (LuaOpCodes.SIZE_C + LuaOpCodes.SIZE_B);
    LuaOpCodes.SIZE_A = 8;
    LuaOpCodes.SIZE_OP = 6;
    LuaOpCodes.POS_OP = 0;
    LuaOpCodes.POS_A = (LuaOpCodes.POS_OP + LuaOpCodes.SIZE_OP);
    LuaOpCodes.POS_C = (LuaOpCodes.POS_A + LuaOpCodes.SIZE_A);
    LuaOpCodes.POS_B = (LuaOpCodes.POS_C + LuaOpCodes.SIZE_C);
    LuaOpCodes.POS_Bx = LuaOpCodes.POS_C;
    // limits for opcode arguments.
    LuaOpCodes.MAXARG_Bx = ((1 << LuaOpCodes.SIZE_Bx) - 1);
    LuaOpCodes.MAXARG_sBx = (LuaOpCodes.MAXARG_Bx >> 1); // `sBx' is signed
    LuaOpCodes.MAXARG_A = Conv.toLong(((1 << Conv.toInt(LuaOpCodes.SIZE_A)) - 1) & 0xffffffff);
    LuaOpCodes.MAXARG_B = Conv.toLong(((1 << Conv.toInt(LuaOpCodes.SIZE_B)) - 1) & 0xffffffff);
    LuaOpCodes.MAXARG_C = Conv.toLong(((1 << Conv.toInt(LuaOpCodes.SIZE_C)) - 1) & 0xffffffff);
    // creates a mask with `n' 1 bits at position `p'
    function MASK1(n, p) {
        return Conv.u32(((~((~0) << n)) << p) & 0xffffffff);
    }
    LuaOpCodes.MASK1 = MASK1;
    // creates a mask with `n' 0 bits at position `p'
    function MASK0(n, p) {
        return Conv.u32((~MASK1(n, p)) & 0xffffffff);
    }
    LuaOpCodes.MASK0 = MASK0;
    function GET_OPCODE(i) {
        if (typeof i === "number") {
            return longToOpCode((i >> LuaOpCodes.POS_OP) & MASK1(LuaOpCodes.SIZE_OP, 0));
        }
        return GET_OPCODE(i.get(0));
    }
    LuaOpCodes.GET_OPCODE = GET_OPCODE;
    function SET_OPCODE(i, o) {
        if (Array.isArray(i)) {
            i[0] = Conv.u32((i[0] & MASK0(LuaOpCodes.SIZE_OP, LuaOpCodes.POS_OP)) | ((o << LuaOpCodes.POS_OP) & MASK1(LuaOpCodes.SIZE_OP, LuaOpCodes.POS_OP)));
        }
        else {
            const c_ref = [i.codes[i.pc]];
            SET_OPCODE(c_ref, o);
            i.codes[i.pc] = c_ref[0];
        }
    }
    LuaOpCodes.SET_OPCODE = SET_OPCODE;
    function GETARG_A(i) {
        if (typeof i === "number") {
            return Conv.toInt((i >> LuaOpCodes.POS_A) & MASK1(LuaOpCodes.SIZE_A, 0));
        }
        return GETARG_A(i.get(0));
    }
    LuaOpCodes.GETARG_A = GETARG_A;
    function SETARG_A(i, u) {
        i.set(0, Conv.toLong((i.get(0) & MASK0(LuaOpCodes.SIZE_A, LuaOpCodes.POS_A)) | ((u << LuaOpCodes.POS_A) & MASK1(LuaOpCodes.SIZE_A, LuaOpCodes.POS_A))));
    }
    LuaOpCodes.SETARG_A = SETARG_A;
    function GETARG_B(i) {
        if (typeof i === "number") {
            return Conv.toInt((i >> LuaOpCodes.POS_B) & MASK1(LuaOpCodes.SIZE_B, 0));
        }
        return GETARG_B(i.get(0));
    }
    LuaOpCodes.GETARG_B = GETARG_B;
    function SETARG_B(i, b) {
        i.set(0, Conv.toLong((i.get(0) & MASK0(LuaOpCodes.SIZE_B, LuaOpCodes.POS_B)) | ((b << LuaOpCodes.POS_B) & MASK1(LuaOpCodes.SIZE_B, LuaOpCodes.POS_B))));
    }
    LuaOpCodes.SETARG_B = SETARG_B;
    function GETARG_C(i) {
        if (typeof i === "number") {
            return Conv.toInt((i >> LuaOpCodes.POS_C) & MASK1(LuaOpCodes.SIZE_C, 0));
        }
        return GETARG_C(i.get(0));
    }
    LuaOpCodes.GETARG_C = GETARG_C;
    function SETARG_C(i, b) {
        i.set(0, Conv.toLong((i.get(0) & MASK0(LuaOpCodes.SIZE_C, LuaOpCodes.POS_C)) | ((b << LuaOpCodes.POS_C) & MASK1(LuaOpCodes.SIZE_C, LuaOpCodes.POS_C))));
    }
    LuaOpCodes.SETARG_C = SETARG_C;
    function GETARG_Bx(i) {
        if (typeof i === "number") {
            return Conv.toInt((i >> LuaOpCodes.POS_Bx) & MASK1(LuaOpCodes.SIZE_Bx, 0));
        }
        return GETARG_Bx(i.get(0));
    }
    LuaOpCodes.GETARG_Bx = GETARG_Bx;
    function SETARG_Bx(i, b) {
        i.set(0, Conv.toLong((i.get(0) & MASK0(LuaOpCodes.SIZE_Bx, LuaOpCodes.POS_Bx)) | ((b << LuaOpCodes.POS_Bx) & MASK1(LuaOpCodes.SIZE_Bx, LuaOpCodes.POS_Bx))));
    }
    LuaOpCodes.SETARG_Bx = SETARG_Bx;
    function GETARG_sBx(i) {
        if (typeof i === "number") {
            return (GETARG_Bx(i) - LuaOpCodes.MAXARG_sBx);
        }
        return GETARG_sBx(i.get(0));
    }
    LuaOpCodes.GETARG_sBx = GETARG_sBx;
    function SETARG_sBx(i, b) {
        SETARG_Bx(i, b + LuaOpCodes.MAXARG_sBx);
    }
    LuaOpCodes.SETARG_sBx = SETARG_sBx;
    function CREATE_ABC(o, a, b, c) {
        return Conv.toInt((o << LuaOpCodes.POS_OP) | (a << LuaOpCodes.POS_A) | (b << LuaOpCodes.POS_B) | (c << LuaOpCodes.POS_C));
    }
    LuaOpCodes.CREATE_ABC = CREATE_ABC;
    function CREATE_ABx(o, a, bc) {
        return Conv.toInt((o << LuaOpCodes.POS_OP) | (a << LuaOpCodes.POS_A) | (bc << LuaOpCodes.POS_Bx));
    }
    LuaOpCodes.CREATE_ABx = CREATE_ABx;
    // Macros to operate RK indices
    // this bit 1 means constant (0 means register)
    LuaOpCodes.BITRK = (1 << (LuaOpCodes.SIZE_B - 1));
    // test whether value is a constant
    function ISK(x) {
        return x & LuaOpCodes.BITRK;
    }
    LuaOpCodes.ISK = ISK;
    // gets the index of the constant
    function INDEXK(r) {
        return r & (~LuaOpCodes.BITRK);
    }
    LuaOpCodes.INDEXK = INDEXK;
    LuaOpCodes.MAXINDEXRK = LuaOpCodes.BITRK - 1;
    // code a constant index as a RK value
    function RKASK(x) {
        return x | LuaOpCodes.BITRK;
    }
    LuaOpCodes.RKASK = RKASK;
    // invalid register that fits in 8 bits
    LuaOpCodes.NO_REG = Conv.toInt(LuaOpCodes.MAXARG_A);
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
    let OpCode;
    (function (OpCode) {
        OpCode[OpCode["OP_MOVE"] = 0] = "OP_MOVE";
        OpCode[OpCode["OP_LOADK"] = 1] = "OP_LOADK";
        OpCode[OpCode["OP_LOADBOOL"] = 2] = "OP_LOADBOOL";
        OpCode[OpCode["OP_LOADNIL"] = 3] = "OP_LOADNIL";
        OpCode[OpCode["OP_GETUPVAL"] = 4] = "OP_GETUPVAL";
        OpCode[OpCode["OP_GETGLOBAL"] = 5] = "OP_GETGLOBAL";
        OpCode[OpCode["OP_GETTABLE"] = 6] = "OP_GETTABLE";
        OpCode[OpCode["OP_SETGLOBAL"] = 7] = "OP_SETGLOBAL";
        OpCode[OpCode["OP_SETUPVAL"] = 8] = "OP_SETUPVAL";
        OpCode[OpCode["OP_SETTABLE"] = 9] = "OP_SETTABLE";
        OpCode[OpCode["OP_NEWTABLE"] = 10] = "OP_NEWTABLE";
        OpCode[OpCode["OP_SELF"] = 11] = "OP_SELF";
        OpCode[OpCode["OP_ADD"] = 12] = "OP_ADD";
        OpCode[OpCode["OP_SUB"] = 13] = "OP_SUB";
        OpCode[OpCode["OP_MUL"] = 14] = "OP_MUL";
        OpCode[OpCode["OP_DIV"] = 15] = "OP_DIV";
        OpCode[OpCode["OP_MOD"] = 16] = "OP_MOD";
        OpCode[OpCode["OP_POW"] = 17] = "OP_POW";
        OpCode[OpCode["OP_UNM"] = 18] = "OP_UNM";
        OpCode[OpCode["OP_NOT"] = 19] = "OP_NOT";
        OpCode[OpCode["OP_LEN"] = 20] = "OP_LEN";
        OpCode[OpCode["OP_CONCAT"] = 21] = "OP_CONCAT";
        OpCode[OpCode["OP_JMP"] = 22] = "OP_JMP";
        OpCode[OpCode["OP_EQ"] = 23] = "OP_EQ";
        OpCode[OpCode["OP_LT"] = 24] = "OP_LT";
        OpCode[OpCode["OP_LE"] = 25] = "OP_LE";
        OpCode[OpCode["OP_TEST"] = 26] = "OP_TEST";
        OpCode[OpCode["OP_TESTSET"] = 27] = "OP_TESTSET";
        OpCode[OpCode["OP_CALL"] = 28] = "OP_CALL";
        OpCode[OpCode["OP_TAILCALL"] = 29] = "OP_TAILCALL";
        OpCode[OpCode["OP_RETURN"] = 30] = "OP_RETURN";
        OpCode[OpCode["OP_FORLOOP"] = 31] = "OP_FORLOOP";
        OpCode[OpCode["OP_FORPREP"] = 32] = "OP_FORPREP";
        OpCode[OpCode["OP_TFORLOOP"] = 33] = "OP_TFORLOOP";
        OpCode[OpCode["OP_SETLIST"] = 34] = "OP_SETLIST";
        OpCode[OpCode["OP_CLOSE"] = 35] = "OP_CLOSE";
        OpCode[OpCode["OP_CLOSURE"] = 36] = "OP_CLOSURE";
        OpCode[OpCode["OP_VARARG"] = 37] = "OP_VARARG";
    })(OpCode = LuaOpCodes.OpCode || (LuaOpCodes.OpCode = {}));
    function opCodeToLong(code) {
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
    LuaOpCodes.opCodeToLong = opCodeToLong;
    function longToOpCode(code) {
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
    LuaOpCodes.longToOpCode = longToOpCode;
    let OpArgMask;
    (function (OpArgMask) {
        OpArgMask[OpArgMask["OpArgN"] = 0] = "OpArgN";
        OpArgMask[OpArgMask["OpArgU"] = 1] = "OpArgU";
        OpArgMask[OpArgMask["OpArgR"] = 2] = "OpArgR";
        OpArgMask[OpArgMask["OpArgK"] = 3] = "OpArgK";
    })(OpArgMask = LuaOpCodes.OpArgMask || (LuaOpCodes.OpArgMask = {}));
    // grep "ORDER OP" if you change these enums
    function getOpMode(m) {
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
    LuaOpCodes.getOpMode = getOpMode;
    function getBMode(m) {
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
    LuaOpCodes.getBMode = getBMode;
    function getCMode(m) {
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
    LuaOpCodes.getCMode = getCMode;
    function testAMode(m) {
        return luaP_opmodes[m] & (1 << 6);
    }
    LuaOpCodes.testAMode = testAMode;
    function testTMode(m) {
        return luaP_opmodes[m] & (1 << 7);
    }
    LuaOpCodes.testTMode = testTMode;
    // number of list items to accumulate before a SETLIST instruction
    LuaOpCodes.LFIELDS_PER_FLUSH = 50;
    // ORDER OP
    LuaOpCodes.luaP_opnames = [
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
    function opmode(t, a, b, c, m) {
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
    const luaP_opmodes = [opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABx), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABx), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABx), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iAsBx), opmode(1, 0, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(1, 0, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(1, 0, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpArgMask.OpArgK, LuaOpCodes.OpMode.iABC), opmode(1, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(1, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iAsBx), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgR, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iAsBx), opmode(1, 0, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpMode.iABC), opmode(0, 0, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABx), opmode(0, 1, LuaOpCodes.OpArgMask.OpArgU, LuaOpCodes.OpArgMask.OpArgN, LuaOpCodes.OpMode.iABC)];
    LuaOpCodes.NUM_OPCODES = OpCode.OP_VARARG;
})(LuaOpCodes || (LuaOpCodes = {}));
var LuaTM;
(function (LuaTM) {
    /*
     * WARNING: if you change the order of this enumeration,
     * grep "ORDER TM"
     */
    let TMS;
    (function (TMS) {
        TMS[TMS["TM_INDEX"] = 0] = "TM_INDEX";
        TMS[TMS["TM_NEWINDEX"] = 1] = "TM_NEWINDEX";
        TMS[TMS["TM_GC"] = 2] = "TM_GC";
        TMS[TMS["TM_MODE"] = 3] = "TM_MODE";
        TMS[TMS["TM_EQ"] = 4] = "TM_EQ";
        TMS[TMS["TM_ADD"] = 5] = "TM_ADD";
        TMS[TMS["TM_SUB"] = 6] = "TM_SUB";
        TMS[TMS["TM_MUL"] = 7] = "TM_MUL";
        TMS[TMS["TM_DIV"] = 8] = "TM_DIV";
        TMS[TMS["TM_MOD"] = 9] = "TM_MOD";
        TMS[TMS["TM_POW"] = 10] = "TM_POW";
        TMS[TMS["TM_UNM"] = 11] = "TM_UNM";
        TMS[TMS["TM_LEN"] = 12] = "TM_LEN";
        TMS[TMS["TM_LT"] = 13] = "TM_LT";
        TMS[TMS["TM_LE"] = 14] = "TM_LE";
        TMS[TMS["TM_CONCAT"] = 15] = "TM_CONCAT";
        TMS[TMS["TM_CALL"] = 16] = "TM_CALL";
        TMS[TMS["TM_N"] = 17] = "TM_N"; /* number of elements in the enum */
    })(TMS = LuaTM.TMS || (LuaTM.TMS = {}));
    function convertTMStoInt(tms) {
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
    LuaTM.convertTMStoInt = convertTMStoInt;
    function gfasttm(g, et, e) {
        return (et == null) ? null : ((et.flags & (1 << e)) != 0) ? null : luaT_gettm(et, e, g.tmname[e]);
    }
    LuaTM.gfasttm = gfasttm;
    function fasttm(l, et, e) {
        return gfasttm(LuaState.G(l), et, e);
    }
    LuaTM.fasttm = fasttm;
    LuaTM.luaT_typenames = [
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
    LuaTM.luaT_eventname = [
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
    function luaT_init(L) {
        let i;
        for (i = 0; i < TMS.TM_N; i++) {
            LuaState.G(L).tmname[i] = LuaString.luaS_new(L, LuaTM.luaT_eventname[i]);
            LuaString.luaS_fix(LuaState.G(L).tmname[i]); // never collect these names
        }
    }
    LuaTM.luaT_init = luaT_init;
    //
    //		 ** function to be used with macro "fasttm": optimized for absence of
    //		 ** tag methods
    //
    function luaT_gettm(events, event_, ename) {
        //const
        const tm = LuaTable.luaH_getstr(events, ename);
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
    LuaTM.luaT_gettm = luaT_gettm;
    function luaT_gettmbyobj(L, o, event_) {
        let mt;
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
    LuaTM.luaT_gettmbyobj = luaT_gettmbyobj;
})(LuaTM || (LuaTM = {}));
//
// ** $Id: lobject.c,v 2.22.1.1 2007/12/27 13:02:25 roberto Exp $
// ** Some generic functions over Lua objects
// ** See Copyright Notice in lua.h
//
var LuaObject;
(function (LuaObject) {
    // Shared GC hierarchy: LuaObject.ArrayElement/CommonHeader/GCheader are
    // aliases of the classes defined in GC.
    LuaObject.ArrayElement = GC.ArrayElement;
    LuaObject.CommonHeader = GC.CommonHeader;
    LuaObject.GCheader = GC.GCheader;
    // tags for values visible from Lua
    LuaObject.LAST_TAG = Lua.LUA_TTHREAD;
    LuaObject.NUM_TAGS = (LuaObject.LAST_TAG + 1);
    // ** Extra tags for non-values
    LuaObject.LUA_TPROTO = (LuaObject.LAST_TAG + 1);
    LuaObject.LUA_TUPVAL = (LuaObject.LAST_TAG + 2);
    LuaObject.LUA_TDEADKEY = (LuaObject.LAST_TAG + 3);
    /*
     ** Union of all Lua values
     */
    class Value /*struct ValueCls*/ {
        constructor(copy) {
            this.gc = null;
            this.p = null;
            this.n = 0; /*lua_Number*/
            this.b = 0;
            if (copy != null) {
                this.gc = copy.gc;
                this.p = copy.p;
                this.n = copy.n;
                this.b = copy.b;
            }
        }
        copyFrom(copy) {
            this.gc = copy.gc;
            this.p = copy.p;
            this.n = copy.n;
            this.b = copy.b;
        }
    }
    LuaObject.Value = Value;
    // ** Tagged Values
    ///#define TValuefields	Value value; int tt
    class TValue extends GC.ArrayElement {
        set_index(index) {
            this.index = index;
        }
        set_array(array) {
            this.values = array;
            ClassType.Assert(this.values != null);
        }
        //TValue this[int offset] get
        get(offset) {
            return this.values[this.index + offset];
        }
        //TValue this[uint offset] get
        //public TValue get(uint offset)
        //{
        //	return this.values[this.index + (int)offset];
        //}
        static plus(value, offset) {
            let tv;
            let ofs;
            if (typeof value === "number") {
                tv = offset;
                ofs = value;
            }
            else {
                tv = value;
                ofs = offset;
            }
            return tv.values[tv.index + ofs];
        }
        static minus(value, arg) {
            if (typeof arg === "number") {
                return value.values[value.index - arg];
            }
            else if (Array.isArray(arg)) {
                ClassType.Assert(value.values === arg);
                return value.index;
            }
            else {
                const b = arg;
                ClassType.Assert(value.values === b.values);
                return value.index - b.index;
            }
        }
        static lessThan(a, b) {
            ClassType.Assert(a.values === b.values);
            return a.index < b.index;
        }
        //operator <=
        static lessEqual(a, b) {
            ClassType.Assert(a.values === b.values);
            return a.index <= b.index;
        }
        //operator >
        static greaterThan(a, b) {
            ClassType.Assert(a.values === b.values);
            return a.index > b.index;
        }
        //operator >=
        static greaterEqual(a, b) {
            ClassType.Assert(a.values === b.values);
            return a.index >= b.index;
        }
        static inc(/*ref*/ value) {
            value[0] = value[0].get(1);
            return value[0].get(-1);
        }
        static dec(/*ref*/ value) {
            value[0] = value[0].get(-1);
            return value[0].get(1);
        }
        //implicit operator int
        static toInt(value) {
            return value.index;
        }
        constructor(a, b) {
            super();
            this.values = null;
            this.index = -1;
            this.value = new Value();
            this.tt = 0;
            if (a instanceof TValue) {
                this.values = a.values;
                this.index = a.index;
                this.value = new Value(a.value); // todo: do a shallow copy here
                this.tt = a.tt;
            }
            else if (a instanceof Value) {
                this.values = null;
                this.index = 0;
                this.value = new Value(a);
                this.tt = b;
            }
            else {
                this.values = null;
                this.index = 0;
                this.value = new Value();
                this.tt = 0;
            }
        }
    }
    LuaObject.TValue = TValue;
    // Macros to test type
    function ttisnil(o) {
        return (ttype(o) === Lua.LUA_TNIL);
    }
    LuaObject.ttisnil = ttisnil;
    function ttisnumber(o) {
        return (ttype(o) === Lua.LUA_TNUMBER);
    }
    LuaObject.ttisnumber = ttisnumber;
    function ttisstring(o) {
        return (ttype(o) === Lua.LUA_TSTRING);
    }
    LuaObject.ttisstring = ttisstring;
    function ttistable(o) {
        return (ttype(o) === Lua.LUA_TTABLE);
    }
    LuaObject.ttistable = ttistable;
    function ttisfunction(o) {
        return (ttype(o) === Lua.LUA_TFUNCTION);
    }
    LuaObject.ttisfunction = ttisfunction;
    function ttisboolean(o) {
        return (ttype(o) === Lua.LUA_TBOOLEAN);
    }
    LuaObject.ttisboolean = ttisboolean;
    function ttisuserdata(o) {
        return (ttype(o) === Lua.LUA_TUSERDATA);
    }
    LuaObject.ttisuserdata = ttisuserdata;
    function ttisthread(o) {
        return (ttype(o) === Lua.LUA_TTHREAD);
    }
    LuaObject.ttisthread = ttisthread;
    function ttislightuserdata(o) {
        return (ttype(o) === Lua.LUA_TLIGHTUSERDATA);
    }
    LuaObject.ttislightuserdata = ttislightuserdata;
    function ttype(o) {
        return o.tt;
    }
    LuaObject.ttype = ttype;
    function gcvalue(o) {
        return LuaLimits.check_exp(iscollectable(o), o.value.gc);
    }
    LuaObject.gcvalue = gcvalue;
    function pvalue(o) {
        return LuaLimits.check_exp(ttislightuserdata(o), o.value.p);
    }
    LuaObject.pvalue = pvalue;
    function nvalue(o) {
        return LuaLimits.check_exp(ttisnumber(o), o.value.n);
    }
    LuaObject.nvalue = nvalue;
    function rawtsvalue(o) {
        return LuaLimits.check_exp(ttisstring(o), o.value.gc.getTs());
    }
    LuaObject.rawtsvalue = rawtsvalue;
    function tsvalue(o) {
        return rawtsvalue(o).getTsv();
    }
    LuaObject.tsvalue = tsvalue;
    function rawuvalue(o) {
        return LuaLimits.check_exp(ttisuserdata(o), o.value.gc.getU());
    }
    LuaObject.rawuvalue = rawuvalue;
    function uvalue(o) {
        return rawuvalue(o).uv;
    }
    LuaObject.uvalue = uvalue;
    function clvalue(o) {
        return LuaLimits.check_exp(ttisfunction(o), o.value.gc.getCl());
    }
    LuaObject.clvalue = clvalue;
    function hvalue(o) {
        return LuaLimits.check_exp(ttistable(o), o.value.gc.getH());
    }
    LuaObject.hvalue = hvalue;
    function bvalue(o) {
        return LuaLimits.check_exp(ttisboolean(o), o.value.b);
    }
    LuaObject.bvalue = bvalue;
    function thvalue(o) {
        return LuaLimits.check_exp(ttisthread(o), o.value.gc.getTh());
    }
    LuaObject.thvalue = thvalue;
    function l_isfalse(o) {
        return (ttisnil(o) || (ttisboolean(o) && bvalue(o) === 0)) ? 1 : 0;
    }
    LuaObject.l_isfalse = l_isfalse;
    // ** for internal debug only
    function checkconsistency(obj) {
        LuaLimits.lua_assert(!iscollectable(obj) || (ttype(obj) === obj.value.gc.getGch().tt));
    }
    LuaObject.checkconsistency = checkconsistency;
    function checkliveness(g, obj) {
        LuaLimits.lua_assert(!iscollectable(obj) || ((ttype(obj) === obj.value.gc.getGch().tt) && !LuaGC.isdead(g, obj.value.gc)));
    }
    LuaObject.checkliveness = checkliveness;
    // Macros to set values
    function setnilvalue(obj) {
        obj.tt = Lua.LUA_TNIL;
    }
    LuaObject.setnilvalue = setnilvalue;
    function setnvalue(obj, x) {
        obj.value.n = x;
        obj.tt = Lua.LUA_TNUMBER;
    }
    LuaObject.setnvalue = setnvalue;
    function setpvalue(obj, x) {
        obj.value.p = x;
        obj.tt = Lua.LUA_TLIGHTUSERDATA;
    }
    LuaObject.setpvalue = setpvalue;
    function setbvalue(obj, x) {
        obj.value.b = x;
        obj.tt = Lua.LUA_TBOOLEAN;
    }
    LuaObject.setbvalue = setbvalue;
    function setsvalue(L, obj, x) {
        obj.value.gc = x;
        obj.tt = Lua.LUA_TSTRING;
        checkliveness(LuaState.G(L), obj);
    }
    LuaObject.setsvalue = setsvalue;
    function setuvalue(L, obj, x) {
        obj.value.gc = x;
        obj.tt = Lua.LUA_TUSERDATA;
        checkliveness(LuaState.G(L), obj);
    }
    LuaObject.setuvalue = setuvalue;
    function setthvalue(L, obj, x) {
        obj.value.gc = x;
        obj.tt = Lua.LUA_TTHREAD;
        checkliveness(LuaState.G(L), obj);
    }
    LuaObject.setthvalue = setthvalue;
    function setclvalue(L, obj, x) {
        obj.value.gc = x;
        obj.tt = Lua.LUA_TFUNCTION;
        checkliveness(LuaState.G(L), obj);
    }
    LuaObject.setclvalue = setclvalue;
    function sethvalue(L, obj, x) {
        obj.value.gc = x;
        obj.tt = Lua.LUA_TTABLE;
        checkliveness(LuaState.G(L), obj);
    }
    LuaObject.sethvalue = sethvalue;
    function setptvalue(L, obj, x) {
        obj.value.gc = x;
        obj.tt = LuaObject.LUA_TPROTO;
        checkliveness(LuaState.G(L), obj);
    }
    LuaObject.setptvalue = setptvalue;
    function setobj(L, obj1, obj2) {
        obj1.value.copyFrom(obj2.value);
        obj1.tt = obj2.tt;
        checkliveness(LuaState.G(L), obj1);
    }
    LuaObject.setobj = setobj;
    // ** different types of sets, according to destination
    // from stack to (same) stack
    ///#define setobjs2s	setobj
    function setobjs2s(L, obj, x) {
        setobj(L, obj, x);
    }
    LuaObject.setobjs2s = setobjs2s;
    //to stack (not from same stack)
    ///#define setobj2s	setobj
    function setobj2s(L, obj, x) {
        setobj(L, obj, x);
    }
    LuaObject.setobj2s = setobj2s;
    ///#define setsvalue2s	setsvalue
    function setsvalue2s(L, obj, x) {
        setsvalue(L, obj, x);
    }
    LuaObject.setsvalue2s = setsvalue2s;
    ///#define sethvalue2s	sethvalue
    function sethvalue2s(L, obj, x) {
        sethvalue(L, obj, x);
    }
    LuaObject.sethvalue2s = sethvalue2s;
    ///#define setptvalue2s	setptvalue
    function setptvalue2s(L, obj, x) {
        setptvalue(L, obj, x);
    }
    LuaObject.setptvalue2s = setptvalue2s;
    // from table to same table
    ///#define setobjt2t	setobj
    function setobjt2t(L, obj, x) {
        setobj(L, obj, x);
    }
    LuaObject.setobjt2t = setobjt2t;
    // to table
    ///#define setobj2t	setobj
    function setobj2t(L, obj, x) {
        setobj(L, obj, x);
    }
    LuaObject.setobj2t = setobj2t;
    // to new object
    ///#define setobj2n	setobj
    function setobj2n(L, obj, x) {
        setobj(L, obj, x);
    }
    LuaObject.setobj2n = setobj2n;
    ///#define setsvalue2n	setsvalue
    function setsvalue2n(L, obj, x) {
        setsvalue(L, obj, x);
    }
    LuaObject.setsvalue2n = setsvalue2n;
    function setttype(obj, tt) {
        obj.tt = tt;
    }
    LuaObject.setttype = setttype;
    function iscollectable(o) {
        return (ttype(o) >= Lua.LUA_TSTRING);
    }
    LuaObject.iscollectable = iscollectable;
    function getstr(ts) {
        return ts.str;
    }
    LuaObject.getstr = getstr;
    function svalue(o) {
        return getstr(rawtsvalue(o));
    }
    LuaObject.svalue = svalue;
    class Udata_uv extends GC.GCObject {
        constructor() {
            super(...arguments);
            this.metatable = null;
            this.env = null;
            this.len = 0; /*uint*/
        }
    }
    LuaObject.Udata_uv = Udata_uv;
    class Udata extends Udata_uv {
        constructor() {
            super();
            this.uv = null;
            //public L_Umaxalign dummy;  /* ensures maximum alignment for `local' udata */
            // in the original C code this was allocated alongside the structure memory. it would probably
            // be possible to still do that by allocating memory and pinning it down, but we can do the
            // same thing just as easily by allocating a seperate byte array for it instead.
            this.user_data = null;
            this.uv = this;
        }
    }
    LuaObject.Udata = Udata;
    //typedef TValue *StkId;  /* index to stack elements */
    /*
     ** String headers for string table
     */
    class TString_tsv extends GC.GCObject {
        constructor() {
            super(...arguments);
            this.reserved = 0;
            /*FIXME:*/
            this.hash = 0; /*int*/ /*uint*/
            this.len = 0; /*uint*/
        }
    }
    LuaObject.TString_tsv = TString_tsv;
    class TString extends TString_tsv {
        //public L_Umaxalign dummy;  /* ensures maximum alignment for strings */
        getTsv() {
            return this;
        }
        constructor(str) {
            super();
            this.str = null;
            if (str !== undefined) {
                this.str = str;
            }
        }
        toString() {
            return this.str.toString();
        } // for debugging
    }
    LuaObject.TString = TString;
    /*
     ** Function Prototypes
     */
    class Proto extends GC.GCObject {
        constructor() {
            super(...arguments);
            this.protos = null;
            this.index = 0;
            this.k = null; /* constants used by the function */
            this.code = null;
            this.p = null; /* functions defined inside the function */
            this.lineinfo = null; /* map from opcodes to source lines */
            this.locvars = null; /* information about local variables */
            this.upvalues = null; /* upvalue names */
            this.source = null;
            this.sizeupvalues = 0;
            this.sizek = 0; /* size of `k' */
            this.sizecode = 0;
            this.sizelineinfo = 0;
            this.sizep = 0; /* size of `p' */
            this.sizelocvars = 0;
            this.linedefined = 0;
            this.lastlinedefined = 0;
            this.gclist = null;
            this.nups = 0; /* number of upvalues */
            this.numparams = 0;
            this.is_vararg = 0;
            this.maxstacksize = 0;
        }
        //Proto this[int offset] get
        get(offset) {
            return this.protos[this.index + offset];
        }
    }
    LuaObject.Proto = Proto;
    // masks for new-style vararg
    LuaObject.VARARG_HASARG = 1;
    LuaObject.VARARG_ISVARARG = 2;
    LuaObject.VARARG_NEEDSARG = 4;
    class LocVar {
        constructor() {
            this.varname = null;
            this.startpc = 0; /* first point where variable is active */
            this.endpc = 0; /* first point where variable is dead */
        }
    }
    LuaObject.LocVar = LocVar;
    /*
     ** Upvalues
     */
    class UpVal extends GC.GCObject {
        constructor() {
            super(...arguments);
            this.u = new UpVal._u();
            this.v = null; /* points to stack or to its own value */
        }
    }
    LuaObject.UpVal = UpVal;
    (function (UpVal) {
        class _u {
            constructor() {
                this.value = new TValue(); /* the value (when closed) */
                this.l = new UpVal._u._l();
            }
        }
        UpVal._u = _u;
        (function (_u) {
            class _l {
                constructor() {
                    /* double linked list (when open) */
                    this.prev = null;
                    this.next = null;
                }
            }
            _u._l = _l;
        })(_u = UpVal._u || (UpVal._u = {}));
    })(UpVal = LuaObject.UpVal || (LuaObject.UpVal = {}));
    /*
     ** Closures
     */
    class ClosureHeader extends GC.GCObject {
        constructor() {
            super(...arguments);
            this.isC = 0;
            this.nupvalues = 0;
            this.gclist = null;
            this.env = null;
        }
    }
    LuaObject.ClosureHeader = ClosureHeader;
    class ClosureType {
        //implicit operator ClosureHeader
        static toClosureHeader(ctype) {
            return ctype.header;
        }
        constructor(header) {
            this.header = header;
        }
        getIsC() {
            return this.header.isC;
        }
        setIsC(val) {
            this.header.isC = val;
        }
        getNupvalues() {
            return this.header.nupvalues;
        }
        setNupvalues(val) {
            this.header.nupvalues = val;
        }
        getGclist() {
            return this.header.gclist;
        }
        setGclist(val) {
            this.header.gclist = val;
        }
        getEnv() {
            return this.header.env;
        }
        setEnv(val) {
            this.header.env = val;
        }
    }
    LuaObject.ClosureType = ClosureType;
    class CClosure extends ClosureType {
        constructor(header) {
            super(header);
            this.f = null;
            this.upvalue = null;
        }
    }
    LuaObject.CClosure = CClosure;
    class LClosure extends ClosureType {
        constructor(header) {
            super(header);
            this.p = null;
            this.upvals = null;
        }
    }
    LuaObject.LClosure = LClosure;
    class Closure extends ClosureHeader {
        constructor() {
            super();
            this.c = null;
            this.l = null;
            this.c = new CClosure(this);
            this.l = new LClosure(this);
        }
    }
    LuaObject.Closure = Closure;
    function iscfunction(o) {
        return ((ttype(o) === Lua.LUA_TFUNCTION) && (clvalue(o).c.getIsC() !== 0));
    }
    LuaObject.iscfunction = iscfunction;
    function isLfunction(o) {
        return ((ttype(o) === Lua.LUA_TFUNCTION) && (clvalue(o).c.getIsC() === 0));
    }
    LuaObject.isLfunction = isLfunction;
    /*
     ** Tables
     */
    class TKey_nk extends TValue {
        constructor(value, tt, next) {
            super(value, tt);
            this.next = null; /* for chaining */
            if (next !== undefined) {
                this.next = next;
            }
        }
    }
    LuaObject.TKey_nk = TKey_nk;
    class TKey {
        constructor(a, tt, next) {
            this.nk = new TKey_nk();
            if (a instanceof TKey) {
                this.nk = new TKey_nk(new Value(a.nk.value), a.nk.tt, a.nk.next);
            }
            else if (a instanceof Value) {
                this.nk = new TKey_nk(new Value(a), tt, next);
            }
            else {
                this.nk = new TKey_nk();
            }
        }
        getTvk() {
            return this.nk;
        }
    }
    LuaObject.TKey = TKey;
    class Node extends GC.ArrayElement {
        set_index(index) {
            this.index = index;
        }
        set_array(array) {
            this.values = array;
            ClassType.Assert(this.values != null);
        }
        constructor(a, b) {
            super();
            this.values = null;
            this.index = -1;
            this.id = Node.ids++;
            this.i_val = null;
            this.i_key = null;
            if (a instanceof Node) {
                this.values = a.values;
                this.index = a.index;
                this.i_val = new TValue(a.i_val);
                this.i_key = new TKey(a.i_key);
            }
            else if (a instanceof TValue) {
                this.values = [this];
                this.index = 0;
                this.i_val = a;
                this.i_key = b;
            }
            else {
                this.i_val = new TValue();
                this.i_key = new TKey();
            }
        }
        //Node this[int offset]
        get(offset) {
            return this.values[this.index + offset];
        }
        //Node this[uint offset]
        //public Node get(uint offset)
        //{
        //    return this.values[this.index + (int)offset];
        //}
        //operator -
        static minus(n1, n2) {
            ClassType.Assert(n1.values === n2.values);
            return n1.index - n2.index;
        }
        static inc(/*ref*/ node) {
            node[0] = node[0].get(1);
            return node[0].get(-1);
        }
        static dec(/*ref*/ node) {
            node[0] = node[0].get(-1);
            return node[0].get(1);
        }
        //operator >
        static greaterThan(n1, n2) {
            ClassType.Assert(n1.values === n2.values);
            return n1.index > n2.index;
        }
        //operator >=
        static greaterEqual(n1, n2) {
            ClassType.Assert(n1.values === n2.values);
            return n1.index >= n2.index;
        }
        //operator <
        static lessThan(n1, n2) {
            ClassType.Assert(n1.values === n2.values);
            return n1.index < n2.index;
        }
        //operator <=
        static lessEqual(n1, n2) {
            ClassType.Assert(n1.values === n2.values);
            return n1.index <= n2.index;
        }
        //operator ==
        static isEqual(n1, n2) {
            const o1 = (n1 instanceof Node) ? n1 : null;
            const o2 = (n2 instanceof Node) ? n2 : null;
            if ((o1 === null) && (o2 === null)) {
                return true;
            }
            if (o1 === null) {
                return false;
            }
            if (o2 === null) {
                return false;
            }
            if (n1.values !== n2.values) {
                return false;
            }
            return n1.index === n2.index;
        }
        //operator !=
        static isNotEqual(n1, n2) {
            //return !(n1 == n2);
            return !Node.isEqual(n1, n2);
        }
        equals(o) {
            //return this == (Node)o;
            return Node.isEqual(this, o);
        }
        hashCode() {
            return 0;
        }
    }
    Node.ids = 0;
    LuaObject.Node = Node;
    class Table extends GC.GCObject {
        constructor() {
            super(...arguments);
            this.flags = 0;
            /* 1<<p means tagmethod(p) is not present */
            this.lsizenode = 0; /* log2 of size of `node' array */
            this.metatable = null;
            this.array = null; /* array part */
            this.node = null;
            this.lastfree = 0; /* any free position is before this position */
            this.gclist = null;
            this.sizearray = 0; /* size of `array' array */
        }
    }
    LuaObject.Table = Table;
    // ** `module' operation for hashing (size is always a power of 2)
    ///#define lmod(s,size) \
    //    (check_exp((size&(size-1))==0, (cast(int, (s) & ((size)-1)))))
    function twoto(x) {
        return 1 << x;
    }
    LuaObject.twoto = twoto;
    function sizenode(t) {
        return twoto(t.lsizenode);
    }
    LuaObject.sizenode = sizenode;
    LuaObject.luaO_nilobject_ = new TValue(new Value(), Lua.LUA_TNIL);
    LuaObject.luaO_nilobject = LuaObject.luaO_nilobject_;
    function ceillog2(x) {
        return luaO_log2(Conv.toInt(x - 1)) + 1; //uint
    }
    LuaObject.ceillog2 = ceillog2;
    // ** converts an integer to a "floating point byte", represented as
    // ** (eeeeexxx), where the real value is (1xxx) * 2^(eeeee - 1) if
    // ** eeeee != 0 and (xxx) otherwise.
    function luaO_int2fb(x) {
        let e = 0; // expoent
        while (x >= 16) {
            x = (x + 1) >> 1;
            e++;
        }
        if (x < 8) {
            return Conv.toInt(x);
        }
        else {
            return ((e + 1) << 3) | (LuaLimits.cast_int(x) - 8);
        }
    }
    LuaObject.luaO_int2fb = luaO_int2fb;
    // converts back
    function luaO_fb2int(x) {
        const e = (x >> 3) & 31;
        if (e === 0) {
            return x;
        }
        else {
            return ((x & 7) + 8) << (e - 1);
        }
    }
    LuaObject.luaO_fb2int = luaO_fb2int;
    const log_2 = [0, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8];
    function luaO_log2(x) {
        let l = -1;
        while (x >= 256) {
            l += 8;
            x >>= 8;
        }
        return l + log_2[Conv.toInt(x)];
    }
    LuaObject.luaO_log2 = luaO_log2;
    function luaO_rawequalObj(t1, t2) {
        if (ttype(t1) !== ttype(t2)) {
            return 0;
        }
        else {
            switch (ttype(t1)) {
                case Lua.LUA_TNIL: {
                    return 1;
                }
                case Lua.LUA_TNUMBER: {
                    return LuaConf.luai_numeq(nvalue(t1), nvalue(t2)) ? 1 : 0;
                }
                case Lua.LUA_TBOOLEAN: {
                    return bvalue(t1) === bvalue(t2) ? 1 : 0; // boolean true must be 1....but not in C# !!
                }
                case Lua.LUA_TLIGHTUSERDATA: {
                    return pvalue(t1) === pvalue(t2) ? 1 : 0;
                }
                default: {
                    LuaLimits.lua_assert(iscollectable(t1));
                    return gcvalue(t1) === gcvalue(t2) ? 1 : 0;
                }
            }
        }
    }
    LuaObject.luaO_rawequalObj = luaO_rawequalObj;
    function luaO_str2d(s, result) {
        const endptr = [new CLib.CharPtr()];
        result[0] = LuaConf.lua_str2number(s, endptr); //out
        if (CLib.CharPtr.isEqual(endptr[0], s)) {
            return 0; // conversion failed
        }
        if (endptr[0].get(0) === 120 || endptr[0].get(0) === 88) { // maybe an hexadecimal constant?  'x' / 'X'
            result[0] = LuaLimits.cast_num(CLib.strtoul(s, endptr, 16)); //out
        }
        if (endptr[0].get(0) === 0) {
            return 1; // most common case
        }
        while (CLib.isspace(endptr[0].get(0))) {
            endptr[0] = endptr[0].next();
        }
        if (endptr[0].get(0) !== 0) {
            return 0; // invalid trailing characters?
        }
        return 1;
    }
    LuaObject.luaO_str2d = luaO_str2d;
    function pushstr(L, str) {
        setsvalue2s(L, L.top, LuaString.luaS_new(L, str));
        LuaDo.incr_top(L);
    }
    // this function handles only `%d', `%c', %f, %p, and `%s' formats
    function luaO_pushvfstring(L, fmt, ...argp) {
        let parm_index = 0;
        let n = 1;
        pushstr(L, CLib.CharPtr.toCharPtr(""));
        for (;;) {
            const e = CLib.strchr(fmt, 37); // '%'
            if (CLib.CharPtr.isEqual(e, null)) {
                break;
            }
            setsvalue2s(L, L.top, LuaString.luaS_newlstr(L, fmt, CLib.CharPtr.minus(e, fmt))); //(uint)
            LuaDo.incr_top(L);
            switch (e.get(1)) {
                case 115: { // 's'
                    const o = argp[parm_index++];
                    let s = (o instanceof CLib.CharPtr) ? o : null;
                    if (CLib.CharPtr.isEqual(s, null)) {
                        s = CLib.CharPtr.toCharPtr(String(o));
                    }
                    if (CLib.CharPtr.isEqual(s, null)) {
                        s = CLib.CharPtr.toCharPtr("(null)");
                    }
                    pushstr(L, s);
                    break;
                }
                case 99: { // 'c'
                    const buff = CLib.CharPtr.toCharPtr(Conv.newChars(2));
                    buff.set(0, Conv.toChar(argp[parm_index++]));
                    buff.set(1, 0);
                    pushstr(L, buff);
                    break;
                }
                case 100: { // 'd'
                    setnvalue(L.top, argp[parm_index++]);
                    LuaDo.incr_top(L);
                    break;
                }
                case 102: { // 'f'
                    setnvalue(L.top, argp[parm_index++]); //l_uacNumber
                    LuaDo.incr_top(L);
                    break;
                }
                case 112: { // 'p'
                    //CharPtr buff = new char[4*sizeof(void *) + 8]; /* should be enough space for a `%p' */
                    const arg = argp[parm_index++];
                    const buff = CLib.CharPtr.toCharPtr(Tools.sprintf("0x%08x", (arg != null) ? Tools.objectId(arg) : 0));
                    pushstr(L, buff);
                    break;
                }
                case 37: { // '%'
                    pushstr(L, CLib.CharPtr.toCharPtr("%"));
                    break;
                }
                default: {
                    const buff = CLib.CharPtr.toCharPtr(Conv.newChars(3));
                    buff.set(0, 37);
                    buff.set(1, e.get(1));
                    buff.set(2, 0);
                    pushstr(L, buff);
                    break;
                }
            }
            n += 2;
            fmt = CLib.CharPtr.plus(e, 2);
        }
        pushstr(L, fmt);
        LuaVM.luaV_concat(L, n + 1, LuaLimits.cast_int(TValue.minus(L.top, L.base_)) - 1);
        L.top = TValue.minus(L.top, n);
        return svalue(TValue.minus(L.top, 1));
    }
    LuaObject.luaO_pushvfstring = luaO_pushvfstring;
    function luaO_pushfstring(L, fmt, ...args) {
        return luaO_pushvfstring(L, fmt, ...args);
    }
    LuaObject.luaO_pushfstring = luaO_pushfstring;
    function luaO_chunkid(out_, source, bufflen) {
        //out_ = "";
        if (source.get(0) === 61) { // '='
            CLib.strncpy(out_, CLib.CharPtr.plus(source, 1), bufflen); // remove first char  - (int)
            out_.set(bufflen - 1, 0); // ensures null termination
        }
        else {
            // out = "source", or "...source"
            if (source.get(0) === 64) { // '@'
                let l; //uint
                source = source.next(); // skip the `@'
                bufflen -= (" '...' ".length + 1); //FIXME: - (uint)
                l = CLib.strlen(source); //(uint)
                CLib.strcpy(out_, CLib.CharPtr.toCharPtr(""));
                if (l > bufflen) {
                    source = CLib.CharPtr.plus(source, (l - bufflen)); // get last part of file name
                    CLib.strcat(out_, CLib.CharPtr.toCharPtr("..."));
                }
                CLib.strcat(out_, source);
            }
            else {
                // out = [string "string"]
                let len = CLib.strcspn(source, CLib.CharPtr.toCharPtr("\n\r")); // stop at first newline  - uint
                bufflen -= (" [string \"...\"] ".length + 1); //(uint)
                if (len > bufflen) {
                    len = bufflen;
                }
                CLib.strcpy(out_, CLib.CharPtr.toCharPtr("[string \""));
                if (source.get(len) !== 0) {
                    // must truncate?
                    CLib.strncat(out_, source, Conv.toInt(len));
                    CLib.strcat(out_, CLib.CharPtr.toCharPtr("..."));
                }
                else {
                    CLib.strcat(out_, source);
                }
                CLib.strcat(out_, CLib.CharPtr.toCharPtr("\"]"));
            }
        }
    }
    LuaObject.luaO_chunkid = luaO_chunkid;
})(LuaObject || (LuaObject = {}));
// Java LuaTable.java
//
// ** $Id: ltable.c,v 2.32.1.2 2007/12/28 15:32:23 roberto Exp $
// ** Lua tables (hash)
// ** See Copyright Notice in lua.h
//
var LuaTable;
(function (LuaTable) {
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
    function gnode(t, i) {
        return t.node[i];
    }
    LuaTable.gnode = gnode;
    function gkey(n) {
        return n.i_key.nk;
    }
    LuaTable.gkey = gkey;
    function gval(n) {
        return n.i_val;
    }
    LuaTable.gval = gval;
    function gnext(n) {
        return n.i_key.nk.next;
    }
    LuaTable.gnext = gnext;
    function gnext_set(n, v) {
        n.i_key.nk.next = v;
    }
    LuaTable.gnext_set = gnext_set;
    function key2tval(n) {
        return n.i_key.getTvk();
    }
    LuaTable.key2tval = key2tval;
    // ** max size of array part is 2^MAXBITS
    ///#if LUAI_BITSINT > 26
    LuaTable.MAXBITS = 26; // in the dotnet port LUAI_BITSINT is 32
    ///#else
    //public const int MAXBITS		= (LUAI_BITSINT-2);
    ///#endif
    LuaTable.MAXASIZE = (1 << LuaTable.MAXBITS);
    //public static Node gnode(Table t, int i)	{return t.node[i];}
    function hashpow2(t, n) {
        return gnode(t, Conv.toInt(CLib.lmod(n, LuaObject.sizenode(t))));
    }
    LuaTable.hashpow2 = hashpow2;
    function hashstr(t, str) {
        return hashpow2(t, str.getTsv().hash);
    }
    LuaTable.hashstr = hashstr;
    function hashboolean(t, p) {
        return hashpow2(t, p);
    }
    LuaTable.hashboolean = hashboolean;
    // ** for some types, it is better to avoid modulus by power of 2, as
    // ** they tend to have many 2 factors.
    function hashmod(t, n) {
        return gnode(t, (n % ((LuaObject.sizenode(t) - 1) | 1)));
    }
    LuaTable.hashmod = hashmod;
    function hashpointer(t, p) {
        // Java called p.hashCode(); Tools.objectId uses hashCode when present and
        // otherwise a stable identity id, so arbitrary JS objects are supported.
        return hashmod(t, Tools.objectId(p));
    }
    LuaTable.hashpointer = hashpointer;
    // ** number of ints inside a lua_Number
    LuaTable.numints = ClassType.GetNumInts(); //const
    //static const Node dummynode_ = {
    //{{null}, LUA_TNIL},  /* value */
    //{{{null}, LUA_TNIL, null}}  /* key */
    //};
    LuaTable.dummynode_ = new LuaObject.Node(new LuaObject.TValue(new LuaObject.Value(), Lua.LUA_TNIL), new LuaObject.TKey(new LuaObject.Value(), Lua.LUA_TNIL, null));
    LuaTable.dummynode = LuaTable.dummynode_;
    // ** hash for lua_Numbers
    function hashnum(t, n) {
        const a = ClassType.GetBytes(n);
        for (let i = 1; i < a.length; i++) {
            a[0] += a[i];
        }
        return hashmod(t, Conv.toInt(a[0] & 0xff));
    }
    // ** returns the `main' position of an element in a table (that is, the index
    // ** of its hash value)
    function mainposition(t, key) {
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
    function arrayindex(key) {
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
    function findindex(L, t, key) {
        let i;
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
    function luaH_next(L, t, key) {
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
    LuaTable.luaH_next = luaH_next;
    // ** {=============================================================
    // ** Rehash
    // ** ==============================================================
    function computesizes(nums, narray) {
        let i;
        let twotoi; // 2^i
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
    function countint(key, nums) {
        const k = arrayindex(key);
        if (0 < k && k <= LuaTable.MAXASIZE) {
            // is `key' an appropriate array index?
            nums[LuaObject.ceillog2(k)]++; // count as such
            return 1;
        }
        else {
            return 0;
        }
    }
    function numusearray(t, nums) {
        let lg;
        let ttlg; // 2^lg
        let ause = 0; // summation of `nums'
        let i = 1; // count to traverse all array keys
        for (lg = 0, ttlg = 1; lg <= LuaTable.MAXBITS; lg++, ttlg *= 2) {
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
    function numusehash(t, nums, pnasize) {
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
    function setarrayvector(L, t, size) {
        const array_ref = Conv.newArray(1, null);
        array_ref[0] = t.array;
        LuaMem.luaM_reallocvector_TValue(L, array_ref, t.sizearray, size, new ClassType(ClassType.TYPE_TVALUE)); //, TValue - ref
        t.array = array_ref[0];
        for (let i = t.sizearray; i < size; i++) {
            LuaObject.setnilvalue(t.array[i]);
        }
        t.sizearray = size;
    }
    function setnodevector(L, t, size) {
        let lsize;
        if (size === 0) {
            // no elements to hash part?
            t.node = [LuaTable.dummynode]; // use common `dummynode'
            lsize = 0;
        }
        else {
            let i;
            lsize = LuaObject.ceillog2(size);
            if (lsize > LuaTable.MAXBITS) {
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
    function resize(L, t, nasize, nhsize) {
        let i;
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
            const array_ref = Conv.newArray(1, null);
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
        if (LuaObject.Node.isNotEqual(nold[0], LuaTable.dummynode)) {
            LuaMem.luaM_freearray_Node(L, nold, new ClassType(ClassType.TYPE_NODE)); // free old array
        }
    }
    function luaH_resizearray(L, t, nasize) {
        const nsize = (LuaObject.Node.isEqual(t.node[0], LuaTable.dummynode)) ? 0 : LuaObject.sizenode(t);
        resize(L, t, nasize, nsize);
    }
    LuaTable.luaH_resizearray = luaH_resizearray;
    function rehash(L, t, ek) {
        const nasize = Conv.newInts(1);
        let na;
        const nums = Conv.newInts(LuaTable.MAXBITS + 1); // nums[i] = number of keys between 2^(i-1) and 2^i
        let i;
        let totaluse;
        for (i = 0; i <= LuaTable.MAXBITS; i++) {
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
    function luaH_new(L, narray, nhash) {
        const t = LuaMem.luaM_new_Table(L, new ClassType(ClassType.TYPE_TABLE));
        LuaGC.luaC_link(L, LuaState.obj2gco(t), Conv.toByte(Lua.LUA_TTABLE));
        t.metatable = null;
        t.flags = LuaLimits.cast_byte(~0);
        // temporary values (kept only if some malloc fails)
        t.array = null;
        t.sizearray = 0;
        t.lsizenode = 0;
        t.node = [LuaTable.dummynode];
        setarrayvector(L, t, narray);
        setnodevector(L, t, nhash);
        return t;
    }
    LuaTable.luaH_new = luaH_new;
    function luaH_free(L, t) {
        if (LuaObject.Node.isNotEqual(t.node[0], LuaTable.dummynode)) {
            LuaMem.luaM_freearray_Node(L, t.node, new ClassType(ClassType.TYPE_NODE));
        }
        LuaMem.luaM_freearray_TValue(L, t.array, new ClassType(ClassType.TYPE_TVALUE));
        LuaMem.luaM_free_Table(L, t, new ClassType(ClassType.TYPE_TABLE));
    }
    LuaTable.luaH_free = luaH_free;
    function getfreepos(t) {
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
    function newkey(L, t, key) {
        let mp = mainposition(t, key);
        if (!LuaObject.ttisnil(gval(mp)) || LuaObject.Node.isEqual(mp, LuaTable.dummynode)) {
            let othern;
            const n = getfreepos(t); // get a free place
            if (LuaObject.Node.isEqual(n, null)) {
                // cannot find a free place?
                rehash(L, t, key); // grow table
                return luaH_set(L, t, key); // re-insert key into grown table
            }
            LuaLimits.lua_assert(LuaObject.Node.isNotEqual(n, LuaTable.dummynode));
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
    function luaH_getnum(t, key) {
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
    LuaTable.luaH_getnum = luaH_getnum;
    // ** search function for strings
    function luaH_getstr(t, key) {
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
    LuaTable.luaH_getstr = luaH_getstr;
    // ** main search function
    function luaH_get(t, key) {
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
    LuaTable.luaH_get = luaH_get;
    function luaH_set(L, t, key) {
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
    LuaTable.luaH_set = luaH_set;
    function luaH_setnum(L, t, key) {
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
    LuaTable.luaH_setnum = luaH_setnum;
    function luaH_setstr(L, t, key) {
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
    LuaTable.luaH_setstr = luaH_setstr;
    function unbound_search(t, j) {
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
    LuaTable.unbound_search = unbound_search;
    // ** Try to find a boundary in table `t'. A `boundary' is an integer index
    // ** such that t[i] is non-nil and t[i+1] is nil (and 0 if t[1] is nil).
    function luaH_getn(t) {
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
        else if (LuaObject.Node.isEqual(t.node[0], LuaTable.dummynode)) { // hash part is empty?
            return Conv.toInt(j); // that is easy...
        }
        else {
            return unbound_search(t, j);
        }
    }
    LuaTable.luaH_getn = luaH_getn;
    ///#if defined(LUA_DEBUG)
    //Node *luaH_mainposition (const Table *t, const TValue *key) {
    //  return mainposition(t, key);
    //}
    //int luaH_isdummy (Node *n) { return n == dummynode; }
    ///#endif
})(LuaTable || (LuaTable = {}));
//
// ** $Id: lstate.c,v 2.36.1.2 2008/01/03 15:20:39 roberto Exp $
// ** Global State
// ** See Copyright Notice in lua.h
//
var LuaState;
(function (LuaState) {
    LuaState.GCObject = GC.GCObject;
    // table of globals
    function gt(L) {
        return L.l_gt;
    }
    LuaState.gt = gt;
    // registry
    function registry(L) {
        return G(L).l_registry;
    }
    LuaState.registry = registry;
    // extra stack space to handle TM calls and some other extras
    LuaState.EXTRA_STACK = 5;
    LuaState.BASIC_CI_SIZE = 8;
    LuaState.BASIC_STACK_SIZE = (2 * Lua.LUA_MINSTACK);
    class stringtable {
    }
    LuaState.stringtable = stringtable;
    /*
    ** informations about a call
    */
    class CallInfo extends GC.ArrayElement {
        constructor() {
            super(...arguments);
            this.values = null;
            this.index = -1;
        }
        set_index(index) {
            this.index = index;
        }
        set_array(array) {
            this.values = array;
            ClassType.Assert(this.values !== null);
        }
        get(offset) {
            return this.values[this.index + offset];
        }
        static plus(value, offset) {
            return value.values[value.index + offset];
        }
        static minus(value, arg) {
            if (typeof arg === "number") {
                return value.values[value.index - arg];
            }
            if (Array.isArray(arg)) {
                ClassType.Assert(value.values === arg);
                return value.index;
            }
            ClassType.Assert(value.values === arg.values);
            return value.index - arg.index;
        }
        static lessThan(ci1, ci2) {
            ClassType.Assert(ci1.values === ci2.values);
            return ci1.index < ci2.index;
        }
        static lessEqual(ci1, ci2) {
            ClassType.Assert(ci1.values === ci2.values);
            return ci1.index <= ci2.index;
        }
        static greaterThan(ci1, ci2) {
            ClassType.Assert(ci1.values === ci2.values);
            return ci1.index > ci2.index;
        }
        static greaterEqual(ci1, ci2) {
            ClassType.Assert(ci1.values === ci2.values);
            return ci1.index >= ci2.index;
        }
        static inc(/*ref*/ value) {
            value[0] = value[0].get(1);
            return value[0].get(-1);
        }
        static dec(/*ref*/ value) {
            value[0] = value[0].get(-1);
            return value[0].get(1);
        }
    }
    LuaState.CallInfo = CallInfo;
    function curr_func(L) {
        return (LuaObject.clvalue(L.ci.func));
    }
    LuaState.curr_func = curr_func;
    function ci_func(ci) {
        return (LuaObject.clvalue(ci.func));
    }
    LuaState.ci_func = ci_func;
    function f_isLua(ci) {
        return ci_func(ci).c.getIsC() === 0;
    }
    LuaState.f_isLua = f_isLua;
    function isLua(ci) {
        return (LuaObject.ttisfunction((ci).func) && f_isLua(ci));
    }
    LuaState.isLua = isLua;
    /*
     ** `global state', shared by all threads of this state
     */
    class global_State {
        constructor() {
            this.strt = new stringtable(); /* hash table for strings */
            this.buff = new LuaZIO.Mbuffer(); /* temporary buffer for string concatentation */
            this.l_registry = new LuaObject.TValue();
            this.uvhead = new LuaObject.UpVal(); /* head of double-linked list of all open upvalues */
            this.mt = Conv.newArray(LuaObject.NUM_TAGS, null); /* metatables for basic types */
            this.tmname = Conv.newArray(LuaTM.TMS.TM_N, null); // array with tag-method names
        }
    }
    LuaState.global_State = global_State;
    /*
     ** `per thread' state
     */
    class lua_State extends LuaState.GCObject {
        constructor() {
            super(...arguments);
            this.savedpc = new LuaCode.InstructionPtr(); /* `savedpc' of current function */
            this.l_gt = new LuaObject.TValue(); /* table of globals */
            this.env = new LuaObject.TValue(); /* temporary place for environments */
        }
    }
    LuaState.lua_State = lua_State;
    function G(L) {
        return L.l_G;
    }
    LuaState.G = G;
    function G_set(L, s) {
        L.l_G = s;
    }
    LuaState.G_set = G_set;
    class ArrayRef extends GC.ArrayElement {
        constructor(array_elements, array_index) {
            super();
            if (array_elements !== undefined) {
                this.array_elements = array_elements;
                this.array_index = array_index;
            }
            else {
                this.array_elements = null;
                this.array_index = 0;
            }
            this.vals = null;
            this.index = 0;
        }
        set(value) {
            this.array_elements[this.array_index] = value;
        }
        get() {
            return this.array_elements[this.array_index];
        }
        set_index(index) {
            this.index = index;
        }
        set_array(vals) {
            // don't actually need this
            this.vals = vals;
            ClassType.Assert(this.vals !== null);
        }
    }
    LuaState.ArrayRef = ArrayRef;
    class OpenValRef {
        constructor(L) {
            this.L = L;
        }
        set(value) {
            this.L.openupval = value;
        }
        get() {
            return this.L.openupval;
        }
    }
    LuaState.OpenValRef = OpenValRef;
    class RootGCRef {
        constructor(g) {
            this.g = g;
        }
        set(value) {
            this.g.rootgc = value;
        }
        get() {
            return this.g.rootgc;
        }
    }
    LuaState.RootGCRef = RootGCRef;
    class NextRef {
        constructor(header) {
            this.header = header;
        }
        set(value) {
            this.header.next = value;
        }
        get() {
            return this.header.next;
        }
    }
    LuaState.NextRef = NextRef;
    // macros to convert a GCObject into a specific value
    function rawgco2ts(o) {
        return LuaLimits.check_exp(o.getGch().tt === Lua.LUA_TSTRING, o.getTs());
    }
    LuaState.rawgco2ts = rawgco2ts;
    function gco2ts(o) {
        return (rawgco2ts(o).getTsv());
    }
    LuaState.gco2ts = gco2ts;
    function rawgco2u(o) {
        return LuaLimits.check_exp(o.getGch().tt === Lua.LUA_TUSERDATA, o.getU());
    }
    LuaState.rawgco2u = rawgco2u;
    function gco2u(o) {
        return (rawgco2u(o).uv);
    }
    LuaState.gco2u = gco2u;
    function gco2cl(o) {
        return LuaLimits.check_exp(o.getGch().tt === Lua.LUA_TFUNCTION, o.getCl());
    }
    LuaState.gco2cl = gco2cl;
    function gco2h(o) {
        return LuaLimits.check_exp(o.getGch().tt === Lua.LUA_TTABLE, o.getH());
    }
    LuaState.gco2h = gco2h;
    function gco2p(o) {
        return LuaLimits.check_exp(o.getGch().tt === LuaObject.LUA_TPROTO, o.getP());
    }
    LuaState.gco2p = gco2p;
    function gco2uv(o) {
        return LuaLimits.check_exp(o.getGch().tt === LuaObject.LUA_TUPVAL, o.getUv());
    }
    LuaState.gco2uv = gco2uv;
    function ngcotouv(o) {
        return LuaLimits.check_exp((o === null) || (o.getGch().tt === LuaObject.LUA_TUPVAL), o.getUv());
    }
    LuaState.ngcotouv = ngcotouv;
    function gco2th(o) {
        return LuaLimits.check_exp(o.getGch().tt === Lua.LUA_TTHREAD, o.getTh());
    }
    LuaState.gco2th = gco2th;
    // macro to convert any Lua object into a GCObject
    function obj2gco(v) {
        return v;
    }
    LuaState.obj2gco = obj2gco;
    function state_size(x, t) {
        return t.GetMarshalSizeOf() + LuaConf.LUAI_EXTRASPACE; //Marshal.SizeOf(x)
    }
    LuaState.state_size = state_size;
    function tostate(l) {
        ClassType.Assert(LuaConf.LUAI_EXTRASPACE === 0, "LUAI_EXTRASPACE not supported");
        return l;
    }
    LuaState.tostate = tostate;
    /*
     ** Main thread combines a thread state and the global state
     */
    class LG extends lua_State {
        constructor() {
            super(...arguments);
            this.g = new LuaState.global_State();
        }
        getL() {
            return this;
        }
    }
    LuaState.LG = LG;
    function stack_init(L1, L) {
        // initialize CallInfo array
        L1.base_ci = LuaMem.luaM_newvector_CallInfo(L, LuaState.BASIC_CI_SIZE, new ClassType(ClassType.TYPE_CALLINFO));
        L1.ci = L1.base_ci[0];
        L1.size_ci = LuaState.BASIC_CI_SIZE;
        L1.end_ci = L1.base_ci[L1.size_ci - 1];
        // initialize stack array
        L1.stack = LuaMem.luaM_newvector_TValue(L, LuaState.BASIC_STACK_SIZE + LuaState.EXTRA_STACK, new ClassType(ClassType.TYPE_TVALUE));
        L1.stacksize = LuaState.BASIC_STACK_SIZE + LuaState.EXTRA_STACK;
        L1.top = L1.stack[0];
        L1.stack_last = L1.stack[L1.stacksize - LuaState.EXTRA_STACK - 1];
        // initialize first ci
        L1.ci.func = L1.top;
        const top = Conv.newArray(1, null);
        top[0] = L1.top;
        const ret = LuaObject.TValue.inc(top); //ref - StkId
        L1.top = top[0];
        LuaObject.setnilvalue(ret); // `function' entry for this `ci'
        L1.base_ = L1.ci.base_ = L1.top;
        L1.ci.top = LuaObject.TValue.plus(L1.top, Lua.LUA_MINSTACK);
    }
    function freestack(L, L1) {
        LuaMem.luaM_freearray_CallInfo(L, L1.base_ci, new ClassType(ClassType.TYPE_CALLINFO));
        LuaMem.luaM_freearray_TValue(L, L1.stack, new ClassType(ClassType.TYPE_TVALUE));
    }
    //
    //		 ** open parts that may cause memory-allocation errors
    //
    function f_luaopen(L, ud) {
        const g = G(L);
        //UNUSED(ud);
        stack_init(L, L); // init stack
        LuaObject.sethvalue(L, gt(L), LuaTable.luaH_new(L, 0, 2)); // table of globals
        LuaObject.sethvalue(L, registry(L), LuaTable.luaH_new(L, 0, 2)); // registry
        LuaString.luaS_resize(L, LuaLimits.MINSTRTABSIZE); // initial size of string table
        LuaTM.luaT_init(L);
        LuaLex.luaX_init(L);
        LuaString.luaS_fix(LuaString.luaS_newliteral(L, CLib.CharPtr.toCharPtr(LuaMem.MEMERRMSG)));
        g.GCthreshold = 4 * g.totalbytes;
    }
    class f_luaopen_delegate {
        exec(L, ud) {
            f_luaopen(L, ud);
        }
    }
    LuaState.f_luaopen_delegate = f_luaopen_delegate;
    function preinit_state(L, g) {
        G_set(L, g);
        L.stack = null;
        L.stacksize = 0;
        L.errorJmp = null;
        L.hook = null;
        L.hookmask = 0;
        L.basehookcount = 0;
        L.allowhook = 1;
        LuaDebug.resethookcount(L);
        L.openupval = null;
        L.size_ci = 0;
        L.nCcalls = L.baseCcalls = 0;
        L.status = 0;
        L.base_ci = null;
        L.ci = null;
        L.savedpc = new LuaCode.InstructionPtr();
        L.errfunc = 0;
        LuaObject.setnilvalue(gt(L));
    }
    function close_state(L) {
        const g = G(L);
        LuaFunc.luaF_close(L, L.stack[0]); // close all upvalues for this thread
        LuaGC.luaC_freeall(L); // collect all objects
        LuaLimits.lua_assert(g.rootgc === obj2gco(L));
        LuaLimits.lua_assert(g.strt.nuse === 0);
        LuaMem.luaM_freearray_GCObject(L, G(L).strt.hash, new ClassType(ClassType.TYPE_GCOBJECT));
        LuaZIO.luaZ_freebuffer(L, g.buff);
        freestack(L, L);
        LuaLimits.lua_assert(g.totalbytes === CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LG))); //typeof(LG)
        //g.frealloc(g.ud, fromstate(L), (uint)state_size(typeof(LG)), 0);
    }
    //private
    function luaE_newthread(L) {
        //lua_State L1 = tostate(luaM_malloc(L, state_size(typeof(lua_State))));
        const L1 = LuaMem.luaM_new_lua_State(L, new ClassType(ClassType.TYPE_LUA_STATE));
        LuaGC.luaC_link(L, obj2gco(L1), Conv.toByte(Lua.LUA_TTHREAD));
        preinit_state(L1, G(L));
        stack_init(L1, L); // init stack
        LuaObject.setobj2n(L, gt(L1), gt(L)); // share table of globals
        L1.hookmask = L.hookmask;
        L1.basehookcount = L.basehookcount;
        L1.hook = L.hook;
        LuaDebug.resethookcount(L1);
        LuaLimits.lua_assert(LuaGC.iswhite(obj2gco(L1)));
        return L1;
    }
    LuaState.luaE_newthread = luaE_newthread;
    //private
    function luaE_freethread(L, L1) {
        LuaFunc.luaF_close(L1, L1.stack[0]); // close all upvalues for this thread
        LuaLimits.lua_assert(L1.openupval === null);
        LuaConf.luai_userstatefree(L1);
        freestack(L, L1);
        //luaM_freemem(L, fromstate(L1));
    }
    LuaState.luaE_freethread = luaE_freethread;
    function lua_newstate(f, ud) {
        let i;
        let L;
        let g;
        //object l = f(ud, null, 0, (uint)state_size(typeof(LG)));
        const l = f.exec(new ClassType(ClassType.TYPE_LG)); //typeof(LG)
        if (l === null) {
            return null;
        }
        L = tostate(l);
        g = ((L instanceof LG) ? L : null).g;
        L.next = null;
        L.tt = Lua.LUA_TTHREAD;
        g.currentwhite = Conv.toByte(LuaGC.bit2mask(LuaGC.WHITE0BIT, LuaGC.FIXEDBIT)); //lu_byte
        L.marked = LuaGC.luaC_white(g);
        let marked = L.marked; // can't pass properties in as ref - lu_byte
        const marked_ref = Conv.newInts(1);
        marked_ref[0] = marked;
        LuaGC.set2bits(marked_ref, LuaGC.FIXEDBIT, LuaGC.SFIXEDBIT); //ref
        marked = marked_ref[0];
        L.marked = marked;
        preinit_state(L, g);
        g.frealloc = f;
        g.ud = ud;
        g.mainthread = L;
        g.uvhead.u.l.prev = g.uvhead;
        g.uvhead.u.l.next = g.uvhead;
        g.GCthreshold = 0; // mark it as unfinished state
        g.strt.size = 0;
        g.strt.nuse = 0;
        g.strt.hash = null;
        LuaObject.setnilvalue(registry(L));
        LuaZIO.luaZ_initbuffer(L, g.buff);
        g.panic = null;
        g.gcstate = LuaGC.GCSpause;
        g.rootgc = obj2gco(L);
        g.sweepstrgc = 0;
        g.sweepgc = new RootGCRef(g);
        g.gray = null;
        g.grayagain = null;
        g.weak = null;
        g.tmudata = null;
        g.totalbytes = CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LG)); //typeof(LG) - uint
        g.gcpause = LuaConf.LUAI_GCPAUSE;
        g.gcstepmul = LuaConf.LUAI_GCMUL;
        g.gcdept = 0;
        for (i = 0; i < LuaObject.NUM_TAGS; i++) {
            g.mt[i] = null;
        }
        if (LuaDo.luaD_rawrunprotected(L, new f_luaopen_delegate(), null) !== 0) {
            // memory allocation error: free partial state
            close_state(L);
            L = null;
        }
        else {
            LuaConf.luai_userstateopen(L);
        }
        return L;
    }
    LuaState.lua_newstate = lua_newstate;
    function callallgcTM(L, ud) {
        //UNUSED(ud);
        LuaGC.luaC_callGCTM(L); // call GC metamethods for all udata
    }
    class callallgcTM_delegate {
        exec(L, ud) {
            callallgcTM(L, ud);
        }
    }
    LuaState.callallgcTM_delegate = callallgcTM_delegate;
    function lua_close(L) {
        L = G(L).mainthread; // only the main thread can be closed
        LuaLimits.lua_lock(L);
        LuaFunc.luaF_close(L, L.stack[0]); // close all upvalues for this thread
        LuaGC.luaC_separateudata(L, 1); // separate udata that have GC metamethods
        L.errfunc = 0; // no error function during GC metamethods
        do {
            // repeat until no more errors
            L.ci = L.base_ci[0];
            L.base_ = L.top = L.ci.base_;
            L.nCcalls = L.baseCcalls = 0;
        } while (LuaDo.luaD_rawrunprotected(L, new callallgcTM_delegate(), null) !== 0);
        LuaLimits.lua_assert(G(L).tmudata === null);
        LuaConf.luai_userstateclose(L);
        close_state(L);
    }
    LuaState.lua_close = lua_close;
})(LuaState || (LuaState = {}));
var LuaCode;
(function (LuaCode) {
    //
    // ** $Id: lcode.c,v 2.25.1.3 2007/12/28 15:32:23 roberto Exp $
    // ** Code generator for Lua
    // ** See Copyright Notice in lua.h
    //
    class InstructionPtr {
        constructor(codes, pc) {
            if (codes instanceof InstructionPtr) {
                this.codes = codes.codes;
                this.pc = codes.pc;
            }
            else if (codes !== undefined) {
                this.codes = codes;
                this.pc = pc;
            }
            else {
                this.codes = null;
                this.pc = -1;
            }
        }
        static Assign(ptr) {
            if (ptr === null) {
                return null;
            }
            return new InstructionPtr(ptr.codes, ptr.pc);
        }
        // UInt32 / Instruction this[int index]
        get(index) {
            return this.codes[this.pc + index];
        }
        set(index, val) {
            this.codes[this.pc + index] = val;
        }
        static inc(/*ref*/ ptr) {
            const result = new InstructionPtr(ptr[0].codes, ptr[0].pc);
            ptr[0].pc++;
            return result;
        }
        static dec(/*ref*/ ptr) {
            const result = new InstructionPtr(ptr[0].codes, ptr[0].pc);
            ptr[0].pc--;
            return result;
        }
        // operator <
        static lessThan(p1, p2) {
            ClassType.Assert(p1.codes === p2.codes);
            return p1.pc < p2.pc;
        }
        // operator >
        static greaterThan(p1, p2) {
            ClassType.Assert(p1.codes === p2.codes);
            return p1.pc > p2.pc;
        }
        // operator <=
        static lessEqual(p1, p2) {
            ClassType.Assert(p1.codes === p2.codes);
            return p1.pc < p2.pc;
        }
        // operator >=
        static greaterEqual(p1, p2) {
            ClassType.Assert(p1.codes === p2.codes);
            return p1.pc > p2.pc;
        }
    }
    LuaCode.InstructionPtr = InstructionPtr;
    //
    // ** Marks the end of a patch list. It is an invalid value both as an absolute
    // ** address, and as a list link (would link an element to itself).
    //
    LuaCode.NO_JUMP = (-1);
    /*
     ** grep "ORDER OPR" if you change these enums
     */
    let BinOpr;
    (function (BinOpr) {
        BinOpr[BinOpr["OPR_ADD"] = 0] = "OPR_ADD";
        BinOpr[BinOpr["OPR_SUB"] = 1] = "OPR_SUB";
        BinOpr[BinOpr["OPR_MUL"] = 2] = "OPR_MUL";
        BinOpr[BinOpr["OPR_DIV"] = 3] = "OPR_DIV";
        BinOpr[BinOpr["OPR_MOD"] = 4] = "OPR_MOD";
        BinOpr[BinOpr["OPR_POW"] = 5] = "OPR_POW";
        BinOpr[BinOpr["OPR_CONCAT"] = 6] = "OPR_CONCAT";
        BinOpr[BinOpr["OPR_NE"] = 7] = "OPR_NE";
        BinOpr[BinOpr["OPR_EQ"] = 8] = "OPR_EQ";
        BinOpr[BinOpr["OPR_LT"] = 9] = "OPR_LT";
        BinOpr[BinOpr["OPR_LE"] = 10] = "OPR_LE";
        BinOpr[BinOpr["OPR_GT"] = 11] = "OPR_GT";
        BinOpr[BinOpr["OPR_GE"] = 12] = "OPR_GE";
        BinOpr[BinOpr["OPR_AND"] = 13] = "OPR_AND";
        BinOpr[BinOpr["OPR_OR"] = 14] = "OPR_OR";
        BinOpr[BinOpr["OPR_NOBINOPR"] = 15] = "OPR_NOBINOPR";
    })(BinOpr = LuaCode.BinOpr || (LuaCode.BinOpr = {}));
    let UnOpr;
    (function (UnOpr) {
        UnOpr[UnOpr["OPR_MINUS"] = 0] = "OPR_MINUS";
        UnOpr[UnOpr["OPR_NOT"] = 1] = "OPR_NOT";
        UnOpr[UnOpr["OPR_LEN"] = 2] = "OPR_LEN";
        UnOpr[UnOpr["OPR_NOUNOPR"] = 3] = "OPR_NOUNOPR";
    })(UnOpr = LuaCode.UnOpr || (LuaCode.UnOpr = {}));
    function getcode(fs, e) {
        return new InstructionPtr(fs.f.code, e.u.s.info);
    }
    LuaCode.getcode = getcode;
    function luaK_codeAsBx(fs, o, A, sBx) {
        return LuaCode.luaK_codeABx(fs, o, A, sBx + LuaOpCodes.MAXARG_sBx);
    }
    LuaCode.luaK_codeAsBx = luaK_codeAsBx;
    function luaK_setmultret(fs, e) {
        LuaCode.luaK_setreturns(fs, e, Lua.LUA_MULTRET);
    }
    LuaCode.luaK_setmultret = luaK_setmultret;
    function hasjumps(e) {
        return e.t !== e.f;
    }
    LuaCode.hasjumps = hasjumps;
    function isnumeral(e) {
        return (e.k === LuaParser.expkind.VKNUM && e.t === LuaCode.NO_JUMP && e.f === LuaCode.NO_JUMP) ? 1 : 0;
    }
    function luaK_nil(fs, from, n) {
        let previous;
        if (fs.pc > fs.lasttarget) {
            // no jumps to current position?
            if (fs.pc === 0) {
                // function start?
                if (from >= fs.nactvar) {
                    return; // positions are already clean
                }
            }
            else {
                previous = new InstructionPtr(fs.f.code, fs.pc - 1);
                if (LuaOpCodes.GET_OPCODE(previous) === LuaOpCodes.OpCode.OP_LOADNIL) {
                    const pfrom = LuaOpCodes.GETARG_A(previous);
                    const pto = LuaOpCodes.GETARG_B(previous);
                    if (pfrom <= from && from <= pto + 1) {
                        // can connect both?
                        if (from + n - 1 > pto) {
                            LuaOpCodes.SETARG_B(previous, from + n - 1);
                        }
                        return;
                    }
                }
            }
        }
        luaK_codeABC(fs, LuaOpCodes.OpCode.OP_LOADNIL, from, from + n - 1, 0); // else no optimization
    }
    LuaCode.luaK_nil = luaK_nil;
    function luaK_jump(fs) {
        const jpc = fs.jpc; // save list of jumps to here
        const j = Conv.newInts(1);
        j[0] = 0;
        fs.jpc = LuaCode.NO_JUMP;
        j[0] = luaK_codeAsBx(fs, LuaOpCodes.OpCode.OP_JMP, 0, LuaCode.NO_JUMP);
        luaK_concat(fs, j, jpc); // keep them on hold  - ref
        return j[0];
    }
    LuaCode.luaK_jump = luaK_jump;
    function luaK_ret(fs, first, nret) {
        luaK_codeABC(fs, LuaOpCodes.OpCode.OP_RETURN, first, nret + 1, 0);
    }
    LuaCode.luaK_ret = luaK_ret;
    function condjump(fs, op, A, B, C) {
        luaK_codeABC(fs, op, A, B, C);
        return luaK_jump(fs);
    }
    function fixjump(fs, pc, dest) {
        const jmp = new InstructionPtr(fs.f.code, pc);
        const offset = dest - (pc + 1);
        LuaLimits.lua_assert(dest !== LuaCode.NO_JUMP);
        if (Math.abs(offset) > LuaOpCodes.MAXARG_sBx) {
            LuaLex.luaX_syntaxerror(fs.ls, CLib.CharPtr.toCharPtr("control structure too long"));
        }
        LuaOpCodes.SETARG_sBx(jmp, offset);
    }
    //
    // ** returns current `pc' and marks it as a jump target (to avoid wrong
    // ** optimizations with consecutive instructions not in the same basic block).
    //
    function luaK_getlabel(fs) {
        fs.lasttarget = fs.pc;
        return fs.pc;
    }
    LuaCode.luaK_getlabel = luaK_getlabel;
    function getjump(fs, pc) {
        const offset = LuaOpCodes.GETARG_sBx(fs.f.code[pc]);
        if (offset === LuaCode.NO_JUMP) { // point to itself represents end of list
            return LuaCode.NO_JUMP; // end of list
        }
        else {
            return (pc + 1) + offset; // turn offset into absolute position
        }
    }
    function getjumpcontrol(fs, pc) {
        const pi = new InstructionPtr(fs.f.code, pc);
        if (pc >= 1 && (LuaOpCodes.testTMode(LuaOpCodes.GET_OPCODE(pi.get(-1))) !== 0)) {
            return new InstructionPtr(pi.codes, pi.pc - 1);
        }
        else {
            return new InstructionPtr(pi.codes, pi.pc);
        }
    }
    //
    // ** check whether list has any jump that do not produce a value
    // ** (or produce an inverted value)
    //
    function need_value(fs, list) {
        for (; list !== LuaCode.NO_JUMP; list = getjump(fs, list)) {
            const i = getjumpcontrol(fs, list);
            if (LuaOpCodes.GET_OPCODE(i.get(0)) !== LuaOpCodes.OpCode.OP_TESTSET) {
                return 1;
            }
        }
        return 0; // not found
    }
    function patchtestreg(fs, node, reg) {
        const i = getjumpcontrol(fs, node);
        if (LuaOpCodes.GET_OPCODE(i.get(0)) !== LuaOpCodes.OpCode.OP_TESTSET) {
            return 0; // cannot patch other instructions
        }
        if (reg !== LuaOpCodes.NO_REG && reg !== LuaOpCodes.GETARG_B(i.get(0))) {
            LuaOpCodes.SETARG_A(i, reg);
        }
        else { // no register to put value or register already has the value
            i.set(0, Conv.toLong(LuaOpCodes.CREATE_ABC(LuaOpCodes.OpCode.OP_TEST, LuaOpCodes.GETARG_B(i.get(0)), 0, LuaOpCodes.GETARG_C(i.get(0))) & 0xffffffff)); //uint
        }
        return 1;
    }
    function removevalues(fs, list) {
        for (; list !== LuaCode.NO_JUMP; list = getjump(fs, list)) {
            patchtestreg(fs, list, LuaOpCodes.NO_REG);
        }
    }
    function patchlistaux(fs, list, vtarget, reg, dtarget) {
        while (list !== LuaCode.NO_JUMP) {
            const next = getjump(fs, list);
            if (patchtestreg(fs, list, reg) !== 0) {
                fixjump(fs, list, vtarget);
            }
            else {
                fixjump(fs, list, dtarget); // jump to default target
            }
            list = next;
        }
    }
    function dischargejpc(fs) {
        patchlistaux(fs, fs.jpc, fs.pc, LuaOpCodes.NO_REG, fs.pc);
        fs.jpc = LuaCode.NO_JUMP;
    }
    function luaK_patchlist(fs, list, target) {
        if (target === fs.pc) {
            luaK_patchtohere(fs, list);
        }
        else {
            LuaLimits.lua_assert(target < fs.pc);
            patchlistaux(fs, list, target, LuaOpCodes.NO_REG, target);
        }
    }
    LuaCode.luaK_patchlist = luaK_patchlist;
    function luaK_patchtohere(fs, list) {
        luaK_getlabel(fs);
        const jpc_ref = Conv.newInts(1);
        jpc_ref[0] = fs.jpc;
        luaK_concat(fs, jpc_ref, list); //ref
        fs.jpc = jpc_ref[0];
    }
    LuaCode.luaK_patchtohere = luaK_patchtohere;
    function luaK_concat(fs, l1, l2) {
        if (l2 === LuaCode.NO_JUMP) {
            return;
        }
        else if (l1[0] === LuaCode.NO_JUMP) {
            l1[0] = l2;
        }
        else {
            let list = l1[0];
            let next;
            while ((next = getjump(fs, list)) !== LuaCode.NO_JUMP) { // find last element
                list = next;
            }
            fixjump(fs, list, l2);
        }
    }
    LuaCode.luaK_concat = luaK_concat;
    function luaK_checkstack(fs, n) {
        const newstack = fs.freereg + n;
        if (newstack > fs.f.maxstacksize) {
            if (newstack >= LuaLimits.MAXSTACK) {
                LuaLex.luaX_syntaxerror(fs.ls, CLib.CharPtr.toCharPtr("function or expression too complex"));
            }
            fs.f.maxstacksize = LuaLimits.cast_byte(newstack);
        }
    }
    LuaCode.luaK_checkstack = luaK_checkstack;
    function luaK_reserveregs(fs, n) {
        luaK_checkstack(fs, n);
        fs.freereg += n;
    }
    LuaCode.luaK_reserveregs = luaK_reserveregs;
    function freereg(fs, reg) {
        if ((LuaOpCodes.ISK(reg) === 0) && reg >= fs.nactvar) {
            fs.freereg--;
            LuaLimits.lua_assert(reg === fs.freereg);
        }
    }
    function freeexp(fs, e) {
        if (e.k === LuaParser.expkind.VNONRELOC) {
            freereg(fs, e.u.s.info);
        }
    }
    function addk(fs, k, v) {
        const L = fs.L;
        const idx = LuaTable.luaH_set(L, fs.h, k);
        const f = fs.f;
        let oldsize = f.sizek;
        if (LuaObject.ttisnumber(idx)) {
            LuaLimits.lua_assert(LuaObject.luaO_rawequalObj(fs.f.k[LuaLimits.cast_int(LuaObject.nvalue(idx))], v));
            return LuaLimits.cast_int(LuaObject.nvalue(idx));
        }
        else {
            // constant not found; create a new entry
            LuaObject.setnvalue(idx, LuaLimits.cast_num(fs.nk));
            const k_ref = Conv.newArray(1, null);
            k_ref[0] = f.k;
            const sizek_ref = Conv.newInts(1);
            sizek_ref[0] = f.sizek;
            LuaMem.luaM_growvector_TValue(L, k_ref, fs.nk, sizek_ref, LuaOpCodes.MAXARG_Bx, CLib.CharPtr.toCharPtr("constant table overflow"), new ClassType(ClassType.TYPE_TVALUE)); //ref - ref
            f.sizek = sizek_ref[0];
            f.k = k_ref[0];
            while (oldsize < f.sizek) {
                LuaObject.setnilvalue(f.k[oldsize++]);
            }
            LuaObject.setobj(L, f.k[fs.nk], v);
            LuaGC.luaC_barrier(L, f, v);
            return fs.nk++;
        }
    }
    function luaK_stringK(fs, s) {
        const o = new LuaObject.TValue();
        LuaObject.setsvalue(fs.L, o, s);
        return addk(fs, o, o);
    }
    LuaCode.luaK_stringK = luaK_stringK;
    function luaK_numberK(fs, r) {
        const o = new LuaObject.TValue();
        LuaObject.setnvalue(o, r);
        return addk(fs, o, o);
    }
    LuaCode.luaK_numberK = luaK_numberK;
    function boolK(fs, b) {
        const o = new LuaObject.TValue();
        LuaObject.setbvalue(o, b);
        return addk(fs, o, o);
    }
    function nilK(fs) {
        const k = new LuaObject.TValue(), v = new LuaObject.TValue();
        LuaObject.setnilvalue(v);
        // cannot use nil as key; instead use table itself to represent nil
        LuaObject.sethvalue(fs.L, k, fs.h);
        return addk(fs, k, v);
    }
    function luaK_setreturns(fs, e, nresults) {
        if (e.k === LuaParser.expkind.VCALL) {
            // expression is an open function call?
            LuaOpCodes.SETARG_C(getcode(fs, e), nresults + 1);
        }
        else if (e.k === LuaParser.expkind.VVARARG) {
            LuaOpCodes.SETARG_B(getcode(fs, e), nresults + 1);
            LuaOpCodes.SETARG_A(getcode(fs, e), fs.freereg);
            luaK_reserveregs(fs, 1);
        }
    }
    LuaCode.luaK_setreturns = luaK_setreturns;
    function luaK_setoneret(fs, e) {
        if (e.k === LuaParser.expkind.VCALL) {
            // expression is an open function call?
            e.k = LuaParser.expkind.VNONRELOC;
            e.u.s.info = LuaOpCodes.GETARG_A(getcode(fs, e));
        }
        else if (e.k === LuaParser.expkind.VVARARG) {
            LuaOpCodes.SETARG_B(getcode(fs, e), 2);
            e.k = LuaParser.expkind.VRELOCABLE; // can relocate its simple result
        }
    }
    LuaCode.luaK_setoneret = luaK_setoneret;
    function luaK_dischargevars(fs, e) {
        switch (e.k) {
            case LuaParser.expkind.VLOCAL: {
                e.k = LuaParser.expkind.VNONRELOC;
                break;
            }
            case LuaParser.expkind.VUPVAL: {
                e.u.s.info = luaK_codeABC(fs, LuaOpCodes.OpCode.OP_GETUPVAL, 0, e.u.s.info, 0);
                e.k = LuaParser.expkind.VRELOCABLE;
                break;
            }
            case LuaParser.expkind.VGLOBAL: {
                e.u.s.info = luaK_codeABx(fs, LuaOpCodes.OpCode.OP_GETGLOBAL, 0, e.u.s.info);
                e.k = LuaParser.expkind.VRELOCABLE;
                break;
            }
            case LuaParser.expkind.VINDEXED: {
                freereg(fs, e.u.s.aux);
                freereg(fs, e.u.s.info);
                e.u.s.info = luaK_codeABC(fs, LuaOpCodes.OpCode.OP_GETTABLE, 0, e.u.s.info, e.u.s.aux);
                e.k = LuaParser.expkind.VRELOCABLE;
                break;
            }
            case LuaParser.expkind.VVARARG:
            case LuaParser.expkind.VCALL: {
                luaK_setoneret(fs, e);
                break;
            }
            default: {
                break; // there is one value available (somewhere)
            }
        }
    }
    LuaCode.luaK_dischargevars = luaK_dischargevars;
    function code_label(fs, A, b, jump) {
        luaK_getlabel(fs); // those instructions may be jump targets
        return luaK_codeABC(fs, LuaOpCodes.OpCode.OP_LOADBOOL, A, b, jump);
    }
    function discharge2reg(fs, e, reg) {
        luaK_dischargevars(fs, e);
        switch (e.k) {
            case LuaParser.expkind.VNIL: {
                luaK_nil(fs, reg, 1);
                break;
            }
            case LuaParser.expkind.VFALSE:
            case LuaParser.expkind.VTRUE: {
                luaK_codeABC(fs, LuaOpCodes.OpCode.OP_LOADBOOL, reg, (e.k === LuaParser.expkind.VTRUE) ? 1 : 0, 0);
                break;
            }
            case LuaParser.expkind.VK: {
                luaK_codeABx(fs, LuaOpCodes.OpCode.OP_LOADK, reg, e.u.s.info);
                break;
            }
            case LuaParser.expkind.VKNUM: {
                luaK_codeABx(fs, LuaOpCodes.OpCode.OP_LOADK, reg, luaK_numberK(fs, e.u.nval));
                break;
            }
            case LuaParser.expkind.VRELOCABLE: {
                const pc = getcode(fs, e);
                LuaOpCodes.SETARG_A(pc, reg);
                break;
            }
            case LuaParser.expkind.VNONRELOC: {
                if (reg !== e.u.s.info) {
                    luaK_codeABC(fs, LuaOpCodes.OpCode.OP_MOVE, reg, e.u.s.info, 0);
                }
                break;
            }
            default: {
                LuaLimits.lua_assert(e.k === LuaParser.expkind.VVOID || e.k === LuaParser.expkind.VJMP);
                return; // nothing to do...
            }
        }
        e.u.s.info = reg;
        e.k = LuaParser.expkind.VNONRELOC;
    }
    function discharge2anyreg(fs, e) {
        if (e.k !== LuaParser.expkind.VNONRELOC) {
            luaK_reserveregs(fs, 1);
            discharge2reg(fs, e, fs.freereg - 1);
        }
    }
    function exp2reg(fs, e, reg) {
        discharge2reg(fs, e, reg);
        if (e.k === LuaParser.expkind.VJMP) {
            const t_ref = Conv.newInts(1);
            t_ref[0] = e.t;
            luaK_concat(fs, t_ref, e.u.s.info); // put this jump in `t' list  - ref
            e.t = t_ref[0];
        }
        if (hasjumps(e)) {
            let final_; // position after whole expression
            let p_f = LuaCode.NO_JUMP; // position of an eventual LOAD false
            let p_t = LuaCode.NO_JUMP; // position of an eventual LOAD true
            if (need_value(fs, e.t) !== 0 || need_value(fs, e.f) !== 0) {
                const fj = (e.k === LuaParser.expkind.VJMP) ? LuaCode.NO_JUMP : luaK_jump(fs);
                p_f = code_label(fs, reg, 0, 1);
                p_t = code_label(fs, reg, 1, 0);
                luaK_patchtohere(fs, fj);
            }
            final_ = luaK_getlabel(fs);
            patchlistaux(fs, e.f, final_, reg, p_f);
            patchlistaux(fs, e.t, final_, reg, p_t);
        }
        e.f = e.t = LuaCode.NO_JUMP;
        e.u.s.info = reg;
        e.k = LuaParser.expkind.VNONRELOC;
    }
    function luaK_exp2nextreg(fs, e) {
        luaK_dischargevars(fs, e);
        freeexp(fs, e);
        luaK_reserveregs(fs, 1);
        exp2reg(fs, e, fs.freereg - 1);
    }
    LuaCode.luaK_exp2nextreg = luaK_exp2nextreg;
    function luaK_exp2anyreg(fs, e) {
        luaK_dischargevars(fs, e);
        if (e.k === LuaParser.expkind.VNONRELOC) {
            if (!hasjumps(e)) {
                return e.u.s.info; // exp is already in a register
            }
            if (e.u.s.info >= fs.nactvar) {
                // reg. is not a local?
                exp2reg(fs, e, e.u.s.info); // put value on it
                return e.u.s.info;
            }
        }
        luaK_exp2nextreg(fs, e); // default
        return e.u.s.info;
    }
    LuaCode.luaK_exp2anyreg = luaK_exp2anyreg;
    function luaK_exp2val(fs, e) {
        if (hasjumps(e)) {
            luaK_exp2anyreg(fs, e);
        }
        else {
            luaK_dischargevars(fs, e);
        }
    }
    LuaCode.luaK_exp2val = luaK_exp2val;
    function luaK_exp2RK(fs, e) {
        luaK_exp2val(fs, e);
        switch (e.k) {
            case LuaParser.expkind.VKNUM:
            case LuaParser.expkind.VTRUE:
            case LuaParser.expkind.VFALSE:
            case LuaParser.expkind.VNIL: {
                if (fs.nk <= LuaOpCodes.MAXINDEXRK) {
                    // constant fit in RK operand?
                    e.u.s.info = (e.k === LuaParser.expkind.VNIL) ? nilK(fs) : (e.k === LuaParser.expkind.VKNUM) ? luaK_numberK(fs, e.u.nval) : boolK(fs, (e.k === LuaParser.expkind.VTRUE) ? 1 : 0);
                    e.k = LuaParser.expkind.VK;
                    return LuaOpCodes.RKASK(e.u.s.info);
                }
                else {
                    break;
                }
            }
            case LuaParser.expkind.VK: {
                if (e.u.s.info <= LuaOpCodes.MAXINDEXRK) { // constant fit in argC?
                    return LuaOpCodes.RKASK(e.u.s.info);
                }
                else {
                    break;
                }
            }
            default: {
                break;
            }
        }
        // not a constant in the right range: put it in a register
        return luaK_exp2anyreg(fs, e);
    }
    LuaCode.luaK_exp2RK = luaK_exp2RK;
    function luaK_storevar(fs, vari, ex) {
        switch (vari.k) {
            case LuaParser.expkind.VLOCAL: {
                freeexp(fs, ex);
                exp2reg(fs, ex, vari.u.s.info);
                return;
            }
            case LuaParser.expkind.VUPVAL: {
                const e = luaK_exp2anyreg(fs, ex);
                luaK_codeABC(fs, LuaOpCodes.OpCode.OP_SETUPVAL, e, vari.u.s.info, 0);
                break;
            }
            case LuaParser.expkind.VGLOBAL: {
                const e = luaK_exp2anyreg(fs, ex);
                luaK_codeABx(fs, LuaOpCodes.OpCode.OP_SETGLOBAL, e, vari.u.s.info);
                break;
            }
            case LuaParser.expkind.VINDEXED: {
                const e = luaK_exp2RK(fs, ex);
                luaK_codeABC(fs, LuaOpCodes.OpCode.OP_SETTABLE, vari.u.s.info, vari.u.s.aux, e);
                break;
            }
            default: {
                LuaLimits.lua_assert(0); // invalid var kind to store
                break;
            }
        }
        freeexp(fs, ex);
    }
    LuaCode.luaK_storevar = luaK_storevar;
    function luaK_self(fs, e, key) {
        let func;
        luaK_exp2anyreg(fs, e);
        freeexp(fs, e);
        func = fs.freereg;
        luaK_reserveregs(fs, 2);
        luaK_codeABC(fs, LuaOpCodes.OpCode.OP_SELF, func, e.u.s.info, luaK_exp2RK(fs, key));
        freeexp(fs, key);
        e.u.s.info = func;
        e.k = LuaParser.expkind.VNONRELOC;
    }
    LuaCode.luaK_self = luaK_self;
    function invertjump(fs, e) {
        const pc = getjumpcontrol(fs, e.u.s.info);
        LuaLimits.lua_assert(LuaOpCodes.testTMode(LuaOpCodes.GET_OPCODE(pc.get(0))) !== 0 && LuaOpCodes.GET_OPCODE(pc.get(0)) !== LuaOpCodes.OpCode.OP_TESTSET && LuaOpCodes.GET_OPCODE(pc.get(0)) !== LuaOpCodes.OpCode.OP_TEST);
        LuaOpCodes.SETARG_A(pc, (LuaOpCodes.GETARG_A(pc.get(0)) === 0) ? 1 : 0);
    }
    function jumponcond(fs, e, cond) {
        if (e.k === LuaParser.expkind.VRELOCABLE) {
            const ie = getcode(fs, e);
            if (LuaOpCodes.GET_OPCODE(ie) === LuaOpCodes.OpCode.OP_NOT) {
                fs.pc--; // remove previous OpCode.OP_NOT
                return condjump(fs, LuaOpCodes.OpCode.OP_TEST, LuaOpCodes.GETARG_B(ie), 0, (cond === 0) ? 1 : 0);
            }
            // else go through
        }
        discharge2anyreg(fs, e);
        freeexp(fs, e);
        return condjump(fs, LuaOpCodes.OpCode.OP_TESTSET, LuaOpCodes.NO_REG, e.u.s.info, cond);
    }
    function luaK_goiftrue(fs, e) {
        let pc; // pc of last jump
        luaK_dischargevars(fs, e);
        switch (e.k) {
            case LuaParser.expkind.VK:
            case LuaParser.expkind.VKNUM:
            case LuaParser.expkind.VTRUE: {
                pc = LuaCode.NO_JUMP; // always true; do nothing
                break;
            }
            case LuaParser.expkind.VFALSE: {
                pc = luaK_jump(fs); // always jump
                break;
            }
            case LuaParser.expkind.VJMP: {
                invertjump(fs, e);
                pc = e.u.s.info;
                break;
            }
            default: {
                pc = jumponcond(fs, e, 0);
                break;
            }
        }
        const f_ref = Conv.newInts(1);
        f_ref[0] = e.f;
        luaK_concat(fs, f_ref, pc); // insert last jump in `f' list  - ref
        e.f = f_ref[0];
        luaK_patchtohere(fs, e.t);
        e.t = LuaCode.NO_JUMP;
    }
    LuaCode.luaK_goiftrue = luaK_goiftrue;
    function luaK_goiffalse(fs, e) {
        let pc; // pc of last jump
        luaK_dischargevars(fs, e);
        switch (e.k) {
            case LuaParser.expkind.VNIL:
            case LuaParser.expkind.VFALSE: {
                pc = LuaCode.NO_JUMP; // always false; do nothing
                break;
            }
            case LuaParser.expkind.VTRUE: {
                pc = luaK_jump(fs); // always jump
                break;
            }
            case LuaParser.expkind.VJMP: {
                pc = e.u.s.info;
                break;
            }
            default: {
                pc = jumponcond(fs, e, 1);
                break;
            }
        }
        const t_ref = Conv.newInts(1);
        t_ref[0] = e.t;
        luaK_concat(fs, t_ref, pc); // insert last jump in `t' list  - ref
        e.t = t_ref[0];
        luaK_patchtohere(fs, e.f);
        e.f = LuaCode.NO_JUMP;
    }
    function codenot(fs, e) {
        luaK_dischargevars(fs, e);
        switch (e.k) {
            case LuaParser.expkind.VNIL:
            case LuaParser.expkind.VFALSE: {
                e.k = LuaParser.expkind.VTRUE;
                break;
            }
            case LuaParser.expkind.VK:
            case LuaParser.expkind.VKNUM:
            case LuaParser.expkind.VTRUE: {
                e.k = LuaParser.expkind.VFALSE;
                break;
            }
            case LuaParser.expkind.VJMP: {
                invertjump(fs, e);
                break;
            }
            case LuaParser.expkind.VRELOCABLE:
            case LuaParser.expkind.VNONRELOC: {
                discharge2anyreg(fs, e);
                freeexp(fs, e);
                e.u.s.info = luaK_codeABC(fs, LuaOpCodes.OpCode.OP_NOT, 0, e.u.s.info, 0);
                e.k = LuaParser.expkind.VRELOCABLE;
                break;
            }
            default: {
                LuaLimits.lua_assert(0); // cannot happen
                break;
            }
        }
        //
        // interchange true and false lists
        //
        if (true) {
            const temp = e.f;
            e.f = e.t;
            e.t = temp;
        }
        removevalues(fs, e.f);
        removevalues(fs, e.t);
    }
    function luaK_indexed(fs, t, k) {
        t.u.s.aux = luaK_exp2RK(fs, k);
        t.k = LuaParser.expkind.VINDEXED;
    }
    LuaCode.luaK_indexed = luaK_indexed;
    function constfolding(op, e1, e2) {
        let v1 = 0, v2 = 0, r = 0; //lua_Number
        if ((isnumeral(e1) === 0) || (isnumeral(e2) === 0)) {
            return 0;
        }
        v1 = e1.u.nval;
        v2 = e2.u.nval;
        switch (op) {
            case LuaOpCodes.OpCode.OP_ADD: {
                r = LuaConf.luai_numadd(v1, v2);
                break;
            }
            case LuaOpCodes.OpCode.OP_SUB: {
                r = LuaConf.luai_numsub(v1, v2);
                break;
            }
            case LuaOpCodes.OpCode.OP_MUL: {
                r = LuaConf.luai_nummul(v1, v2);
                break;
            }
            case LuaOpCodes.OpCode.OP_DIV: {
                if (v2 === 0) {
                    return 0; // do not attempt to divide by 0
                }
                r = LuaConf.luai_numdiv(v1, v2);
                break;
            }
            case LuaOpCodes.OpCode.OP_MOD: {
                if (v2 === 0) {
                    return 0; // do not attempt to divide by 0
                }
                r = LuaConf.luai_nummod(v1, v2);
                break;
            }
            case LuaOpCodes.OpCode.OP_POW: {
                r = LuaConf.luai_numpow(v1, v2);
                break;
            }
            case LuaOpCodes.OpCode.OP_UNM: {
                r = LuaConf.luai_numunm(v1);
                break;
            }
            case LuaOpCodes.OpCode.OP_LEN: {
                return 0; // no constant folding for 'len'
            }
            default: {
                LuaLimits.lua_assert(0);
                r = 0;
                break;
            }
        }
        if (LuaConf.luai_numisnan(r)) {
            return 0; // do not attempt to produce NaN
        }
        e1.u.nval = r;
        return 1;
    }
    function codearith(fs, op, e1, e2) {
        if (constfolding(op, e1, e2) !== 0) {
            return;
        }
        else {
            const o2 = (op !== LuaOpCodes.OpCode.OP_UNM && op !== LuaOpCodes.OpCode.OP_LEN) ? luaK_exp2RK(fs, e2) : 0;
            const o1 = luaK_exp2RK(fs, e1);
            if (o1 > o2) {
                freeexp(fs, e1);
                freeexp(fs, e2);
            }
            else {
                freeexp(fs, e2);
                freeexp(fs, e1);
            }
            e1.u.s.info = luaK_codeABC(fs, op, 0, o1, o2);
            e1.k = LuaParser.expkind.VRELOCABLE;
        }
    }
    function codecomp(fs, op, cond, e1, e2) {
        let o1 = luaK_exp2RK(fs, e1);
        let o2 = luaK_exp2RK(fs, e2);
        freeexp(fs, e2);
        freeexp(fs, e1);
        if (cond === 0 && op !== LuaOpCodes.OpCode.OP_EQ) {
            let temp; // exchange args to replace by `<' or `<='
            temp = o1;
            o1 = o2;
            o2 = temp; // o1 <==> o2
            cond = 1;
        }
        e1.u.s.info = condjump(fs, op, cond, o1, o2);
        e1.k = LuaParser.expkind.VJMP;
    }
    function luaK_prefix(fs, op, e) {
        const e2 = new LuaParser.expdesc();
        e2.t = e2.f = LuaCode.NO_JUMP;
        e2.k = LuaParser.expkind.VKNUM;
        e2.u.nval = 0;
        switch (op) {
            case UnOpr.OPR_MINUS: {
                if (isnumeral(e) === 0) {
                    luaK_exp2anyreg(fs, e); // cannot operate on non-numeric constants
                }
                codearith(fs, LuaOpCodes.OpCode.OP_UNM, e, e2);
                break;
            }
            case UnOpr.OPR_NOT: {
                codenot(fs, e);
                break;
            }
            case UnOpr.OPR_LEN: {
                luaK_exp2anyreg(fs, e); // cannot operate on constants
                codearith(fs, LuaOpCodes.OpCode.OP_LEN, e, e2);
                break;
            }
            default: {
                LuaLimits.lua_assert(0);
                break;
            }
        }
    }
    LuaCode.luaK_prefix = luaK_prefix;
    function luaK_infix(fs, op, v) {
        switch (op) {
            case BinOpr.OPR_AND: {
                luaK_goiftrue(fs, v);
                break;
            }
            case BinOpr.OPR_OR: {
                luaK_goiffalse(fs, v);
                break;
            }
            case BinOpr.OPR_CONCAT: {
                luaK_exp2nextreg(fs, v); // operand must be on the `stack'
                break;
            }
            case BinOpr.OPR_ADD:
            case BinOpr.OPR_SUB:
            case BinOpr.OPR_MUL:
            case BinOpr.OPR_DIV:
            case BinOpr.OPR_MOD:
            case BinOpr.OPR_POW: {
                if ((isnumeral(v) === 0)) {
                    luaK_exp2RK(fs, v);
                }
                break;
            }
            default: {
                luaK_exp2RK(fs, v);
                break;
            }
        }
    }
    LuaCode.luaK_infix = luaK_infix;
    function luaK_posfix(fs, op, e1, e2) {
        switch (op) {
            case BinOpr.OPR_AND: {
                LuaLimits.lua_assert(e1.t === LuaCode.NO_JUMP); // list must be closed
                luaK_dischargevars(fs, e2);
                const f_ref = Conv.newInts(1);
                f_ref[0] = e2.f;
                luaK_concat(fs, f_ref, e1.f); //ref
                e2.f = f_ref[0];
                e1.Copy(e2);
                break;
            }
            case BinOpr.OPR_OR: {
                LuaLimits.lua_assert(e1.f === LuaCode.NO_JUMP); // list must be closed
                luaK_dischargevars(fs, e2);
                const t_ref = Conv.newInts(1);
                t_ref[0] = e2.t;
                luaK_concat(fs, t_ref, e1.t); //ref
                e2.t = t_ref[0];
                e1.Copy(e2);
                break;
            }
            case BinOpr.OPR_CONCAT: {
                luaK_exp2val(fs, e2);
                if (e2.k === LuaParser.expkind.VRELOCABLE && LuaOpCodes.GET_OPCODE(getcode(fs, e2)) === LuaOpCodes.OpCode.OP_CONCAT) {
                    LuaLimits.lua_assert(e1.u.s.info === LuaOpCodes.GETARG_B(getcode(fs, e2)) - 1);
                    freeexp(fs, e1);
                    LuaOpCodes.SETARG_B(getcode(fs, e2), e1.u.s.info);
                    e1.k = LuaParser.expkind.VRELOCABLE;
                    e1.u.s.info = e2.u.s.info;
                }
                else {
                    luaK_exp2nextreg(fs, e2); // operand must be on the 'stack'
                    codearith(fs, LuaOpCodes.OpCode.OP_CONCAT, e1, e2);
                }
                break;
            }
            case BinOpr.OPR_ADD: {
                codearith(fs, LuaOpCodes.OpCode.OP_ADD, e1, e2);
                break;
            }
            case BinOpr.OPR_SUB: {
                codearith(fs, LuaOpCodes.OpCode.OP_SUB, e1, e2);
                break;
            }
            case BinOpr.OPR_MUL: {
                codearith(fs, LuaOpCodes.OpCode.OP_MUL, e1, e2);
                break;
            }
            case BinOpr.OPR_DIV: {
                codearith(fs, LuaOpCodes.OpCode.OP_DIV, e1, e2);
                break;
            }
            case BinOpr.OPR_MOD: {
                codearith(fs, LuaOpCodes.OpCode.OP_MOD, e1, e2);
                break;
            }
            case BinOpr.OPR_POW: {
                codearith(fs, LuaOpCodes.OpCode.OP_POW, e1, e2);
                break;
            }
            case BinOpr.OPR_EQ: {
                codecomp(fs, LuaOpCodes.OpCode.OP_EQ, 1, e1, e2);
                break;
            }
            case BinOpr.OPR_NE: {
                codecomp(fs, LuaOpCodes.OpCode.OP_EQ, 0, e1, e2);
                break;
            }
            case BinOpr.OPR_LT: {
                codecomp(fs, LuaOpCodes.OpCode.OP_LT, 1, e1, e2);
                break;
            }
            case BinOpr.OPR_LE: {
                codecomp(fs, LuaOpCodes.OpCode.OP_LE, 1, e1, e2);
                break;
            }
            case BinOpr.OPR_GT: {
                codecomp(fs, LuaOpCodes.OpCode.OP_LT, 0, e1, e2);
                break;
            }
            case BinOpr.OPR_GE: {
                codecomp(fs, LuaOpCodes.OpCode.OP_LE, 0, e1, e2);
                break;
            }
            default: {
                LuaLimits.lua_assert(0);
                break;
            }
        }
    }
    LuaCode.luaK_posfix = luaK_posfix;
    function luaK_fixline(fs, line) {
        fs.f.lineinfo[fs.pc - 1] = line;
    }
    LuaCode.luaK_fixline = luaK_fixline;
    function luaK_code(fs, i, line) {
        const f = fs.f;
        dischargejpc(fs); // `pc' will change
        // put new instruction in code array
        const code_ref = Conv.newArray(1, null);
        code_ref[0] = f.code;
        const sizecode_ref = Conv.newInts(1);
        sizecode_ref[0] = f.sizecode;
        LuaMem.luaM_growvector_long(fs.L, code_ref, fs.pc, sizecode_ref, LuaLimits.MAX_INT, CLib.CharPtr.toCharPtr("code size overflow"), new ClassType(ClassType.TYPE_LONG)); //ref - ref
        f.sizecode = sizecode_ref[0];
        f.code = code_ref[0];
        f.code[fs.pc] = Conv.toLong(i); //uint
        // save corresponding line information
        const lineinfo_ref = Conv.newArray(1, null);
        lineinfo_ref[0] = f.lineinfo;
        const sizelineinfo_ref = Conv.newInts(1);
        sizelineinfo_ref[0] = f.sizelineinfo;
        LuaMem.luaM_growvector_int(fs.L, lineinfo_ref, fs.pc, sizelineinfo_ref, LuaLimits.MAX_INT, CLib.CharPtr.toCharPtr("code size overflow"), new ClassType(ClassType.TYPE_INT)); //ref - ref
        f.sizelineinfo = sizelineinfo_ref[0];
        f.lineinfo = lineinfo_ref[0];
        f.lineinfo[fs.pc] = line;
        return fs.pc++;
    }
    function luaK_codeABC(fs, o, a, b, c) {
        LuaLimits.lua_assert(LuaOpCodes.getOpMode(o) === LuaOpCodes.OpMode.iABC);
        LuaLimits.lua_assert(LuaOpCodes.getBMode(o) !== LuaOpCodes.OpArgMask.OpArgN || b === 0);
        LuaLimits.lua_assert(LuaOpCodes.getCMode(o) !== LuaOpCodes.OpArgMask.OpArgN || c === 0);
        return luaK_code(fs, LuaOpCodes.CREATE_ABC(o, a, b, c), fs.ls.lastline);
    }
    LuaCode.luaK_codeABC = luaK_codeABC;
    function luaK_codeABx(fs, o, a, bc) {
        LuaLimits.lua_assert(LuaOpCodes.getOpMode(o) === LuaOpCodes.OpMode.iABx || LuaOpCodes.getOpMode(o) === LuaOpCodes.OpMode.iAsBx);
        LuaLimits.lua_assert(LuaOpCodes.getCMode(o) === LuaOpCodes.OpArgMask.OpArgN);
        return luaK_code(fs, LuaOpCodes.CREATE_ABx(o, a, bc), fs.ls.lastline);
    }
    LuaCode.luaK_codeABx = luaK_codeABx;
    function luaK_setlist(fs, base_, nelems, tostore) {
        const c = Conv.toInt((nelems - 1) / LuaOpCodes.LFIELDS_PER_FLUSH) + 1;
        const b = (tostore === Lua.LUA_MULTRET) ? 0 : tostore;
        LuaLimits.lua_assert(tostore !== 0);
        if (c <= LuaOpCodes.MAXARG_C) {
            luaK_codeABC(fs, LuaOpCodes.OpCode.OP_SETLIST, base_, b, c);
        }
        else {
            luaK_codeABC(fs, LuaOpCodes.OpCode.OP_SETLIST, base_, b, 0);
            luaK_code(fs, c, fs.ls.lastline);
        }
        fs.freereg = base_ + 1; // free registers with list values
    }
    LuaCode.luaK_setlist = luaK_setlist;
})(LuaCode || (LuaCode = {}));
// Java LuaFunc.java
var LuaFunc;
(function (LuaFunc) {
    function sizeCclosure(n) {
        return CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CCLOSURE)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TVALUE)) * (n - 1);
    }
    LuaFunc.sizeCclosure = sizeCclosure;
    function sizeLclosure(n) {
        return CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LCLOSURE)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TVALUE)) * (n - 1);
    }
    LuaFunc.sizeLclosure = sizeLclosure;
    function luaF_newCclosure(L, nelems, e) {
        const c = LuaMem.luaM_new_Closure(L, new ClassType(ClassType.TYPE_CLOSURE));
        LuaMem.AddTotalBytes(L, sizeCclosure(nelems));
        LuaGC.luaC_link(L, LuaState.obj2gco(c), Conv.toByte(Lua.LUA_TFUNCTION));
        c.c.setIsC(Conv.toByte(1));
        c.c.setEnv(e);
        c.c.setNupvalues(LuaLimits.cast_byte(nelems));
        c.c.upvalue = new Array(nelems).fill(null);
        for (let i = 0; i < nelems; i++) {
            c.c.upvalue[i] = new LuaObject.TValue();
        }
        return c;
    }
    LuaFunc.luaF_newCclosure = luaF_newCclosure;
    function luaF_newLclosure(L, nelems, e) {
        const c = LuaMem.luaM_new_Closure(L, new ClassType(ClassType.TYPE_CLOSURE));
        LuaMem.AddTotalBytes(L, sizeLclosure(nelems));
        LuaGC.luaC_link(L, LuaState.obj2gco(c), Conv.toByte(Lua.LUA_TFUNCTION));
        c.l.setIsC(Conv.toByte(0));
        c.l.setEnv(e);
        c.l.setNupvalues(LuaLimits.cast_byte(nelems));
        c.l.upvals = new Array(nelems).fill(null);
        for (let i = 0; i < nelems; i++) {
            c.l.upvals[i] = new LuaObject.UpVal();
        }
        let n = nelems;
        while (n-- > 0) {
            c.l.upvals[n] = null;
        }
        return c;
    }
    LuaFunc.luaF_newLclosure = luaF_newLclosure;
    function luaF_newupval(L) {
        const uv = LuaMem.luaM_new_UpVal(L, new ClassType(ClassType.TYPE_UPVAL));
        LuaGC.luaC_link(L, LuaState.obj2gco(uv), Conv.toByte(LuaObject.LUA_TUPVAL));
        uv.v = uv.u.value;
        LuaObject.setnilvalue(uv.v);
        return uv;
    }
    LuaFunc.luaF_newupval = luaF_newupval;
    function luaF_findupval(L, level) {
        const g = LuaState.G(L);
        let pp = new LuaState.OpenValRef(L);
        let p;
        while (pp.get() != null && LuaObject.TValue.greaterEqual((p = LuaState.ngcotouv(pp.get())).v, level)) {
            LuaLimits.lua_assert(p.v !== p.u.value);
            if (p.v === level) {
                // found a corresponding upvalue?
                if (LuaGC.isdead(g, LuaState.obj2gco(p))) { // is it dead?
                    LuaGC.changewhite(LuaState.obj2gco(p)); // ressurect it
                }
                return p;
            }
            pp = new LuaState.NextRef(p);
        }
        const uv = LuaMem.luaM_new_UpVal(L, new ClassType(ClassType.TYPE_UPVAL)); // not found: create a new one
        uv.tt = LuaObject.LUA_TUPVAL;
        uv.marked = LuaGC.luaC_white(g);
        uv.v = level; // current value lives in the stack
        uv.next = pp.get(); // chain it in the proper position
        pp.set(LuaState.obj2gco(uv));
        uv.u.l.prev = g.uvhead; // double link it in `uvhead' list
        uv.u.l.next = g.uvhead.u.l.next;
        uv.u.l.next.u.l.prev = uv;
        g.uvhead.u.l.next = uv;
        LuaLimits.lua_assert(uv.u.l.next.u.l.prev === uv && uv.u.l.prev.u.l.next === uv);
        return uv;
    }
    LuaFunc.luaF_findupval = luaF_findupval;
    function unlinkupval(uv) {
        LuaLimits.lua_assert(uv.u.l.next.u.l.prev === uv && uv.u.l.prev.u.l.next === uv);
        uv.u.l.next.u.l.prev = uv.u.l.prev; // remove from `uvhead' list
        uv.u.l.prev.u.l.next = uv.u.l.next;
    }
    function luaF_freeupval(L, uv) {
        if (uv.v !== uv.u.value) { // is it open?
            unlinkupval(uv); // remove from open list
        }
        LuaMem.luaM_free_UpVal(L, uv, new ClassType(ClassType.TYPE_UPVAL)); // free upvalue
    }
    LuaFunc.luaF_freeupval = luaF_freeupval;
    function luaF_close(L, level) {
        let uv;
        const g = LuaState.G(L);
        while (L.openupval != null && LuaObject.TValue.greaterEqual((uv = LuaState.ngcotouv(L.openupval)).v, level)) {
            const o = LuaState.obj2gco(uv);
            LuaLimits.lua_assert(!LuaGC.isblack(o) && uv.v !== uv.u.value);
            L.openupval = uv.next; // remove from `open' list
            if (LuaGC.isdead(g, o)) {
                luaF_freeupval(L, uv); // free upvalue
            }
            else {
                unlinkupval(uv);
                LuaObject.setobj(L, uv.u.value, uv.v);
                uv.v = uv.u.value; // now current value lives here
                LuaGC.luaC_linkupval(L, uv); // link upvalue into `gcroot' list
            }
        }
    }
    LuaFunc.luaF_close = luaF_close;
    function luaF_newproto(L) {
        const f = LuaMem.luaM_new_Proto(L, new ClassType(ClassType.TYPE_PROTO));
        LuaGC.luaC_link(L, LuaState.obj2gco(f), Conv.toByte(LuaObject.LUA_TPROTO));
        f.k = null;
        f.sizek = 0;
        f.p = null;
        f.sizep = 0;
        f.code = null;
        f.sizecode = 0;
        f.sizelineinfo = 0;
        f.sizeupvalues = 0;
        f.nups = 0;
        f.upvalues = null;
        f.numparams = 0;
        f.is_vararg = 0;
        f.maxstacksize = 0;
        f.lineinfo = null;
        f.sizelocvars = 0;
        f.locvars = null;
        f.linedefined = 0;
        f.lastlinedefined = 0;
        f.source = null;
        return f;
    }
    LuaFunc.luaF_newproto = luaF_newproto;
    function luaF_freeproto(L, f) {
        LuaMem.luaM_freearray_long(L, f.code, new ClassType(ClassType.TYPE_LONG));
        LuaMem.luaM_freearray_Proto(L, f.p, new ClassType(ClassType.TYPE_PROTO));
        LuaMem.luaM_freearray_TValue(L, f.k, new ClassType(ClassType.TYPE_TVALUE));
        LuaMem.luaM_freearray_int(L, f.lineinfo, new ClassType(ClassType.TYPE_INT32));
        LuaMem.luaM_freearray_LocVar(L, f.locvars, new ClassType(ClassType.TYPE_LOCVAR));
        LuaMem.luaM_freearray_TString(L, f.upvalues, new ClassType(ClassType.TYPE_TSTRING));
        LuaMem.luaM_free_Proto(L, f, new ClassType(ClassType.TYPE_PROTO));
    }
    LuaFunc.luaF_freeproto = luaF_freeproto;
    // we have a gc, so nothing to do
    function luaF_freeclosure(L, c) {
        const size = (c.c.getIsC() !== 0) ? sizeCclosure(c.c.getNupvalues()) : sizeLclosure(c.l.getNupvalues());
        LuaMem.SubtractTotalBytes(L, size);
    }
    LuaFunc.luaF_freeclosure = luaF_freeclosure;
    function luaF_getlocalname(f, local_number, pc) {
        for (let i = 0; i < f.sizelocvars && f.locvars[i].startpc <= pc; i++) {
            if (pc < f.locvars[i].endpc) {
                // is variable active?
                local_number--;
                if (local_number === 0) {
                    return LuaObject.getstr(f.locvars[i].varname);
                }
            }
        }
        return null; // not found
    }
    LuaFunc.luaF_getlocalname = luaF_getlocalname;
})(LuaFunc || (LuaFunc = {}));
// Java LuaString.java
var LuaString;
(function (LuaString) {
    function sizestring(s) {
        return (Conv.toInt(s.len) + 1) * CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CHAR));
    }
    LuaString.sizestring = sizestring;
    function sizeudata(u) {
        return Conv.toInt(u.len);
    }
    LuaString.sizeudata = sizeudata;
    function luaS_new(L, s) {
        return luaS_newlstr(L, s, CLib.strlen(s));
    }
    LuaString.luaS_new = luaS_new;
    function luaS_newliteral(L, s) {
        return luaS_newlstr(L, s, CLib.strlen(s));
    }
    LuaString.luaS_newliteral = luaS_newliteral;
    function luaS_fix(s) {
        const marked = s.getTsv().marked;
        const marked_ref = [marked];
        LuaGC.l_setbit(marked_ref, LuaGC.FIXEDBIT);
        s.getTsv().marked = marked_ref[0];
    }
    LuaString.luaS_fix = luaS_fix;
    function luaS_resize(L, newsize) {
        if (LuaState.G(L).gcstate === LuaGC.GCSsweepstring) {
            return; // cannot resize during GC traverse
        }
        const newhash = new Array(newsize).fill(null);
        LuaMem.AddTotalBytes(L, newsize * CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_GCOBJECTREF)));
        const tb = LuaState.G(L).strt;
        for (let i = 0; i < newsize; i++) {
            newhash[i] = null;
        }
        // rehash
        for (let i = 0; i < tb.size; i++) {
            let p = tb.hash[i];
            while (p != null) {
                const next = p.getGch().next; // save next
                const h = LuaState.gco2ts(p).hash; //uint - int
                const h1 = Conv.toInt(CLib.lmod(h, newsize)); // new position
                LuaLimits.lua_assert(Conv.toInt(h % newsize) === CLib.lmod(h, newsize));
                p.getGch().next = newhash[h1]; // chain it
                newhash[h1] = p;
                p = next;
            }
        }
        if (tb.hash != null) {
            LuaMem.SubtractTotalBytes(L, tb.hash.length * CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_GCOBJECTREF)));
        }
        tb.size = newsize;
        tb.hash = newhash;
    }
    LuaString.luaS_resize = luaS_resize;
    function newlstr(L, str, l, h) {
        if (l + 1 > LuaLimits.MAX_SIZET / CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CHAR))) {
            LuaMem.luaM_toobig(L);
        }
        const ts = new LuaObject.TString(CLib.CharPtr.toCharPtr(Conv.newChars(l + 1)));
        LuaMem.AddTotalBytes(L, Conv.toInt(l + 1) * CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CHAR)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TSTRING)));
        ts.getTsv().len = l;
        ts.getTsv().hash = h;
        ts.getTsv().marked = LuaGC.luaC_white(LuaState.G(L));
        ts.getTsv().tt = Lua.LUA_TSTRING;
        ts.getTsv().reserved = 0;
        CLib.memcpy_char(ts.str.chars, str.chars, str.index, Conv.toInt(l));
        ts.str.set(l, 0); // ending 0
        const tb = LuaState.G(L).strt;
        h = Conv.toInt(CLib.lmod(h, tb.size));
        ts.getTsv().next = tb.hash[Conv.toInt(h)]; // chain new entry
        tb.hash[Conv.toInt(h)] = LuaState.obj2gco(ts);
        tb.nuse++;
        if ((tb.nuse > Conv.toInt(tb.size)) && (tb.size <= LuaLimits.MAX_INT / 2)) {
            luaS_resize(L, tb.size * 2); // too crowded
        }
        return ts;
    }
    LuaString.newlstr = newlstr;
    function luaS_newlstr(L, str, l) {
        // NOTE: h is an unsigned 32-bit value in the Java code (masked with
        // 0xffffffffL).  JavaScript numbers are doubles, so keep it unsigned
        // explicitly and use a logical shift for `h >> 2'.
        let h = Conv.u32(l);
        const step = (l >> 5) + 1;
        for (let l1 = l; l1 >= step; l1 -= step) {
            h = Conv.u32(h ^ (Conv.u32((h << 5) + (h >>> 2)) + Conv.toByte(str.get(l1 - 1))));
        }
        for (let o = LuaState.G(L).strt.hash[Conv.toInt(CLib.lmod(h, LuaState.G(L).strt.size))]; o != null; o = o.getGch().next) {
            const ts = LuaState.rawgco2ts(o);
            if (ts.getTsv().len === l && (CLib.memcmp(str, LuaObject.getstr(ts), l) === 0)) {
                if (LuaGC.isdead(LuaState.G(L), o)) {
                    LuaGC.changewhite(o);
                }
                return ts;
            }
        }
        const res = newlstr(L, str, l, h);
        return res;
    }
    LuaString.luaS_newlstr = luaS_newlstr;
    function luaS_newudata(L, sOrT, e) {
        const u = new LuaObject.Udata();
        u.uv.marked = LuaGC.luaC_white(LuaState.G(L)); // is not finalized
        u.uv.tt = Lua.LUA_TUSERDATA;
        u.uv.metatable = null;
        u.uv.env = e;
        if (typeof sOrT === "number") {
            u.uv.len = sOrT;
            u.user_data = Conv.newInts(sOrT);
        }
        else {
            u.uv.len = 0;
            u.user_data = LuaMem.luaM_realloc_(L, sOrT);
            LuaMem.AddTotalBytes(L, CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_UDATA)));
        }
        u.uv.next = LuaState.G(L).mainthread.next;
        LuaState.G(L).mainthread.next = LuaState.obj2gco(u);
        return u;
    }
    LuaString.luaS_newudata = luaS_newudata;
})(LuaString || (LuaString = {}));
// Java LuaMem.java
//
// ** $Id: lmem.c,v 1.70.1.1 2007/12/27 13:02:25 roberto Exp $
// ** Interface to Memory Manager
// ** See Copyright Notice in lua.h
//
var LuaMem;
(function (LuaMem) {
    LuaMem.MEMERRMSG = "not enough memory";
    //-------------------------------
    function luaM_reallocv_char(L, block, new_size, t) {
        return luaM_realloc__char(L, block, new_size, t);
    }
    LuaMem.luaM_reallocv_char = luaM_reallocv_char;
    function luaM_reallocv_TValue(L, block, new_size, t) {
        return luaM_realloc__TValue(L, block, new_size, t);
    }
    LuaMem.luaM_reallocv_TValue = luaM_reallocv_TValue;
    function luaM_reallocv_TString(L, block, new_size, t) {
        return luaM_realloc__TString(L, block, new_size, t);
    }
    LuaMem.luaM_reallocv_TString = luaM_reallocv_TString;
    function luaM_reallocv_CallInfo(L, block, new_size, t) {
        return luaM_realloc__CallInfo(L, block, new_size, t);
    }
    LuaMem.luaM_reallocv_CallInfo = luaM_reallocv_CallInfo;
    function luaM_reallocv_long(L, block, new_size, t) {
        return luaM_realloc__long(L, block, new_size, t);
    }
    LuaMem.luaM_reallocv_long = luaM_reallocv_long;
    function luaM_reallocv_int(L, block, new_size, t) {
        return luaM_realloc__int(L, block, new_size, t);
    }
    LuaMem.luaM_reallocv_int = luaM_reallocv_int;
    function luaM_reallocv_Proto(L, block, new_size, t) {
        return luaM_realloc__Proto(L, block, new_size, t);
    }
    LuaMem.luaM_reallocv_Proto = luaM_reallocv_Proto;
    function luaM_reallocv_LocVar(L, block, new_size, t) {
        return luaM_realloc__LocVar(L, block, new_size, t);
    }
    LuaMem.luaM_reallocv_LocVar = luaM_reallocv_LocVar;
    function luaM_reallocv_Node(L, block, new_size, t) {
        return luaM_realloc__Node(L, block, new_size, t);
    }
    LuaMem.luaM_reallocv_Node = luaM_reallocv_Node;
    function luaM_reallocv_GCObject(L, block, new_size, t) {
        return luaM_realloc__GCObject(L, block, new_size, t);
    }
    LuaMem.luaM_reallocv_GCObject = luaM_reallocv_GCObject;
    //-------------------------------
    ///#define luaM_freemem(L, b, s)	luaM_realloc_(L, (b), (s), 0)
    ///#define luaM_free(L, b)		luaM_realloc_(L, (b), sizeof(*(b)), 0)
    //public static void luaM_freearray(lua_State L, object b, int n, Type t) { luaM_reallocv(L, b, n, 0, Marshal.SizeOf(b)); }
    // C# has it's own gc, so nothing to do here...in theory...
    function luaM_freemem_Udata(L, b, t) {
        luaM_realloc__Udata(L, [b], 0, t);
    }
    LuaMem.luaM_freemem_Udata = luaM_freemem_Udata;
    function luaM_freemem_TString(L, b, t) {
        luaM_realloc__TString(L, [b], 0, t);
    }
    LuaMem.luaM_freemem_TString = luaM_freemem_TString;
    //-------------------------------
    function luaM_free_Table(L, b, t) {
        luaM_realloc__Table(L, [b], 0, t);
    }
    LuaMem.luaM_free_Table = luaM_free_Table;
    function luaM_free_UpVal(L, b, t) {
        luaM_realloc__UpVal(L, [b], 0, t);
    }
    LuaMem.luaM_free_UpVal = luaM_free_UpVal;
    function luaM_free_Proto(L, b, t) {
        luaM_realloc__Proto(L, [b], 0, t);
    }
    LuaMem.luaM_free_Proto = luaM_free_Proto;
    //-------------------------------
    function luaM_freearray_long(L, b, t) {
        luaM_reallocv_long(L, b, 0, t);
    }
    LuaMem.luaM_freearray_long = luaM_freearray_long;
    function luaM_freearray_Proto(L, b, t) {
        luaM_reallocv_Proto(L, b, 0, t);
    }
    LuaMem.luaM_freearray_Proto = luaM_freearray_Proto;
    function luaM_freearray_TValue(L, b, t) {
        luaM_reallocv_TValue(L, b, 0, t);
    }
    LuaMem.luaM_freearray_TValue = luaM_freearray_TValue;
    function luaM_freearray_int(L, b, t) {
        luaM_reallocv_int(L, b, 0, t);
    }
    LuaMem.luaM_freearray_int = luaM_freearray_int;
    function luaM_freearray_LocVar(L, b, t) {
        luaM_reallocv_LocVar(L, b, 0, t);
    }
    LuaMem.luaM_freearray_LocVar = luaM_freearray_LocVar;
    function luaM_freearray_TString(L, b, t) {
        luaM_reallocv_TString(L, b, 0, t);
    }
    LuaMem.luaM_freearray_TString = luaM_freearray_TString;
    function luaM_freearray_Node(L, b, t) {
        luaM_reallocv_Node(L, b, 0, t);
    }
    LuaMem.luaM_freearray_Node = luaM_freearray_Node;
    function luaM_freearray_CallInfo(L, b, t) {
        luaM_reallocv_CallInfo(L, b, 0, t);
    }
    LuaMem.luaM_freearray_CallInfo = luaM_freearray_CallInfo;
    function luaM_freearray_GCObject(L, b, t) {
        luaM_reallocv_GCObject(L, b, 0, t);
    }
    LuaMem.luaM_freearray_GCObject = luaM_freearray_GCObject;
    //-------------------------------
    //public static T luaM_malloc<T>(lua_State L, ClassType t)
    //{
    //	return (T)luaM_realloc_<T>(L, t);
    //}
    function luaM_new_Proto(L, t) {
        return luaM_realloc__Proto(L, t);
    }
    LuaMem.luaM_new_Proto = luaM_new_Proto;
    function luaM_new_Closure(L, t) {
        return luaM_realloc__Closure(L, t);
    }
    LuaMem.luaM_new_Closure = luaM_new_Closure;
    function luaM_new_UpVal(L, t) {
        return luaM_realloc__UpVal(L, t);
    }
    LuaMem.luaM_new_UpVal = luaM_new_UpVal;
    function luaM_new_lua_State(L, t) {
        return luaM_realloc__lua_State(L, t);
    }
    LuaMem.luaM_new_lua_State = luaM_new_lua_State;
    function luaM_new_Table(L, t) {
        return luaM_realloc__Table(L, t);
    }
    LuaMem.luaM_new_Table = luaM_new_Table;
    //-------------------------------
    function luaM_newvector_long(L, n, t) {
        return luaM_reallocv_long(L, null, n, t);
    }
    LuaMem.luaM_newvector_long = luaM_newvector_long;
    function luaM_newvector_TString(L, n, t) {
        return luaM_reallocv_TString(L, null, n, t);
    }
    LuaMem.luaM_newvector_TString = luaM_newvector_TString;
    function luaM_newvector_LocVar(L, n, t) {
        return luaM_reallocv_LocVar(L, null, n, t);
    }
    LuaMem.luaM_newvector_LocVar = luaM_newvector_LocVar;
    function luaM_newvector_int(L, n, t) {
        return luaM_reallocv_int(L, null, n, t);
    }
    LuaMem.luaM_newvector_int = luaM_newvector_int;
    function luaM_newvector_Proto(L, n, t) {
        return luaM_reallocv_Proto(L, null, n, t);
    }
    LuaMem.luaM_newvector_Proto = luaM_newvector_Proto;
    function luaM_newvector_TValue(L, n, t) {
        return luaM_reallocv_TValue(L, null, n, t);
    }
    LuaMem.luaM_newvector_TValue = luaM_newvector_TValue;
    function luaM_newvector_CallInfo(L, n, t) {
        return luaM_reallocv_CallInfo(L, null, n, t);
    }
    LuaMem.luaM_newvector_CallInfo = luaM_newvector_CallInfo;
    function luaM_newvector_Node(L, n, t) {
        return luaM_reallocv_Node(L, null, n, t);
    }
    LuaMem.luaM_newvector_Node = luaM_newvector_Node;
    //-------------------------------
    function luaM_growvector_long(L, v, nelems, size, limit, e, t) {
        if (nelems + 1 > size[0]) {
            v[0] = luaM_growaux__long(L, v, size, limit, e, t); //ref - ref
        }
    }
    LuaMem.luaM_growvector_long = luaM_growvector_long;
    function luaM_growvector_Proto(L, v, nelems, size, limit, e, t) {
        if (nelems + 1 > size[0]) {
            v[0] = luaM_growaux__Proto(L, v, size, limit, e, t); //ref - ref
        }
    }
    LuaMem.luaM_growvector_Proto = luaM_growvector_Proto;
    function luaM_growvector_TString(L, v, nelems, size, limit, e, t) {
        if (nelems + 1 > size[0]) {
            v[0] = luaM_growaux__TString(L, v, size, limit, e, t); //ref - ref
        }
    }
    LuaMem.luaM_growvector_TString = luaM_growvector_TString;
    function luaM_growvector_TValue(L, v, nelems, size, limit, e, t) {
        if (nelems + 1 > size[0]) {
            v[0] = luaM_growaux__TValue(L, v, size, limit, e, t); //ref - ref
        }
    }
    LuaMem.luaM_growvector_TValue = luaM_growvector_TValue;
    function luaM_growvector_LocVar(L, v, nelems, size, limit, e, t) {
        if (nelems + 1 > size[0]) {
            v[0] = luaM_growaux__LocVar(L, v, size, limit, e, t); //ref - ref
        }
    }
    LuaMem.luaM_growvector_LocVar = luaM_growvector_LocVar;
    function luaM_growvector_int(L, v, nelems, size, limit, e, t) {
        if (nelems + 1 > size[0]) {
            v[0] = luaM_growaux__int(L, v, size, limit, e, t); //ref - ref
        }
    }
    LuaMem.luaM_growvector_int = luaM_growvector_int;
    //-------------------------------
    function luaM_reallocvector_char(L, v, oldn, n, t) {
        ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
        v[0] = luaM_reallocv_char(L, v[0], n, t);
        return v[0];
    }
    LuaMem.luaM_reallocvector_char = luaM_reallocvector_char;
    function luaM_reallocvector_TValue(L, v, oldn, n, t) {
        ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
        v[0] = luaM_reallocv_TValue(L, v[0], n, t);
        return v[0];
    }
    LuaMem.luaM_reallocvector_TValue = luaM_reallocvector_TValue;
    function luaM_reallocvector_TString(L, v, oldn, n, t) {
        ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
        v[0] = luaM_reallocv_TString(L, v[0], n, t);
        return v[0];
    }
    LuaMem.luaM_reallocvector_TString = luaM_reallocvector_TString;
    function luaM_reallocvector_CallInfo(L, v, oldn, n, t) {
        ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
        v[0] = luaM_reallocv_CallInfo(L, v[0], n, t);
        return v[0];
    }
    LuaMem.luaM_reallocvector_CallInfo = luaM_reallocvector_CallInfo;
    function luaM_reallocvector_long(L, v, oldn, n, t) {
        ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
        v[0] = luaM_reallocv_long(L, v[0], n, t);
        return v[0];
    }
    LuaMem.luaM_reallocvector_long = luaM_reallocvector_long;
    function luaM_reallocvector_int(L, v, oldn, n, t) {
        ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
        v[0] = luaM_reallocv_int(L, v[0], n, t);
        return v[0];
    }
    LuaMem.luaM_reallocvector_int = luaM_reallocvector_int;
    function luaM_reallocvector_Proto(L, v, oldn, n, t) {
        ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
        v[0] = luaM_reallocv_Proto(L, v[0], n, t);
        return v[0];
    }
    LuaMem.luaM_reallocvector_Proto = luaM_reallocvector_Proto;
    function luaM_reallocvector_LocVar(L, v, oldn, n, t) {
        ClassType.Assert((v[0] === null && oldn === 0) || (v[0].length === oldn));
        v[0] = luaM_reallocv_LocVar(L, v[0], n, t);
        return v[0];
    }
    LuaMem.luaM_reallocvector_LocVar = luaM_reallocvector_LocVar;
    //-------------------------------
    //
    //		 ** About the realloc function:
    //		 ** void * frealloc (void *ud, void *ptr, uint osize, uint nsize);
    //		 ** (`osize' is the old size, `nsize' is the new size)
    //		 **
    //		 ** Lua ensures that (ptr == null) iff (osize == 0).
    //		 **
    //		 ** * frealloc(ud, null, 0, x) creates a new block of size `x'
    //		 **
    //		 ** * frealloc(ud, p, x, 0) frees the block `p'
    //		 ** (in this specific case, frealloc must return null).
    //		 ** particularly, frealloc(ud, null, 0, 0) does nothing
    //		 ** (which is equivalent to free(null) in ANSI C)
    //		 **
    //		 ** frealloc returns null if it cannot create or reallocate the area
    //		 ** (any reallocation to an equal or smaller size cannot fail!)
    //
    LuaMem.MINSIZEARRAY = 4;
    function luaM_growaux__long(L, block, size, limit, errormsg, t) {
        let newblock;
        let newsize;
        if (size[0] >= Conv.toInt(limit / 2)) {
            // cannot double it?
            if (size[0] >= limit) { // cannot grow even a little?
                LuaDebug.luaG_runerror(L, errormsg);
            }
            newsize = limit; // still have at least one free place
        }
        else {
            newsize = size[0] * 2;
            if (newsize < LuaMem.MINSIZEARRAY) {
                newsize = LuaMem.MINSIZEARRAY; // minimum size
            }
        }
        newblock = luaM_reallocv_long(L, block[0], newsize, t);
        size[0] = newsize; // update only when everything else is OK
        return newblock;
    }
    LuaMem.luaM_growaux__long = luaM_growaux__long;
    function luaM_growaux__Proto(L, block, size, limit, errormsg, t) {
        let newblock;
        let newsize;
        if (size[0] >= Conv.toInt(limit / 2)) {
            // cannot double it?
            if (size[0] >= limit) { // cannot grow even a little?
                LuaDebug.luaG_runerror(L, errormsg);
            }
            newsize = limit; // still have at least one free place
        }
        else {
            newsize = size[0] * 2;
            if (newsize < LuaMem.MINSIZEARRAY) {
                newsize = LuaMem.MINSIZEARRAY; // minimum size
            }
        }
        newblock = luaM_reallocv_Proto(L, block[0], newsize, t);
        size[0] = newsize; // update only when everything else is OK
        return newblock;
    }
    LuaMem.luaM_growaux__Proto = luaM_growaux__Proto;
    function luaM_growaux__TString(L, block, size, limit, errormsg, t) {
        let newblock;
        let newsize;
        if (size[0] >= Conv.toInt(limit / 2)) {
            // cannot double it?
            if (size[0] >= limit) { // cannot grow even a little?
                LuaDebug.luaG_runerror(L, errormsg);
            }
            newsize = limit; // still have at least one free place
        }
        else {
            newsize = size[0] * 2;
            if (newsize < LuaMem.MINSIZEARRAY) {
                newsize = LuaMem.MINSIZEARRAY; // minimum size
            }
        }
        newblock = luaM_reallocv_TString(L, block[0], newsize, t);
        size[0] = newsize; // update only when everything else is OK
        return newblock;
    }
    LuaMem.luaM_growaux__TString = luaM_growaux__TString;
    function luaM_growaux__TValue(L, block, size, limit, errormsg, t) {
        let newblock;
        let newsize;
        if (size[0] >= Conv.toInt(limit / 2)) {
            // cannot double it?
            if (size[0] >= limit) { // cannot grow even a little?
                LuaDebug.luaG_runerror(L, errormsg);
            }
            newsize = limit; // still have at least one free place
        }
        else {
            newsize = size[0] * 2;
            if (newsize < LuaMem.MINSIZEARRAY) {
                newsize = LuaMem.MINSIZEARRAY; // minimum size
            }
        }
        newblock = luaM_reallocv_TValue(L, block[0], newsize, t);
        size[0] = newsize; // update only when everything else is OK
        return newblock;
    }
    LuaMem.luaM_growaux__TValue = luaM_growaux__TValue;
    function luaM_growaux__LocVar(L, block, size, limit, errormsg, t) {
        let newblock;
        let newsize;
        if (size[0] >= Conv.toInt(limit / 2)) {
            // cannot double it?
            if (size[0] >= limit) { // cannot grow even a little?
                LuaDebug.luaG_runerror(L, errormsg);
            }
            newsize = limit; // still have at least one free place
        }
        else {
            newsize = size[0] * 2;
            if (newsize < LuaMem.MINSIZEARRAY) {
                newsize = LuaMem.MINSIZEARRAY; // minimum size
            }
        }
        newblock = luaM_reallocv_LocVar(L, block[0], newsize, t);
        size[0] = newsize; // update only when everything else is OK
        return newblock;
    }
    LuaMem.luaM_growaux__LocVar = luaM_growaux__LocVar;
    function luaM_growaux__int(L, block, size, limit, errormsg, t) {
        let newblock;
        let newsize;
        if (size[0] >= Conv.toInt(limit / 2)) {
            // cannot double it?
            if (size[0] >= limit) { // cannot grow even a little?
                LuaDebug.luaG_runerror(L, errormsg);
            }
            newsize = limit; // still have at least one free place
        }
        else {
            newsize = size[0] * 2;
            if (newsize < LuaMem.MINSIZEARRAY) {
                newsize = LuaMem.MINSIZEARRAY; // minimum size
            }
        }
        newblock = luaM_reallocv_int(L, block[0], newsize, t);
        size[0] = newsize; // update only when everything else is OK
        return newblock;
    }
    LuaMem.luaM_growaux__int = luaM_growaux__int;
    //-------------------------------
    function luaM_toobig(L) {
        LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("memory allocation error: block too big"));
        return null; // to avoid warnings
    }
    LuaMem.luaM_toobig = luaM_toobig;
    //
    //		 ** generic allocation routine.
    //
    function luaM_realloc_(L, t) {
        const unmanaged_size = Conv.toInt(CLib.GetUnmanagedSize(t));
        const nsize = unmanaged_size;
        const new_obj = t.Alloc();
        AddTotalBytes(L, nsize);
        return new_obj;
    }
    LuaMem.luaM_realloc_ = luaM_realloc_;
    function luaM_realloc__Proto(L, arg1, arg2, arg3) {
        if (arg1 instanceof ClassType) {
            const ts = arg1;
            const unmanaged_size = Conv.toInt(ts.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
            const nsize = unmanaged_size;
            const new_obj = ts.Alloc(); //System.Activator.CreateInstance(typeof(T));
            AddTotalBytes(L, nsize);
            return new_obj;
        }
        const old_block = arg1;
        const new_size = arg2;
        const t = arg3;
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newArray(new_size, null);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = t.Alloc(); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) {
            for (let i = 0; i < new_size; i++) {
                const elem = (new_block[i] instanceof LuaObject.ArrayElement) ? new_block[i] : null;
                ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
                elem.set_index(i);
                elem.set_array(new_block);
            }
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__Proto = luaM_realloc__Proto;
    function luaM_realloc__char(L, old_block, new_size, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newChars(new_size);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = Conv.toChar(t.Alloc()); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) { // FIXME:not necessary
            // new_block holds chars; no ArrayElement indexing.
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__char = luaM_realloc__char;
    function luaM_realloc__TValue(L, old_block, new_size, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newArray(new_size, null);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = t.Alloc(); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) {
            for (let i = 0; i < new_size; i++) {
                const elem = (new_block[i] instanceof LuaObject.ArrayElement) ? new_block[i] : null;
                ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
                elem.set_index(i);
                elem.set_array(new_block);
            }
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__TValue = luaM_realloc__TValue;
    function luaM_realloc__TString(L, old_block, new_size, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newArray(new_size, null);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = t.Alloc(); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) {
            for (let i = 0; i < new_size; i++) {
                const elem = (new_block[i] instanceof LuaObject.ArrayElement) ? new_block[i] : null;
                ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
                elem.set_index(i);
                elem.set_array(new_block);
            }
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__TString = luaM_realloc__TString;
    function luaM_realloc__Udata(L, old_block, new_size, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newArray(new_size, null);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = t.Alloc(); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) {
            for (let i = 0; i < new_size; i++) {
                const elem = (new_block[i] instanceof LuaObject.ArrayElement) ? new_block[i] : null;
                ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
                elem.set_index(i);
                elem.set_array(new_block);
            }
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__Udata = luaM_realloc__Udata;
    function luaM_realloc__CallInfo(L, old_block, new_size, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newArray(new_size, null);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = t.Alloc(); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) {
            for (let i = 0; i < new_size; i++) {
                const elem = (new_block[i] instanceof LuaObject.ArrayElement) ? new_block[i] : null;
                ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
                elem.set_index(i);
                elem.set_array(new_block);
            }
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__CallInfo = luaM_realloc__CallInfo;
    function luaM_realloc__long(L, old_block, new_size, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newInts(new_size);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = Conv.toLong(t.Alloc()); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) { //FIXME: not necessary
            // new_block holds longs; no ArrayElement indexing.
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__long = luaM_realloc__long;
    function luaM_realloc__int(L, old_block, new_size, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newInts(new_size);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = Conv.toInt(t.Alloc()); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) { //FIXME: not necessary
            // new_block holds ints; no ArrayElement indexing.
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__int = luaM_realloc__int;
    function luaM_realloc__LocVar(L, old_block, new_size, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newArray(new_size, null);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = t.Alloc(); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) {
            // LocVar is not an ArrayElement in the TS hierarchy; CanIndex(TYPE_LOCVAR)
            // is false, so this matches the Java check and is unreachable at runtime.
            for (let i = 0; i < new_size; i++) {
                const elem = (new_block[i] instanceof LuaObject.ArrayElement) ? new_block[i] : null;
                ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
                elem.set_index(i);
                elem.set_array(new_block);
            }
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__LocVar = luaM_realloc__LocVar;
    function luaM_realloc__Node(L, old_block, new_size, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newArray(new_size, null);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = t.Alloc(); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) {
            for (let i = 0; i < new_size; i++) {
                const elem = (new_block[i] instanceof LuaObject.ArrayElement) ? new_block[i] : null;
                ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
                elem.set_index(i);
                elem.set_array(new_block);
            }
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__Node = luaM_realloc__Node;
    function luaM_realloc__GCObject(L, old_block, new_size, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newArray(new_size, null);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = t.Alloc(); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) {
            for (let i = 0; i < new_size; i++) {
                const elem = (new_block[i] instanceof LuaObject.ArrayElement) ? new_block[i] : null;
                ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
                elem.set_index(i);
                elem.set_array(new_block);
            }
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__GCObject = luaM_realloc__GCObject;
    function CanIndex(t) {
        return t.CanIndex();
    }
    LuaMem.CanIndex = CanIndex;
    function AddTotalBytes(L, num_bytes) {
        LuaState.G(L).totalbytes += Conv.toInt(num_bytes); //uint
    }
    LuaMem.AddTotalBytes = AddTotalBytes;
    function SubtractTotalBytes(L, num_bytes) {
        LuaState.G(L).totalbytes -= Conv.toInt(num_bytes); //uint
    }
    LuaMem.SubtractTotalBytes = SubtractTotalBytes;
    //static void AddTotalBytes(lua_State L, uint num_bytes) {G(L).totalbytes += num_bytes;}
    //static void SubtractTotalBytes(lua_State L, uint num_bytes) {G(L).totalbytes -= num_bytes;}
    function luaM_realloc__Closure(L, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const nsize = unmanaged_size;
        const new_obj = t.Alloc(); //System.Activator.CreateInstance(typeof(T));
        AddTotalBytes(L, nsize);
        return new_obj;
    }
    LuaMem.luaM_realloc__Closure = luaM_realloc__Closure;
    function luaM_realloc__UpVal(L, arg1, arg2, arg3) {
        if (arg1 instanceof ClassType) {
            const ts = arg1;
            const unmanaged_size = Conv.toInt(ts.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
            const nsize = unmanaged_size;
            const new_obj = ts.Alloc(); //System.Activator.CreateInstance(typeof(T));
            AddTotalBytes(L, nsize);
            return new_obj;
        }
        const old_block = arg1;
        const new_size = arg2;
        const t = arg3;
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newArray(new_size, null);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = t.Alloc(); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) {
            for (let i = 0; i < new_size; i++) {
                const elem = (new_block[i] instanceof LuaObject.ArrayElement) ? new_block[i] : null;
                ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
                elem.set_index(i);
                elem.set_array(new_block);
            }
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__UpVal = luaM_realloc__UpVal;
    function luaM_realloc__lua_State(L, t) {
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const nsize = unmanaged_size;
        const new_obj = t.Alloc(); //System.Activator.CreateInstance(typeof(T));
        AddTotalBytes(L, nsize);
        return new_obj;
    }
    LuaMem.luaM_realloc__lua_State = luaM_realloc__lua_State;
    function luaM_realloc__Table(L, arg1, arg2, arg3) {
        if (arg1 instanceof ClassType) {
            const ts = arg1;
            const unmanaged_size = Conv.toInt(ts.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
            const nsize = unmanaged_size;
            const new_obj = ts.Alloc(); //System.Activator.CreateInstance(typeof(T));
            AddTotalBytes(L, nsize);
            return new_obj;
        }
        const old_block = arg1;
        const new_size = arg2;
        const t = arg3;
        const unmanaged_size = Conv.toInt(t.GetUnmanagedSize()); //CLib.GetUnmanagedSize(typeof(T));
        const old_size = (old_block === null) ? 0 : old_block.length;
        const osize = old_size * unmanaged_size;
        const nsize = new_size * unmanaged_size;
        const new_block = Conv.newArray(new_size, null);
        for (let i = 0; i < Math.min(old_size, new_size); i++) {
            new_block[i] = old_block[i];
        }
        for (let i = old_size; i < new_size; i++) {
            new_block[i] = t.Alloc(); // System.Activator.CreateInstance(typeof(T));
        }
        if (CanIndex(t)) {
            for (let i = 0; i < new_size; i++) {
                const elem = (new_block[i] instanceof LuaObject.ArrayElement) ? new_block[i] : null;
                ClassType.Assert(elem !== null, `Need to derive type ${t.GetTypeString()} from ArrayElement`);
                elem.set_index(i);
                elem.set_array(new_block);
            }
        }
        SubtractTotalBytes(L, osize);
        AddTotalBytes(L, nsize);
        return new_block;
    }
    LuaMem.luaM_realloc__Table = luaM_realloc__Table;
})(LuaMem || (LuaMem = {}));
// Java LuaGC.java
//
// ** $Id: lgc.c,v 2.38.1.1 2007/12/27 13:02:25 roberto Exp $
// ** Garbage Collector
// ** See Copyright Notice in lua.h
//
var LuaGC;
(function (LuaGC) {
    // ** Possible states of the Garbage Collector
    LuaGC.GCSpause = 0;
    LuaGC.GCSpropagate = 1;
    LuaGC.GCSsweepstring = 2;
    LuaGC.GCSsweep = 3;
    LuaGC.GCSfinalize = 4;
    // ** some useful bit tricks
    function resetbits(x, m) {
        x[0] &= Conv.toByte(~m); //lu_byte
        return x[0];
    }
    LuaGC.resetbits = resetbits;
    function setbits(x, m) {
        x[0] |= Conv.toByte(m); //lu_byte
        return x[0];
    }
    LuaGC.setbits = setbits;
    function testbits(x, m) {
        return (x & Conv.toByte(m)) !== 0; //lu_byte
    }
    LuaGC.testbits = testbits;
    function bitmask(b) {
        return 1 << b;
    }
    LuaGC.bitmask = bitmask;
    function bit2mask(b1, b2) {
        return (bitmask(b1) | bitmask(b2));
    }
    LuaGC.bit2mask = bit2mask;
    function l_setbit(x, b) {
        return setbits(x, bitmask(b)); //ref
    }
    LuaGC.l_setbit = l_setbit;
    function resetbit(x, b) {
        return resetbits(x, bitmask(b)); //ref
    }
    LuaGC.resetbit = resetbit;
    function testbit(x, b) {
        return testbits(x, bitmask(b));
    }
    LuaGC.testbit = testbit;
    function set2bits(x, b1, b2) {
        return setbits(x, (bit2mask(b1, b2))); //ref
    }
    LuaGC.set2bits = set2bits;
    function reset2bits(x, b1, b2) {
        return resetbits(x, (bit2mask(b1, b2))); //ref
    }
    LuaGC.reset2bits = reset2bits;
    function test2bits(x, b1, b2) {
        return testbits(x, (bit2mask(b1, b2)));
    }
    LuaGC.test2bits = test2bits;
    //
    // ** Layout for bit use in `marked' field:
    // ** bit 0 - object is white (type 0)
    // ** bit 1 - object is white (type 1)
    // ** bit 2 - object is black
    // ** bit 3 - for userdata: has been finalized
    // ** bit 3 - for tables: has weak keys
    // ** bit 4 - for tables: has weak values
    // ** bit 5 - object is fixed (should not be collected)
    // ** bit 6 - object is "super" fixed (only the main thread)
    //
    LuaGC.WHITE0BIT = 0;
    LuaGC.WHITE1BIT = 1;
    LuaGC.BLACKBIT = 2;
    LuaGC.FINALIZEDBIT = 3;
    LuaGC.KEYWEAKBIT = 3;
    LuaGC.VALUEWEAKBIT = 4;
    LuaGC.FIXEDBIT = 5;
    LuaGC.SFIXEDBIT = 6;
    LuaGC.WHITEBITS = bit2mask(LuaGC.WHITE0BIT, LuaGC.WHITE1BIT);
    function iswhite(x) {
        return test2bits(x.getGch().marked, LuaGC.WHITE0BIT, LuaGC.WHITE1BIT);
    }
    LuaGC.iswhite = iswhite;
    function isblack(x) {
        return testbit(x.getGch().marked, LuaGC.BLACKBIT);
    }
    LuaGC.isblack = isblack;
    function isgray(x) {
        return (!isblack(x) && !iswhite(x));
    }
    LuaGC.isgray = isgray;
    function otherwhite(g) {
        return g.currentwhite ^ LuaGC.WHITEBITS;
    }
    LuaGC.otherwhite = otherwhite;
    function isdead(g, v) {
        return (v.getGch().marked & otherwhite(g) & LuaGC.WHITEBITS) !== 0;
    }
    LuaGC.isdead = isdead;
    function changewhite(x) {
        x.getGch().marked ^= Conv.toByte(LuaGC.WHITEBITS);
    }
    LuaGC.changewhite = changewhite;
    function gray2black(x) {
        const marked_ref = Conv.newInts(1);
        const gcheader = x.getGch();
        marked_ref[0] = gcheader.marked;
        l_setbit(marked_ref, LuaGC.BLACKBIT); //ref
        gcheader.marked = marked_ref[0];
    }
    LuaGC.gray2black = gray2black;
    function valiswhite(x) {
        return (LuaObject.iscollectable(x) && iswhite(LuaObject.gcvalue(x)));
    }
    LuaGC.valiswhite = valiswhite;
    function luaC_white(g) {
        return Conv.toByte(g.currentwhite & LuaGC.WHITEBITS);
    }
    LuaGC.luaC_white = luaC_white;
    function luaC_checkGC(L) {
        //condhardstacktests(luaD_reallocstack(L, L.stacksize - EXTRA_STACK - 1));
        //luaD_reallocstack(L, L.stacksize - EXTRA_STACK - 1);
        if (LuaState.G(L).totalbytes >= LuaState.G(L).GCthreshold) {
            luaC_step(L);
        }
    }
    LuaGC.luaC_checkGC = luaC_checkGC;
    function luaC_barrier(L, p, v) {
        if (valiswhite(v) && isblack(LuaState.obj2gco(p))) {
            luaC_barrierf(L, LuaState.obj2gco(p), LuaObject.gcvalue(v));
        }
    }
    LuaGC.luaC_barrier = luaC_barrier;
    function luaC_barriert(L, t, v) {
        if (valiswhite(v) && isblack(LuaState.obj2gco(t))) {
            luaC_barrierback(L, t);
        }
    }
    LuaGC.luaC_barriert = luaC_barriert;
    function luaC_objbarrier(L, p, o) {
        if (iswhite(LuaState.obj2gco(o)) && isblack(LuaState.obj2gco(p))) {
            luaC_barrierf(L, LuaState.obj2gco(p), LuaState.obj2gco(o));
        }
    }
    LuaGC.luaC_objbarrier = luaC_objbarrier;
    function luaC_objbarriert(L, t, o) {
        if (iswhite(LuaState.obj2gco(o)) && isblack(LuaState.obj2gco(t))) {
            luaC_barrierback(L, t);
        }
    }
    LuaGC.luaC_objbarriert = luaC_objbarriert;
    LuaGC.GCSTEPSIZE = 1024; //uint
    LuaGC.GCSWEEPMAX = 40;
    LuaGC.GCSWEEPCOST = 10;
    LuaGC.GCFINALIZECOST = 100;
    LuaGC.maskmarks = Conv.toByte(~(bitmask(LuaGC.BLACKBIT) | LuaGC.WHITEBITS));
    function makewhite(g, x) {
        x.getGch().marked = Conv.toByte((x.getGch().marked & LuaGC.maskmarks) | luaC_white(g));
    }
    LuaGC.makewhite = makewhite;
    function white2gray(x) {
        const marked_ref = Conv.newInts(1);
        const gcheader = x.getGch();
        marked_ref[0] = gcheader.marked;
        reset2bits(marked_ref, LuaGC.WHITE0BIT, LuaGC.WHITE1BIT); //ref
        gcheader.marked = marked_ref[0];
    }
    LuaGC.white2gray = white2gray;
    function black2gray(x) {
        const marked_ref = Conv.newInts(1);
        const gcheader = x.getGch();
        marked_ref[0] = gcheader.marked;
        resetbit(marked_ref, LuaGC.BLACKBIT); //ref
        gcheader.marked = marked_ref[0];
    }
    LuaGC.black2gray = black2gray;
    function stringmark(s) {
        const marked_ref = Conv.newInts(1);
        const gcheader = s.getGch();
        marked_ref[0] = gcheader.marked;
        reset2bits(marked_ref, LuaGC.WHITE0BIT, LuaGC.WHITE1BIT); //ref
        gcheader.marked = marked_ref[0];
    }
    LuaGC.stringmark = stringmark;
    function isfinalized(u) {
        return testbit(u.marked, LuaGC.FINALIZEDBIT);
    }
    LuaGC.isfinalized = isfinalized;
    function markfinalized(u) {
        let marked = u.marked; // can't pass properties in as ref - lu_byte
        const marked_ref = Conv.newInts(1);
        marked_ref[0] = marked;
        l_setbit(marked_ref, LuaGC.FINALIZEDBIT); //ref
        marked = marked_ref[0];
        u.marked = marked;
    }
    LuaGC.markfinalized = markfinalized;
    LuaGC.KEYWEAK = bitmask(LuaGC.KEYWEAKBIT);
    LuaGC.VALUEWEAK = bitmask(LuaGC.VALUEWEAKBIT);
    function markvalue(g, o) {
        LuaObject.checkconsistency(o);
        if (LuaObject.iscollectable(o) && iswhite(LuaObject.gcvalue(o))) {
            reallymarkobject(g, LuaObject.gcvalue(o));
        }
    }
    LuaGC.markvalue = markvalue;
    function markobject(g, t) {
        if (iswhite(LuaState.obj2gco(t))) {
            reallymarkobject(g, LuaState.obj2gco(t));
        }
    }
    LuaGC.markobject = markobject;
    function setthreshold(g) {
        g.GCthreshold = ((g.estimate / 100) * g.gcpause); //(uint)
    }
    LuaGC.setthreshold = setthreshold;
    function removeentry(n) {
        LuaLimits.lua_assert(LuaObject.ttisnil(LuaTable.gval(n)));
        if (LuaObject.iscollectable(LuaTable.gkey(n))) {
            LuaObject.setttype(LuaTable.gkey(n), LuaObject.LUA_TDEADKEY); // dead key; remove it
        }
    }
    function reallymarkobject(g, o) {
        LuaLimits.lua_assert(iswhite(o) && !isdead(g, o));
        white2gray(o);
        switch (o.getGch().tt) {
            case Lua.LUA_TSTRING: {
                return;
            }
            case Lua.LUA_TUSERDATA: {
                const mt = LuaState.gco2u(o).metatable;
                gray2black(o); // udata are never gray
                if (mt !== null) {
                    markobject(g, mt);
                }
                markobject(g, LuaState.gco2u(o).env);
                return;
            }
            case LuaObject.LUA_TUPVAL: {
                const uv = LuaState.gco2uv(o);
                markvalue(g, uv.v);
                if (uv.v === uv.u.value) { // closed?
                    gray2black(o); // open upvalues are never black
                }
                return;
            }
            case Lua.LUA_TFUNCTION: {
                LuaState.gco2cl(o).c.setGclist(g.gray);
                g.gray = o;
                break;
            }
            case Lua.LUA_TTABLE: {
                LuaState.gco2h(o).gclist = g.gray;
                g.gray = o;
                break;
            }
            case Lua.LUA_TTHREAD: {
                LuaState.gco2th(o).gclist = g.gray;
                g.gray = o;
                break;
            }
            case LuaObject.LUA_TPROTO: {
                LuaState.gco2p(o).gclist = g.gray;
                g.gray = o;
                break;
            }
            default: {
                LuaLimits.lua_assert(0);
                break;
            }
        }
    }
    function marktmu(g) {
        let u = g.tmudata;
        if (u !== null) {
            do {
                u = u.getGch().next;
                makewhite(g, u); // may be marked, if left from previous GC
                reallymarkobject(g, u);
            } while (u !== g.tmudata);
        }
    }
    // move `dead' udata that need finalization to list `tmudata'
    function luaC_separateudata(L, all) {
        const g = LuaState.G(L);
        let deadmem = 0; //uint
        let p = new LuaState.NextRef(g.mainthread);
        let curr;
        while ((curr = p.get()) !== null) {
            if (!(iswhite(curr) || (all !== 0)) || isfinalized(LuaState.gco2u(curr))) {
                p = new LuaState.NextRef(curr.getGch()); // don't bother with them
            }
            else if (LuaTM.fasttm(L, LuaState.gco2u(curr).metatable, LuaTM.TMS.TM_GC) === null) {
                markfinalized(LuaState.gco2u(curr)); // don't need finalization
                p = new LuaState.NextRef(curr.getGch());
            }
            else {
                // must call its gc method
                deadmem += LuaString.sizeudata(LuaState.gco2u(curr)); //(uint)
                markfinalized(LuaState.gco2u(curr));
                p.set(curr.getGch().next);
                // link `curr' at the end of `tmudata' list
                if (g.tmudata === null) { // list is empty?
                    g.tmudata = curr.getGch().next = curr; // creates a circular list
                }
                else {
                    curr.getGch().next = g.tmudata.getGch().next;
                    g.tmudata.getGch().next = curr;
                    g.tmudata = curr;
                }
            }
        }
        return deadmem;
    }
    LuaGC.luaC_separateudata = luaC_separateudata;
    function traversetable(g, h) {
        let i;
        let weakkey = 0;
        let weakvalue = 0;
        //const
        let mode;
        if (h.metatable !== null) {
            markobject(g, h.metatable);
        }
        mode = LuaTM.gfasttm(g, h.metatable, LuaTM.TMS.TM_MODE);
        if ((mode !== null) && LuaObject.ttisstring(mode)) {
            // is there a weak mode?
            weakkey = (CLib.CharPtr.isNotEqual(CLib.strchr(LuaObject.svalue(mode), 107), null)) ? 1 : 0; // 'k'
            weakvalue = (CLib.CharPtr.isNotEqual(CLib.strchr(LuaObject.svalue(mode), 118), null)) ? 1 : 0; // 'v'
            if ((weakkey !== 0) || (weakvalue !== 0)) {
                // is really weak?
                h.marked &= Conv.toByte(~(LuaGC.KEYWEAK | LuaGC.VALUEWEAK)); // clear bits
                h.marked |= LuaLimits.cast_byte((weakkey << LuaGC.KEYWEAKBIT) | (weakvalue << LuaGC.VALUEWEAKBIT));
                h.gclist = g.weak; // must be cleared after GC,...
                g.weak = LuaState.obj2gco(h); //... so put in the appropriate list
            }
        }
        if ((weakkey !== 0) && (weakvalue !== 0)) {
            return 1;
        }
        if (weakvalue === 0) {
            i = h.sizearray;
            while ((i--) !== 0) {
                markvalue(g, h.array[i]);
            }
        }
        i = LuaObject.sizenode(h);
        while ((i--) !== 0) {
            const n = LuaTable.gnode(h, i);
            LuaLimits.lua_assert(LuaObject.ttype(LuaTable.gkey(n)) !== LuaObject.LUA_TDEADKEY || LuaObject.ttisnil(LuaTable.gval(n)));
            if (LuaObject.ttisnil(LuaTable.gval(n))) {
                removeentry(n); // remove empty entries
            }
            else {
                LuaLimits.lua_assert(LuaObject.ttisnil(LuaTable.gkey(n)));
                if (weakkey === 0) {
                    markvalue(g, LuaTable.gkey(n));
                }
                if (weakvalue === 0) {
                    markvalue(g, LuaTable.gval(n));
                }
            }
        }
        return ((weakkey !== 0) || (weakvalue !== 0)) ? 1 : 0;
    }
    //
    // ** All marks are conditional because a GC may happen while the
    // ** prototype is still being created
    //
    function traverseproto(g, f) {
        let i;
        if (f.source !== null) {
            stringmark(f.source);
        }
        for (i = 0; i < f.sizek; i++) { // mark literals
            markvalue(g, f.k[i]);
        }
        for (i = 0; i < f.sizeupvalues; i++) {
            // mark upvalue names
            if (f.upvalues[i] !== null) {
                stringmark(f.upvalues[i]);
            }
        }
        for (i = 0; i < f.sizep; i++) {
            // mark nested protos
            if (f.p[i] !== null) {
                markobject(g, f.p[i]);
            }
        }
        for (i = 0; i < f.sizelocvars; i++) {
            // mark local-variable names
            if (f.locvars[i].varname !== null) {
                stringmark(f.locvars[i].varname);
            }
        }
    }
    function traverseclosure(g, cl) {
        markobject(g, cl.c.getEnv());
        if (cl.c.getIsC() !== 0) {
            let i;
            for (i = 0; i < cl.c.getNupvalues(); i++) { // mark its upvalues
                markvalue(g, cl.c.upvalue[i]);
            }
        }
        else {
            let i;
            LuaLimits.lua_assert(cl.l.getNupvalues() === cl.l.p.nups);
            markobject(g, cl.l.p);
            for (i = 0; i < cl.l.getNupvalues(); i++) { // mark its upvalues
                markobject(g, cl.l.upvals[i]);
            }
        }
    }
    function checkstacksizes(L, max) {
        const ci_used = LuaLimits.cast_int(LuaState.CallInfo.minus(L.ci, L.base_ci[0])); // number of `ci' in use
        const s_used = LuaLimits.cast_int(LuaObject.TValue.minus(max, L.stack)); // part of stack in use
        if (L.size_ci > LuaConf.LUAI_MAXCALLS) { // handling overflow?
            return; // do not touch the stacks
        }
        if (4 * ci_used < L.size_ci && 2 * LuaState.BASIC_CI_SIZE < L.size_ci) {
            LuaDo.luaD_reallocCI(L, Conv.toInt(L.size_ci / 2)); // still big enough...
        }
        //condhardstacktests(luaD_reallocCI(L, ci_used + 1));
        if (4 * s_used < L.stacksize && 2 * (LuaState.BASIC_STACK_SIZE + LuaState.EXTRA_STACK) < L.stacksize) {
            LuaDo.luaD_reallocstack(L, Conv.toInt(L.stacksize / 2)); // still big enough...
        }
        //condhardstacktests(luaD_reallocstack(L, s_used));
    }
    function traversestack(g, l) {
        const o = Conv.newArray(1, null); //StkId
        o[0] = new LuaObject.TValue();
        let lim; //StkId
        const ci = Conv.newArray(1, null);
        ci[0] = new LuaState.CallInfo();
        markvalue(g, LuaState.gt(l));
        lim = l.top;
        for (ci[0] = l.base_ci[0]; LuaState.CallInfo.lessEqual(ci[0], l.ci); LuaState.CallInfo.inc(ci)) { //ref
            LuaLimits.lua_assert(LuaObject.TValue.lessEqual(ci[0].top, l.stack_last));
            if (LuaObject.TValue.lessThan(lim, ci[0].top)) {
                lim = ci[0].top;
            }
            // C advances a pointer and compares it; JS's CallInfo.inc dereferences
            // the next slot, which would be out of bounds after the last ci.
            if (ci[0] === l.ci)
                break;
        }
        for (o[0] = l.stack[0]; LuaObject.TValue.lessThan(o[0], l.top); LuaObject.TValue.inc(o)) { //ref - StkId
            markvalue(g, o[0]);
        }
        for (; LuaObject.TValue.lessEqual(o[0], lim); LuaObject.TValue.inc(o)) { //ref - StkId
            LuaObject.setnilvalue(o[0]);
        }
        checkstacksizes(l, lim);
    }
    //
    // ** traverse one gray object, turning it to black.
    // ** Returns `quantity' traversed.
    //
    function propagatemark(g) {
        const o = g.gray;
        LuaLimits.lua_assert(isgray(o));
        gray2black(o);
        switch (o.getGch().tt) {
            case Lua.LUA_TTABLE: {
                const h = LuaState.gco2h(o);
                g.gray = h.gclist;
                if (traversetable(g, h) !== 0) { // table is weak?
                    black2gray(o); // keep it gray
                }
                return CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TABLE)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TVALUE)) * h.sizearray + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_NODE)) * LuaObject.sizenode(h); //typeof(Node) - typeof(TValue) - typeof(Table)
            }
            case Lua.LUA_TFUNCTION: {
                const cl = LuaState.gco2cl(o);
                g.gray = cl.c.getGclist();
                traverseclosure(g, cl);
                return (cl.c.getIsC() !== 0) ? LuaFunc.sizeCclosure(cl.c.getNupvalues()) : LuaFunc.sizeLclosure(cl.l.getNupvalues());
            }
            case Lua.LUA_TTHREAD: {
                const th = LuaState.gco2th(o);
                g.gray = th.gclist;
                th.gclist = g.grayagain;
                g.grayagain = o;
                black2gray(o);
                traversestack(g, th);
                //typeof(lua_State)
                //typeof(TValue)
                //typeof(CallInfo)
                return CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LUA_STATE)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TVALUE)) * th.stacksize + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CALLINFO)) * th.size_ci;
            }
            case LuaObject.LUA_TPROTO: {
                const p = LuaState.gco2p(o);
                g.gray = p.gclist;
                traverseproto(g, p);
                //typeof(Proto)
                //typeof(long/*UInt32*//*Instruction*/)
                //typeof(Proto)
                //typeof(TValue)
                //typeof(int)
                //typeof(LocVar)
                //typeof(TString)
                return CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_PROTO)) + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LONG)) * p.sizecode + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_PROTO)) * p.sizep + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TVALUE)) * p.sizek + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_INT)) * p.sizelineinfo + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LOCVAR)) * p.sizelocvars + CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_TSTRING)) * p.sizeupvalues;
            }
            default: {
                LuaLimits.lua_assert(0);
                return 0;
            }
        }
    }
    function propagateall(g) {
        let m = 0; //uint
        while (g.gray !== null) {
            m += propagatemark(g); //(uint)
        }
        return m;
    }
    //
    // ** The next function tells whether a key or value can be cleared from
    // ** a weak table. Non-collectable objects are never removed from weak
    // ** tables. Strings behave as `values', so are never removed too. for
    // ** other objects: if really collected, cannot keep them; for userdata
    // ** being finalized, keep them in keys, but not in values
    //
    function iscleared(o, iskey) {
        if (!LuaObject.iscollectable(o)) {
            return false;
        }
        if (LuaObject.ttisstring(o)) {
            stringmark(LuaObject.rawtsvalue(o)); // strings are `values', so are never weak
            return false;
        }
        return iswhite(LuaObject.gcvalue(o)) || (LuaObject.ttisuserdata(o) && (!iskey && isfinalized(LuaObject.uvalue(o))));
    }
    //
    // ** clear collected entries from weaktables
    //
    function cleartable(l) {
        while (l !== null) {
            const h = LuaState.gco2h(l);
            let i = h.sizearray;
            LuaLimits.lua_assert(testbit(h.marked, LuaGC.VALUEWEAKBIT) || testbit(h.marked, LuaGC.KEYWEAKBIT));
            if (testbit(h.marked, LuaGC.VALUEWEAKBIT)) {
                while (i-- !== 0) {
                    const o = h.array[i];
                    if (iscleared(o, false)) { // value was collected?
                        LuaObject.setnilvalue(o); // remove value
                    }
                }
            }
            i = LuaObject.sizenode(h);
            while (i-- !== 0) {
                const n = LuaTable.gnode(h, i);
                if (!LuaObject.ttisnil(LuaTable.gval(n)) && (iscleared(LuaTable.key2tval(n), true) || iscleared(LuaTable.gval(n), false))) { // non-empty entry?
                    LuaObject.setnilvalue(LuaTable.gval(n)); // remove value...
                    removeentry(n); // remove entry from Table
                }
            }
            l = h.gclist;
        }
    }
    function freeobj(L, o) {
        switch (o.getGch().tt) {
            case LuaObject.LUA_TPROTO: {
                LuaFunc.luaF_freeproto(L, LuaState.gco2p(o));
                break;
            }
            case Lua.LUA_TFUNCTION: {
                LuaFunc.luaF_freeclosure(L, LuaState.gco2cl(o));
                break;
            }
            case LuaObject.LUA_TUPVAL: {
                LuaFunc.luaF_freeupval(L, LuaState.gco2uv(o));
                break;
            }
            case Lua.LUA_TTABLE: {
                LuaTable.luaH_free(L, LuaState.gco2h(o));
                break;
            }
            case Lua.LUA_TTHREAD: {
                LuaLimits.lua_assert(LuaState.gco2th(o) !== L && LuaState.gco2th(o) !== LuaState.G(L).mainthread);
                LuaState.luaE_freethread(L, LuaState.gco2th(o));
                break;
            }
            case Lua.LUA_TSTRING: {
                LuaState.G(L).strt.nuse--;
                LuaMem.SubtractTotalBytes(L, LuaString.sizestring(LuaState.gco2ts(o)));
                LuaMem.luaM_freemem_TString(L, LuaState.gco2ts(o), new ClassType(ClassType.TYPE_TSTRING));
                break;
            }
            case Lua.LUA_TUSERDATA: {
                LuaMem.SubtractTotalBytes(L, LuaString.sizeudata(LuaState.gco2u(o)));
                LuaMem.luaM_freemem_Udata(L, LuaState.gco2u(o), new ClassType(ClassType.TYPE_UDATA));
                break;
            }
            default: {
                LuaLimits.lua_assert(0);
                break;
            }
        }
    }
    function sweepwholelist(L, p) {
        sweeplist(L, p, LuaLimits.MAX_LUMEM);
    }
    LuaGC.sweepwholelist = sweepwholelist;
    function sweeplist(L, p, count) {
        let curr;
        const g = LuaState.G(L);
        const deadmask = otherwhite(g);
        while ((curr = p.get()) !== null && count-- > 0) {
            if (curr.getGch().tt === Lua.LUA_TTHREAD) { // sweep open upvalues of each thread
                sweepwholelist(L, new LuaState.OpenValRef(LuaState.gco2th(curr)));
            }
            if (((curr.getGch().marked ^ LuaGC.WHITEBITS) & deadmask) !== 0) {
                // not dead?
                LuaLimits.lua_assert(isdead(g, curr) || testbit(curr.getGch().marked, LuaGC.FIXEDBIT));
                makewhite(g, curr); // make it white (for next cycle)
                p = new LuaState.NextRef(curr.getGch());
            }
            else {
                // must erase `curr'
                LuaLimits.lua_assert(isdead(g, curr) || deadmask === bitmask(LuaGC.SFIXEDBIT));
                p.set(curr.getGch().next);
                if (curr === g.rootgc) { // is the first element of the list?
                    g.rootgc = curr.getGch().next; // adjust first
                }
                freeobj(L, curr);
            }
        }
        return p;
    }
    function checkSizes(L) {
        const g = LuaState.G(L);
        // check size of string hash
        if (g.strt.nuse < Conv.toLong(Conv.toInt(g.strt.size / 4)) && g.strt.size > LuaLimits.MINSTRTABSIZE * 2) { //lu_int32 - UInt32
            LuaString.luaS_resize(L, Conv.toInt(g.strt.size / 2)); // table is too big
        }
        // check size of buffer
        if (LuaZIO.luaZ_sizebuffer(g.buff) > LuaLimits.LUA_MINBUFFER * 2) {
            // buffer too big?
            const newsize = Conv.toInt(LuaZIO.luaZ_sizebuffer(g.buff) / 2); //uint
            LuaZIO.luaZ_resizebuffer(L, g.buff, newsize); //(int)
        }
    }
    function GCTM(L) {
        const g = LuaState.G(L);
        const o = g.tmudata.getGch().next; // get first element
        const udata = LuaState.rawgco2u(o);
        let tm;
        // remove udata from `tmudata'
        if (o === g.tmudata) { // last element?
            g.tmudata = null;
        }
        else {
            g.tmudata.getGch().next = udata.uv.next;
        }
        udata.uv.next = g.mainthread.next; // return it to `root' list
        g.mainthread.next = o;
        makewhite(g, o);
        tm = LuaTM.fasttm(L, udata.uv.metatable, LuaTM.TMS.TM_GC);
        if (tm !== null) {
            const oldah = L.allowhook; //lu_byte
            const oldt = Conv.toLong(g.GCthreshold); //lu_mem - UInt32 - lu_mem - UInt32
            L.allowhook = 0; // stop debug hooks during GC tag method
            g.GCthreshold = 2 * g.totalbytes; // avoid GC steps
            LuaObject.setobj2s(L, L.top, tm);
            LuaObject.setuvalue(L, LuaObject.TValue.plus(L.top, 1), udata);
            L.top = LuaObject.TValue.plus(L.top, 2);
            LuaDo.luaD_call(L, LuaObject.TValue.minus(L.top, 2), 0);
            L.allowhook = oldah; // restore hooks
            g.GCthreshold = oldt; // restore threshold  - (uint)
        }
    }
    //
    // ** Call all GC tag methods
    //
    function luaC_callGCTM(L) {
        while (LuaState.G(L).tmudata !== null) {
            GCTM(L);
        }
    }
    LuaGC.luaC_callGCTM = luaC_callGCTM;
    function luaC_freeall(L) {
        const g = LuaState.G(L);
        let i;
        g.currentwhite = Conv.toByte(LuaGC.WHITEBITS | bitmask(LuaGC.SFIXEDBIT)); // mask to collect all elements
        sweepwholelist(L, new LuaState.RootGCRef(g));
        for (i = 0; i < g.strt.size; i++) { // free all string lists
            sweepwholelist(L, new LuaState.ArrayRef(g.strt.hash, i));
        }
    }
    LuaGC.luaC_freeall = luaC_freeall;
    function markmt(g) {
        let i;
        for (i = 0; i < LuaObject.NUM_TAGS; i++) {
            if (g.mt[i] !== null) {
                markobject(g, g.mt[i]);
            }
        }
    }
    // mark root set
    function markroot(L) {
        const g = LuaState.G(L);
        g.gray = null;
        g.grayagain = null;
        g.weak = null;
        markobject(g, g.mainthread);
        // make global table be traversed before main stack
        markvalue(g, LuaState.gt(g.mainthread));
        markvalue(g, LuaState.registry(L));
        markmt(g);
        g.gcstate = LuaGC.GCSpropagate;
    }
    function remarkupvals(g) {
        let uv;
        for (uv = g.uvhead.u.l.next; uv !== g.uvhead; uv = uv.u.l.next) {
            LuaLimits.lua_assert(uv.u.l.next.u.l.prev === uv && uv.u.l.prev.u.l.next === uv);
            if (isgray(LuaState.obj2gco(uv))) {
                markvalue(g, uv.v);
            }
        }
    }
    function atomic(L) {
        const g = LuaState.G(L);
        let udsize; // total size of userdata to be finalized  - uint
        // remark occasional upvalues of (maybe) dead threads
        remarkupvals(g);
        // traverse objects cautch by write barrier and by 'remarkupvals'
        propagateall(g);
        // remark weak tables
        g.gray = g.weak;
        g.weak = null;
        LuaLimits.lua_assert(!iswhite(LuaState.obj2gco(g.mainthread)));
        markobject(g, L); // mark running thread
        markmt(g); // mark basic metatables (again)
        propagateall(g);
        // remark gray again
        g.gray = g.grayagain;
        g.grayagain = null;
        propagateall(g);
        udsize = luaC_separateudata(L, 0); // separate userdata to be finalized
        marktmu(g); // mark `preserved' userdata
        udsize += propagateall(g); // remark, to propagate `preserveness'
        cleartable(g.weak); // remove collected objects from weak tables
        // flip current white
        g.currentwhite = LuaLimits.cast_byte(otherwhite(g));
        g.sweepstrgc = 0;
        g.sweepgc = new LuaState.RootGCRef(g);
        g.gcstate = LuaGC.GCSsweepstring;
        g.estimate = g.totalbytes - udsize; // first estimate
    }
    function singlestep(L) {
        const g = LuaState.G(L);
        //lua_checkmemory(L);
        switch (g.gcstate) {
            case LuaGC.GCSpause: {
                markroot(L); // start a new collection
                return 0;
            }
            case LuaGC.GCSpropagate: {
                if (g.gray !== null) {
                    return propagatemark(g);
                }
                else {
                    // no more `gray' objects
                    atomic(L); // finish mark phase
                    return 0;
                }
            }
            case LuaGC.GCSsweepstring: {
                const old = Conv.toLong(g.totalbytes); //lu_mem - UInt32 - lu_mem - UInt32
                sweepwholelist(L, new LuaState.ArrayRef(g.strt.hash, g.sweepstrgc++));
                if (g.sweepstrgc >= g.strt.size) { // nothing more to sweep?
                    g.gcstate = LuaGC.GCSsweep; // end sweep-string phase
                }
                LuaLimits.lua_assert(old >= g.totalbytes);
                g.estimate -= (old - g.totalbytes); //(uint)
                return LuaGC.GCSWEEPCOST;
            }
            case LuaGC.GCSsweep: {
                const old = Conv.toLong(g.totalbytes); //lu_mem - UInt32 - lu_mem - UInt32
                g.sweepgc = sweeplist(L, g.sweepgc, LuaGC.GCSWEEPMAX);
                if (g.sweepgc.get() === null) {
                    // nothing more to sweep?
                    checkSizes(L);
                    g.gcstate = LuaGC.GCSfinalize; // end sweep phase
                }
                LuaLimits.lua_assert(old >= g.totalbytes);
                g.estimate -= (old - g.totalbytes); //(uint)
                return LuaGC.GCSWEEPMAX * LuaGC.GCSWEEPCOST;
            }
            case LuaGC.GCSfinalize: {
                if (g.tmudata !== null) {
                    GCTM(L);
                    if (g.estimate > LuaGC.GCFINALIZECOST) {
                        g.estimate -= LuaGC.GCFINALIZECOST;
                    }
                    return LuaGC.GCFINALIZECOST;
                }
                else {
                    g.gcstate = LuaGC.GCSpause; // end collection
                    g.gcdept = 0;
                    return 0;
                }
            }
            default: {
                LuaLimits.lua_assert(0);
                return 0;
            }
        }
    }
    function luaC_step(L) {
        const g = LuaState.G(L);
        let lim = Conv.toInt(Conv.toInt(LuaGC.GCSTEPSIZE / 100) * g.gcstepmul); //l_mem - Int32 - l_mem - Int32
        if (lim === 0) {
            lim = Conv.toInt((LuaLimits.MAX_LUMEM - 1) / 2); // no limit  - l_mem - Int32
        }
        g.gcdept += g.totalbytes - g.GCthreshold;
        do {
            lim -= singlestep(L);
            if (g.gcstate === LuaGC.GCSpause) {
                break;
            }
        } while (lim > 0);
        if (g.gcstate !== LuaGC.GCSpause) {
            if (g.gcdept < LuaGC.GCSTEPSIZE) {
                g.GCthreshold = g.totalbytes + LuaGC.GCSTEPSIZE; // - lim/g.gcstepmul;
            }
            else {
                g.gcdept -= LuaGC.GCSTEPSIZE;
                g.GCthreshold = g.totalbytes;
            }
        }
        else {
            LuaLimits.lua_assert(g.totalbytes >= g.estimate);
            setthreshold(g);
        }
    }
    LuaGC.luaC_step = luaC_step;
    function luaC_fullgc(L) {
        const g = LuaState.G(L);
        if (g.gcstate <= LuaGC.GCSpropagate) {
            // reset sweep marks to sweep all elements (returning them to white)
            g.sweepstrgc = 0;
            g.sweepgc = new LuaState.RootGCRef(g);
            // reset other collector lists
            g.gray = null;
            g.grayagain = null;
            g.weak = null;
            g.gcstate = LuaGC.GCSsweepstring;
        }
        LuaLimits.lua_assert(g.gcstate !== LuaGC.GCSpause && g.gcstate !== LuaGC.GCSpropagate);
        // finish any pending sweep phase
        while (g.gcstate !== LuaGC.GCSfinalize) {
            LuaLimits.lua_assert(g.gcstate === LuaGC.GCSsweepstring || g.gcstate === LuaGC.GCSsweep);
            singlestep(L);
        }
        markroot(L);
        while (g.gcstate !== LuaGC.GCSpause) {
            singlestep(L);
        }
        setthreshold(g);
    }
    LuaGC.luaC_fullgc = luaC_fullgc;
    function luaC_barrierf(L, o, v) {
        const g = LuaState.G(L);
        LuaLimits.lua_assert(isblack(o) && iswhite(v) && !isdead(g, v) && !isdead(g, o));
        LuaLimits.lua_assert(g.gcstate !== LuaGC.GCSfinalize && g.gcstate !== LuaGC.GCSpause);
        LuaLimits.lua_assert(LuaObject.ttype(o.getGch()) !== Lua.LUA_TTABLE);
        // must keep invariant?
        if (g.gcstate === LuaGC.GCSpropagate) {
            reallymarkobject(g, v); // restore invariant
        }
        else { // don't mind
            makewhite(g, o); // mark as white just to avoid other barriers
        }
    }
    LuaGC.luaC_barrierf = luaC_barrierf;
    function luaC_barrierback(L, t) {
        const g = LuaState.G(L);
        const o = LuaState.obj2gco(t);
        LuaLimits.lua_assert(isblack(o) && !isdead(g, o));
        LuaLimits.lua_assert(g.gcstate !== LuaGC.GCSfinalize && g.gcstate !== LuaGC.GCSpause);
        black2gray(o); // make table gray (again)
        t.gclist = g.grayagain;
        g.grayagain = o;
    }
    LuaGC.luaC_barrierback = luaC_barrierback;
    function luaC_link(L, o, tt) {
        const g = LuaState.G(L);
        o.getGch().next = g.rootgc;
        g.rootgc = o;
        o.getGch().marked = luaC_white(g);
        o.getGch().tt = tt;
    }
    LuaGC.luaC_link = luaC_link;
    function luaC_linkupval(L, uv) {
        const g = LuaState.G(L);
        const o = LuaState.obj2gco(uv);
        o.getGch().next = g.rootgc; // link upvalue into `rootgc' list
        g.rootgc = o;
        if (isgray(o)) {
            if (g.gcstate === LuaGC.GCSpropagate) {
                gray2black(o); // closed upvalues need barrier
                luaC_barrier(L, uv, uv.v);
            }
            else {
                // sweep phase: sweep it (turning it into white)
                makewhite(g, o);
                LuaLimits.lua_assert(g.gcstate !== LuaGC.GCSfinalize && g.gcstate !== LuaGC.GCSpause);
            }
        }
    }
    LuaGC.luaC_linkupval = luaC_linkupval;
})(LuaGC || (LuaGC = {}));
// Java LuaDo.java
//
// ** $Id: ldo.c,v 2.38.1.3 2008/01/18 22:31:22 roberto Exp $
// ** Stack and Call structure of Lua
// ** See Copyright Notice in lua.h
var LuaDo;
(function (LuaDo) {
    function luaD_checkstack(L, n) {
        if (LuaObject.TValue.minus(L.stack_last, L.top) <= n) {
            luaD_growstack(L, n);
        }
        else {
            ///#if HARDSTACKTESTS
            // luaD_reallocstack(L, L.stacksize - EXTRA_STACK - 1);
            ///#endif
        }
    }
    LuaDo.luaD_checkstack = luaD_checkstack;
    function incr_top(L) {
        luaD_checkstack(L, 1);
        const top = Conv.newArray(1, null);
        top[0] = L.top;
        //StkId
        LuaObject.TValue.inc(top); //ref
        L.top = top[0];
    }
    LuaDo.incr_top = incr_top;
    // in the original C code these values save and restore the stack by number of bytes. marshalling sizeof
    // isn't that straightforward in managed languages, so i implement these by index instead.
    function savestack(L, p) {
        return LuaObject.TValue.toInt(p);
    }
    LuaDo.savestack = savestack;
    function restorestack(L, n) {
        return L.stack[n];
    }
    LuaDo.restorestack = restorestack;
    function saveci(L, p) {
        return LuaState.CallInfo.minus(p, L.base_ci);
    }
    LuaDo.saveci = saveci;
    function restoreci(L, n) {
        return L.base_ci[n];
    }
    LuaDo.restoreci = restoreci;
    // results from luaD_precall
    LuaDo.PCRLUA = 0; // initiated a call to a Lua function
    LuaDo.PCRC = 1; // did a call to a C function
    LuaDo.PCRYIELD = 2; // C funtion yielded
    /* chain list of long jump buffers */
    class lua_longjmp {
    }
    LuaDo.lua_longjmp = lua_longjmp;
    function luaD_seterrorobj(L, errcode, oldtop) {
        switch (errcode) {
            case Lua.LUA_ERRMEM: {
                LuaObject.setsvalue2s(L, oldtop, LuaString.luaS_newliteral(L, CLib.CharPtr.toCharPtr(LuaMem.MEMERRMSG)));
                break;
            }
            case Lua.LUA_ERRERR: {
                LuaObject.setsvalue2s(L, oldtop, LuaString.luaS_newliteral(L, CLib.CharPtr.toCharPtr("error in error handling")));
                break;
            }
            case Lua.LUA_ERRSYNTAX:
            case Lua.LUA_ERRRUN: {
                LuaObject.setobjs2s(L, oldtop, LuaObject.TValue.minus(L.top, 1)); // error message on current top
                break;
            }
        }
        L.top = LuaObject.TValue.plus(oldtop, 1);
    }
    LuaDo.luaD_seterrorobj = luaD_seterrorobj;
    function restore_stack_limit(L) {
        LuaLimits.lua_assert(LuaObject.TValue.toInt(L.stack_last) === L.stacksize - LuaState.EXTRA_STACK - 1);
        if (L.size_ci > LuaConf.LUAI_MAXCALLS) {
            // there was an overflow?
            const inuse = LuaState.CallInfo.minus(L.ci, L.base_ci);
            if (inuse + 1 < LuaConf.LUAI_MAXCALLS) { // can `undo' overflow?
                luaD_reallocCI(L, LuaConf.LUAI_MAXCALLS);
            }
        }
    }
    function resetstack(L, status) {
        L.ci = L.base_ci[0];
        L.base_ = L.ci.base_;
        LuaFunc.luaF_close(L, L.base_); // close eventual pending closures
        luaD_seterrorobj(L, status, L.base_);
        L.nCcalls = L.baseCcalls;
        L.allowhook = 1;
        restore_stack_limit(L);
        L.errfunc = 0;
        L.errorJmp = null;
    }
    function luaD_throw(L, errcode) {
        if (L.errorJmp !== null) {
            L.errorJmp.status = errcode;
            LuaConf.LUAI_THROW(L, L.errorJmp);
        }
        else {
            L.status = LuaLimits.cast_byte(errcode);
            if (LuaState.G(L).panic !== null) {
                resetstack(L, errcode);
                LuaLimits.lua_unlock(L);
                LuaState.G(L).panic.exec(L);
            }
            process.exit(CLib.EXIT_FAILURE);
        }
    }
    LuaDo.luaD_throw = luaD_throw;
    function luaD_rawrunprotected(L, f, ud) {
        const lj = new lua_longjmp();
        lj.status = 0;
        lj.previous = L.errorJmp; // chain new error handler
        L.errorJmp = lj;
        //LUAI_TRY(L, lj,
        //f(L, ud)
        //);
        if (LuaConf.CATCH_EXCEPTIONS) {
            try {
                f.exec(L, ud);
            }
            catch (e) {
                if (lj.status === 0) {
                    lj.status = -1;
                }
            }
        }
        else {
            try {
                f.exec(L, ud);
            }
            catch (e) {
                if (typeof process !== "undefined" && process.env && process.env.KURUMI_DEBUG_JS_ERRORS) {
                    console.error("Uncaught JavaScript exception inside the Lua VM:", e);
                }
                if (lj.status === 0) {
                    lj.status = -1;
                }
            }
        }
        L.errorJmp = lj.previous; // restore old error handler
        return lj.status;
    }
    LuaDo.luaD_rawrunprotected = luaD_rawrunprotected;
    // }======================================================
    function correctstack(L, oldstack) {
        // don't need to do this (the port stores stack positions by index)
    }
    function luaD_reallocstack(L, newsize) {
        const oldstack = L.stack;
        const realsize = newsize + 1 + LuaState.EXTRA_STACK;
        LuaLimits.lua_assert(LuaObject.TValue.toInt(L.stack_last) === L.stacksize - LuaState.EXTRA_STACK - 1);
        const stack = Conv.newArray(1, null);
        stack[0] = L.stack;
        LuaMem.luaM_reallocvector_TValue(L, stack, L.stacksize, realsize, new ClassType(ClassType.TYPE_TVALUE)); //, TValue - ref
        L.stack = stack[0];
        L.stacksize = realsize;
        L.stack_last = L.stack[newsize];
        correctstack(L, oldstack);
    }
    LuaDo.luaD_reallocstack = luaD_reallocstack;
    function luaD_reallocCI(L, newsize) {
        const oldci = L.base_ci[0];
        const base_ci = Conv.newArray(1, null);
        base_ci[0] = L.base_ci;
        LuaMem.luaM_reallocvector_CallInfo(L, base_ci, L.size_ci, newsize, new ClassType(ClassType.TYPE_CALLINFO)); //, CallInfo - ref
        L.base_ci = base_ci[0];
        L.size_ci = newsize;
        L.ci = L.base_ci[LuaState.CallInfo.minus(L.ci, oldci)];
        L.end_ci = L.base_ci[L.size_ci - 1];
    }
    LuaDo.luaD_reallocCI = luaD_reallocCI;
    function luaD_growstack(L, n) {
        if (n <= L.stacksize) { // double size is enough?
            luaD_reallocstack(L, 2 * L.stacksize);
        }
        else {
            luaD_reallocstack(L, L.stacksize + n);
        }
    }
    LuaDo.luaD_growstack = luaD_growstack;
    function growCI(L) {
        if (L.size_ci > LuaConf.LUAI_MAXCALLS) { // overflow while handling overflow?
            luaD_throw(L, Lua.LUA_ERRERR);
        }
        else {
            luaD_reallocCI(L, 2 * L.size_ci);
            if (L.size_ci > LuaConf.LUAI_MAXCALLS) {
                LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("stack overflow"));
            }
        }
        const ci_ref = Conv.newArray(1, null);
        ci_ref[0] = L.ci;
        LuaState.CallInfo.inc(ci_ref); //ref
        L.ci = ci_ref[0];
        return L.ci;
    }
    function luaD_callhook(L, event_, line) {
        const hook = L.hook;
        if ((hook !== null) && (L.allowhook !== 0)) {
            const top = savestack(L, L.top); //ptrdiff_t - Int32
            const ci_top = savestack(L, L.ci.top); //ptrdiff_t - Int32
            const ar = new Lua.lua_Debug();
            ar.event_ = event_;
            ar.currentline = line;
            if (event_ === Lua.LUA_HOOKTAILRET) {
                ar.i_ci = 0; // tail call; no debug information about it
            }
            else {
                ar.i_ci = LuaState.CallInfo.minus(L.ci, L.base_ci);
            }
            luaD_checkstack(L, Lua.LUA_MINSTACK); // ensure minimum stack size
            L.ci.top = LuaObject.TValue.plus(L.top, Lua.LUA_MINSTACK);
            LuaLimits.lua_assert(LuaObject.TValue.lessEqual(L.ci.top, L.stack_last));
            L.allowhook = 0; // cannot call hooks inside a hook
            LuaLimits.lua_unlock(L);
            hook.exec(L, ar);
            LuaLimits.lua_lock(L);
            LuaLimits.lua_assert(L.allowhook === 0);
            L.allowhook = 1;
            L.ci.top = restorestack(L, ci_top);
            L.top = restorestack(L, top);
        }
    }
    LuaDo.luaD_callhook = luaD_callhook;
    function adjust_varargs(L, p, actual) {
        let i;
        const nfixargs = p.numparams;
        let htab = null;
        let base_, fixed_; //StkId
        for (; actual < nfixargs; ++actual) {
            const top = Conv.newArray(1, null);
            top[0] = L.top;
            const ret = LuaObject.TValue.inc(top); //ref - StkId
            L.top = top[0];
            LuaObject.setnilvalue(ret);
        }
        ///#if LUA_COMPAT_VARARG
        if ((p.is_vararg & LuaObject.VARARG_NEEDSARG) !== 0) { // compat. with old-style vararg?
            const nvar = actual - nfixargs; // number of extra arguments
            LuaLimits.lua_assert(p.is_vararg & LuaObject.VARARG_HASARG);
            LuaGC.luaC_checkGC(L);
            htab = LuaTable.luaH_new(L, nvar, 1); // create `arg' table
            for (i = 0; i < nvar; i++) { // put extra arguments into `arg' table
                LuaObject.setobj2n(L, LuaTable.luaH_setnum(L, htab, i + 1), LuaObject.TValue.plus(LuaObject.TValue.minus(L.top, nvar), i)); //FIXME:
            }
            // store counter in field `n'
            LuaObject.setnvalue(LuaTable.luaH_setstr(L, htab, LuaString.luaS_newliteral(L, CLib.CharPtr.toCharPtr("n"))), LuaLimits.cast_num(nvar));
        }
        ///#endif
        // move fixed parameters to final position
        fixed_ = LuaObject.TValue.minus(L.top, actual); // first fixed argument
        base_ = L.top; // final position of first argument
        for (i = 0; i < nfixargs; i++) {
            const top = Conv.newArray(1, null);
            top[0] = L.top;
            const ret = LuaObject.TValue.inc(top); //ref - StkId
            L.top = top[0];
            LuaObject.setobjs2s(L, ret, LuaObject.TValue.plus(fixed_, i));
            LuaObject.setnilvalue(LuaObject.TValue.plus(fixed_, i));
        }
        // add `arg' parameter
        if (htab !== null) {
            const top = L.top; //StkId
            const top_ref = Conv.newArray(1, null);
            top_ref[0] = L.top;
            //StkId
            LuaObject.TValue.inc(top_ref); //ref
            L.top = top_ref[0];
            LuaObject.sethvalue(L, top, htab);
            LuaLimits.lua_assert(LuaGC.iswhite(LuaState.obj2gco(htab)));
        }
        return base_;
    }
    function tryfuncTM(L, func) {
        //const
        const tm = LuaTM.luaT_gettmbyobj(L, func, LuaTM.TMS.TM_CALL);
        const p = Conv.newArray(1, null); //StkId
        p[0] = new LuaObject.TValue();
        const funcr = savestack(L, func); //ptrdiff_t - Int32
        if (!LuaObject.ttisfunction(tm)) {
            LuaDebug.luaG_typeerror(L, func, CLib.CharPtr.toCharPtr("call"));
        }
        // Open a hole inside the stack at `func'
        for (p[0] = L.top; LuaObject.TValue.greaterThan(p[0], func); LuaObject.TValue.dec(p)) { //ref - StkId
            LuaObject.setobjs2s(L, p[0], LuaObject.TValue.minus(p[0], 1));
        }
        incr_top(L);
        func = restorestack(L, funcr); // previous call may change stack
        LuaObject.setobj2s(L, func, tm); // tag method is the new function to be called
        return func;
    }
    function inc_ci(L) {
        if (L.ci === L.end_ci) {
            return growCI(L);
        }
        //   (condhardstacktests(luaD_reallocCI(L, L.size_ci)), ++L.ci))
        const ci_ref = Conv.newArray(1, null);
        ci_ref[0] = L.ci;
        LuaState.CallInfo.inc(ci_ref); //ref
        L.ci = ci_ref[0];
        return L.ci;
    }
    LuaDo.inc_ci = inc_ci;
    function luaD_precall(L, func, nresults) {
        let cl;
        let funcr; //ptrdiff_t - Int32
        if (!LuaObject.ttisfunction(func)) { // `func' is not a function?
            func = tryfuncTM(L, func); // check the `function' tag method
        }
        funcr = savestack(L, func);
        cl = LuaObject.clvalue(func).l;
        L.ci.savedpc = LuaCode.InstructionPtr.Assign(L.savedpc);
        if (cl.getIsC() === 0) {
            // Lua function? prepare its call
            let ci;
            const st = Conv.newArray(1, null); //StkId
            st[0] = new LuaObject.TValue();
            let base_; //StkId
            const p = cl.p;
            luaD_checkstack(L, p.maxstacksize);
            func = restorestack(L, funcr);
            if (p.is_vararg === 0) {
                // no varargs?
                base_ = L.stack[LuaObject.TValue.toInt(LuaObject.TValue.plus(func, 1))];
                if (LuaObject.TValue.greaterThan(L.top, LuaObject.TValue.plus(base_, p.numparams))) {
                    L.top = LuaObject.TValue.plus(base_, p.numparams);
                }
            }
            else {
                // vararg function
                const nargs = LuaObject.TValue.minus(L.top, func) - 1;
                base_ = adjust_varargs(L, p, nargs);
                func = restorestack(L, funcr); // previous call may change the stack
            }
            ci = inc_ci(L); // now `enter' new function
            ci.func = func;
            L.base_ = ci.base_ = base_;
            ci.top = LuaObject.TValue.plus(L.base_, p.maxstacksize);
            LuaLimits.lua_assert(LuaObject.TValue.lessEqual(ci.top, L.stack_last));
            L.savedpc = new LuaCode.InstructionPtr(p.code, 0); // starting point
            ci.tailcalls = 0;
            ci.nresults = nresults;
            for (st[0] = L.top; LuaObject.TValue.lessThan(st[0], ci.top); LuaObject.TValue.inc(st)) { //ref - StkId
                LuaObject.setnilvalue(st[0]);
            }
            L.top = ci.top;
            if ((L.hookmask & Lua.LUA_MASKCALL) !== 0) {
                const savedpc_ref = Conv.newArray(1, null);
                savedpc_ref[0] = L.savedpc;
                LuaCode.InstructionPtr.inc(savedpc_ref); // hooks assume 'pc' is already incremented - ref
                L.savedpc = savedpc_ref[0];
                luaD_callhook(L, Lua.LUA_HOOKCALL, -1);
                savedpc_ref[0] = L.savedpc;
                LuaCode.InstructionPtr.dec(savedpc_ref); // correct 'pc' - ref
                L.savedpc = savedpc_ref[0];
            }
            return LuaDo.PCRLUA;
        }
        else { // if is a C function, call it
            let ci;
            let n;
            luaD_checkstack(L, Lua.LUA_MINSTACK); // ensure minimum stack size
            ci = inc_ci(L); // now `enter' new function
            ci.func = restorestack(L, funcr);
            L.base_ = ci.base_ = LuaObject.TValue.plus(ci.func, 1);
            ci.top = LuaObject.TValue.plus(L.top, Lua.LUA_MINSTACK);
            LuaLimits.lua_assert(LuaObject.TValue.lessEqual(ci.top, L.stack_last));
            ci.nresults = nresults;
            if ((L.hookmask & Lua.LUA_MASKCALL) !== 0) {
                luaD_callhook(L, Lua.LUA_HOOKCALL, -1);
            }
            LuaLimits.lua_unlock(L);
            n = LuaState.curr_func(L).c.f.exec(L); // do the actual call
            LuaLimits.lua_lock(L);
            if (n < 0) { // yielding?
                return LuaDo.PCRYIELD;
            }
            else {
                luaD_poscall(L, LuaObject.TValue.minus(L.top, n));
                return LuaDo.PCRC;
            }
        }
    }
    LuaDo.luaD_precall = luaD_precall;
    function callrethooks(L, firstResult) {
        const fr = savestack(L, firstResult); // next call may change stack - ptrdiff_t - Int32
        luaD_callhook(L, Lua.LUA_HOOKRET, -1);
        if (LuaState.f_isLua(L.ci)) { // Lua function?
            while (((L.hookmask & Lua.LUA_MASKRET) !== 0) && (L.ci.tailcalls-- !== 0)) { // tail calls
                luaD_callhook(L, Lua.LUA_HOOKTAILRET, -1);
            }
        }
        return restorestack(L, fr);
    }
    function luaD_poscall(L, firstResult) {
        let res; //StkId
        let wanted, i;
        let ci;
        if ((L.hookmask & Lua.LUA_MASKRET) !== 0) {
            firstResult = callrethooks(L, firstResult);
        }
        const ci_ref = Conv.newArray(1, null);
        ci_ref[0] = L.ci;
        ci = LuaState.CallInfo.dec(ci_ref); //ref
        L.ci = ci_ref[0];
        res = ci.func; // res == final position of 1st result
        wanted = ci.nresults;
        L.base_ = LuaState.CallInfo.minus(ci, 1).base_; // restore base
        L.savedpc = LuaCode.InstructionPtr.Assign(LuaState.CallInfo.minus(ci, 1).savedpc); // restore savedpc
        // move results to correct place
        for (i = wanted; i !== 0 && LuaObject.TValue.lessThan(firstResult, L.top); i--) {
            LuaObject.setobjs2s(L, res, firstResult);
            res = LuaObject.TValue.plus(res, 1);
            firstResult = LuaObject.TValue.plus(firstResult, 1);
        }
        while (i-- > 0) {
            const res_ref = Conv.newArray(1, null);
            res_ref[0] = res;
            const ret = LuaObject.TValue.inc(res_ref); //ref - StkId
            res = res_ref[0];
            LuaObject.setnilvalue(ret);
        }
        L.top = res;
        return (wanted - Lua.LUA_MULTRET); // 0 iff wanted == LUA_MULTRET
    }
    LuaDo.luaD_poscall = luaD_poscall;
    //
    //         ** Call a function (C or Lua). The function to be called is at *func.
    //         ** The arguments are on the stack, right after the function.
    //         ** When returns, all the results are on the stack, starting at the original
    //         ** function position.
    //
    //private
    function luaD_call(L, func, nResults) {
        if (++L.nCcalls >= LuaConf.LUAI_MAXCCALLS) {
            if (L.nCcalls === LuaConf.LUAI_MAXCCALLS) {
                LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("C stack overflow"));
            }
            else if (L.nCcalls >= (LuaConf.LUAI_MAXCCALLS + (LuaConf.LUAI_MAXCCALLS >> 3))) {
                luaD_throw(L, Lua.LUA_ERRERR); // error while handing stack error
            }
        }
        if (luaD_precall(L, func, nResults) === LuaDo.PCRLUA) { // is a Lua function?
            LuaVM.luaV_execute(L, 1); // call it
        }
        L.nCcalls--;
        LuaGC.luaC_checkGC(L);
    }
    LuaDo.luaD_call = luaD_call;
    function resume(L, ud) {
        const firstArg = ud; //StkId - StkId
        const ci = L.ci;
        if (L.status === 0) {
            // start coroutine?
            LuaLimits.lua_assert(ci === L.base_ci[0] && LuaObject.TValue.greaterThan(firstArg, L.base_));
            if (luaD_precall(L, LuaObject.TValue.minus(firstArg, 1), Lua.LUA_MULTRET) !== LuaDo.PCRLUA) {
                return;
            }
        }
        else {
            // resuming from previous yield
            LuaLimits.lua_assert(L.status === Lua.LUA_YIELD);
            L.status = 0;
            if (!LuaState.f_isLua(ci)) {
                // `common' yield?
                // finish interrupted execution of `OP_CALL'
                LuaLimits.lua_assert(LuaOpCodes.GET_OPCODE(LuaState.CallInfo.minus(ci, 1).savedpc.get(-1)) === LuaOpCodes.OpCode.OP_CALL || LuaOpCodes.GET_OPCODE(LuaState.CallInfo.minus(ci, 1).savedpc.get(-1)) === LuaOpCodes.OpCode.OP_TAILCALL);
                if (luaD_poscall(L, firstArg) !== 0) {
                    // complete it...
                    L.top = L.ci.top; // and correct top if not multiple results
                }
            }
            else {
                // yielded inside a hook: just continue its execution
                L.base_ = L.ci.base_;
            }
        }
        LuaVM.luaV_execute(L, LuaState.CallInfo.minus(L.ci, L.base_ci));
    }
    LuaDo.resume = resume;
    function resume_error(L, msg) {
        L.top = L.ci.base_;
        LuaObject.setsvalue2s(L, L.top, LuaString.luaS_new(L, msg));
        incr_top(L);
        LuaLimits.lua_unlock(L);
        return Lua.LUA_ERRRUN;
    }
    function lua_resume(L, nargs) {
        let status;
        LuaLimits.lua_lock(L);
        if (L.status !== Lua.LUA_YIELD && (L.status !== 0 || (L.ci !== L.base_ci[0]))) {
            return resume_error(L, CLib.CharPtr.toCharPtr("cannot resume non-suspended coroutine"));
        }
        if (L.nCcalls >= LuaConf.LUAI_MAXCCALLS) {
            return resume_error(L, CLib.CharPtr.toCharPtr("C stack overflow"));
        }
        LuaConf.luai_userstateresume(L, nargs);
        LuaLimits.lua_assert(L.errfunc === 0);
        L.baseCcalls = ++L.nCcalls;
        status = luaD_rawrunprotected(L, new resume_delegate(), LuaObject.TValue.minus(L.top, nargs));
        if (status !== 0) {
            // error?
            L.status = LuaLimits.cast_byte(status); // mark thread as `dead'
            luaD_seterrorobj(L, status, L.top);
            L.ci.top = L.top;
        }
        else {
            LuaLimits.lua_assert(L.nCcalls === L.baseCcalls);
            status = L.status;
        }
        --L.nCcalls;
        LuaLimits.lua_unlock(L);
        return status;
    }
    LuaDo.lua_resume = lua_resume;
    class resume_delegate {
        exec(L, ud) {
            LuaDo.resume(L, ud);
        }
    }
    LuaDo.resume_delegate = resume_delegate;
    function lua_yield(L, nresults) {
        LuaConf.luai_userstateyield(L, nresults);
        LuaLimits.lua_lock(L);
        if (L.nCcalls > L.baseCcalls) {
            LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("attempt to yield across metamethod/C-call boundary"));
        }
        L.base_ = LuaObject.TValue.minus(L.top, nresults); // protect stack slots below
        L.status = Lua.LUA_YIELD;
        LuaLimits.lua_unlock(L);
        return -1;
    }
    LuaDo.lua_yield = lua_yield;
    function luaD_pcall(L, func, u, old_top, ef) {
        let status;
        const oldnCcalls = L.nCcalls; //ushort
        const old_ci = saveci(L, L.ci); //ptrdiff_t - Int32
        const old_allowhooks = L.allowhook; //lu_byte - Byte
        const old_errfunc = L.errfunc; //ptrdiff_t - Int32
        L.errfunc = ef;
        status = luaD_rawrunprotected(L, func, u);
        if (status !== 0) {
            // an error occurred?
            const oldtop = restorestack(L, old_top); //StkId
            LuaFunc.luaF_close(L, oldtop); // close eventual pending closures
            luaD_seterrorobj(L, status, oldtop);
            L.nCcalls = oldnCcalls;
            L.ci = restoreci(L, old_ci);
            L.base_ = L.ci.base_;
            L.savedpc = LuaCode.InstructionPtr.Assign(L.ci.savedpc);
            L.allowhook = old_allowhooks;
            restore_stack_limit(L);
        }
        L.errfunc = old_errfunc;
        return status;
    }
    LuaDo.luaD_pcall = luaD_pcall;
    /*
     ** Execute a protected parser.
     */
    class SParser {
        constructor() {
            this.buff = new LuaZIO.Mbuffer(); /* buffer to be used by the scanner */
        }
    }
    LuaDo.SParser = SParser;
    function f_parser(L, ud) {
        let i;
        let tf;
        let cl;
        const p = ud;
        const c = LuaZIO.luaZ_lookahead(p.z);
        LuaGC.luaC_checkGC(L);
        tf = (c === Lua.LUA_SIGNATURE.charCodeAt(0)) ? LuaUndump.luaU_undump(L, p.z, p.buff, p.name) : LuaParser.luaY_parser(L, p.z, p.buff, p.name);
        cl = LuaFunc.luaF_newLclosure(L, tf.nups, LuaObject.hvalue(LuaState.gt(L)));
        cl.l.p = tf;
        for (i = 0; i < tf.nups; i++) { // initialize eventual upvalues
            cl.l.upvals[i] = LuaFunc.luaF_newupval(L);
        }
        LuaObject.setclvalue(L, L.top, cl);
        incr_top(L);
    }
    LuaDo.f_parser = f_parser;
    function luaD_protectedparser(L, z, name) {
        const p = new SParser();
        let status;
        p.z = z;
        p.name = new CLib.CharPtr(name);
        LuaZIO.luaZ_initbuffer(L, p.buff);
        status = luaD_pcall(L, new f_parser_delegate(), p, savestack(L, L.top), L.errfunc);
        LuaZIO.luaZ_freebuffer(L, p.buff);
        return status;
    }
    LuaDo.luaD_protectedparser = luaD_protectedparser;
    class f_parser_delegate {
        constructor() {
        }
        exec(L, ud) {
            LuaDo.f_parser(L, ud);
        }
    }
    LuaDo.f_parser_delegate = f_parser_delegate;
})(LuaDo || (LuaDo = {}));
// Java LuaDebug.java
//
// ** $Id: ldebug.c,v 2.29.1.6 2008/05/08 16:56:26 roberto Exp $
// ** Debug Interface
// ** See Copyright Notice in lua.h
var LuaDebug;
(function (LuaDebug) {
    function pcRel(pc, p) {
        ClassType.Assert(pc.codes === p.code);
        return pc.pc - 1;
    }
    LuaDebug.pcRel = pcRel;
    function getline(f, pc) {
        return (f.lineinfo !== null) ? f.lineinfo[pc] : 0;
    }
    LuaDebug.getline = getline;
    function resethookcount(L) {
        L.hookcount = L.basehookcount;
    }
    LuaDebug.resethookcount = resethookcount;
    function currentpc(L, ci) {
        if (!LuaState.isLua(ci)) {
            return -1; // function is not a Lua function?
        }
        if (ci === L.ci) {
            ci.savedpc = LuaCode.InstructionPtr.Assign(L.savedpc);
        }
        return pcRel(ci.savedpc, LuaState.ci_func(ci).l.p);
    }
    function currentline(L, ci) {
        const pc = currentpc(L, ci);
        if (pc < 0) {
            return -1; // only active lua functions have current-line information
        }
        else {
            return getline(LuaState.ci_func(ci).l.p, pc);
        }
    }
    //
    //		 ** this function can be called asynchronous (e.g. during a signal)
    //
    function lua_sethook(L, func, mask, count) {
        if (func === null || mask === 0) {
            // turn off hooks?
            mask = 0;
            func = null;
        }
        L.hook = func;
        L.basehookcount = count;
        resethookcount(L);
        L.hookmask = LuaLimits.cast_byte(mask);
        return 1;
    }
    LuaDebug.lua_sethook = lua_sethook;
    function lua_gethook(L) {
        return L.hook;
    }
    LuaDebug.lua_gethook = lua_gethook;
    function lua_gethookmask(L) {
        return L.hookmask;
    }
    LuaDebug.lua_gethookmask = lua_gethookmask;
    function lua_gethookcount(L) {
        return L.basehookcount;
    }
    LuaDebug.lua_gethookcount = lua_gethookcount;
    function lua_getstack(L, level, ar) {
        let status;
        const ci = [null];
        ci[0] = new LuaState.CallInfo();
        LuaLimits.lua_lock(L);
        for (ci[0] = L.ci; level > 0 && LuaState.CallInfo.greaterThan(ci[0], L.base_ci[0]); LuaState.CallInfo.dec(ci)) { //ref
            level--;
            if (LuaState.f_isLua(ci[0])) { // Lua function?
                level -= ci[0].tailcalls; // skip lost tail calls
            }
        }
        if (level === 0 && LuaState.CallInfo.greaterThan(ci[0], L.base_ci[0])) {
            // level found?
            status = 1;
            ar.i_ci = LuaState.CallInfo.minus(ci[0], L.base_ci[0]);
        }
        else if (level < 0) {
            // level is of a lost tail call?
            status = 1;
            ar.i_ci = 0;
        }
        else {
            status = 0; // no such level
        }
        LuaLimits.lua_unlock(L);
        return status;
    }
    LuaDebug.lua_getstack = lua_getstack;
    function getluaproto(ci) {
        return (LuaState.isLua(ci) ? LuaState.ci_func(ci).l.p : null);
    }
    function findlocal(L, ci, n) {
        let name = null;
        const fp = getluaproto(ci);
        if ((fp !== null) && CLib.CharPtr.isNotEqual((name = LuaFunc.luaF_getlocalname(fp, n, currentpc(L, ci))), null)) {
            return name; // is a local variable in a Lua function
        }
        else {
            const limit = (ci === L.ci) ? L.top : (LuaState.CallInfo.plus(ci, 1)).func; //StkId
            if (LuaObject.TValue.minus(limit, ci.base_) >= n && n > 0) { // is 'n' inside 'ci' stack?
                return CLib.CharPtr.toCharPtr("(*temporary)");
            }
            else {
                return null;
            }
        }
    }
    function lua_getlocal(L, ar, n) {
        const ci = L.base_ci[ar.i_ci];
        const name = findlocal(L, ci, n);
        LuaLimits.lua_lock(L);
        if (CLib.CharPtr.isNotEqual(name, null)) {
            LuaAPI.luaA_pushobject(L, ci.base_.get(n - 1));
        }
        LuaLimits.lua_unlock(L);
        return name;
    }
    LuaDebug.lua_getlocal = lua_getlocal;
    function lua_setlocal(L, ar, n) {
        const ci = L.base_ci[ar.i_ci];
        const name = findlocal(L, ci, n);
        LuaLimits.lua_lock(L);
        if (CLib.CharPtr.isNotEqual(name, null)) {
            LuaObject.setobjs2s(L, ci.base_.get(n - 1), LuaObject.TValue.minus(L.top, 1));
        }
        const top = [null];
        top[0] = L.top;
        //StkId
        LuaObject.TValue.dec(top); // pop value  - ref
        L.top = top[0];
        LuaLimits.lua_unlock(L);
        return name;
    }
    LuaDebug.lua_setlocal = lua_setlocal;
    function funcinfo(ar, cl) {
        if (cl.c.getIsC() !== 0) {
            ar.source = CLib.CharPtr.toCharPtr("=[C]");
            ar.linedefined = -1;
            ar.lastlinedefined = -1;
            ar.what = CLib.CharPtr.toCharPtr("C");
        }
        else {
            ar.source = LuaObject.getstr(cl.l.p.source);
            ar.linedefined = cl.l.p.linedefined;
            ar.lastlinedefined = cl.l.p.lastlinedefined;
            ar.what = (ar.linedefined === 0) ? CLib.CharPtr.toCharPtr("main") : CLib.CharPtr.toCharPtr("Lua");
        }
        LuaObject.luaO_chunkid(ar.short_src, ar.source, LuaConf.LUA_IDSIZE);
    }
    function info_tailcall(ar) {
        ar.name = ar.namewhat = CLib.CharPtr.toCharPtr("");
        ar.what = CLib.CharPtr.toCharPtr("tail");
        ar.lastlinedefined = ar.linedefined = ar.currentline = -1;
        ar.source = CLib.CharPtr.toCharPtr("=(tail call)");
        LuaObject.luaO_chunkid(ar.short_src, ar.source, LuaConf.LUA_IDSIZE);
        ar.nups = 0;
    }
    function collectvalidlines(L, f) {
        if (f === null || (f.c.getIsC() !== 0)) {
            LuaObject.setnilvalue(L.top);
        }
        else {
            const t = LuaTable.luaH_new(L, 0, 0);
            const lineinfo = f.l.p.lineinfo;
            let i;
            for (i = 0; i < f.l.p.sizelineinfo; i++) {
                LuaObject.setbvalue(LuaTable.luaH_setnum(L, t, lineinfo[i]), 1);
            }
            LuaObject.sethvalue(L, L.top, t);
        }
        LuaDo.incr_top(L);
    }
    function auxgetinfo(L, what, ar, f, ci) {
        let status = 1;
        if (f === null) {
            info_tailcall(ar);
            return status;
        }
        for (; what.get(0) !== 0; what = what.next()) {
            switch (what.get(0)) {
                case 83: { // 'S'
                    funcinfo(ar, f);
                    break;
                }
                case 108: { // 'l'
                    ar.currentline = (ci !== null) ? currentline(L, ci) : -1;
                    break;
                }
                case 117: { // 'u'
                    ar.nups = f.c.getNupvalues();
                    break;
                }
                case 110: { // 'n'
                    const name_ref = [null];
                    name_ref[0] = ar.name;
                    ar.namewhat = (ci !== null) ? getfuncname(L, ci, name_ref) : null; //ref
                    ar.name = name_ref[0];
                    if (CLib.CharPtr.isEqual(ar.namewhat, null)) {
                        ar.namewhat = CLib.CharPtr.toCharPtr(""); // not found
                        ar.name = null;
                    }
                    break;
                }
                case 76: // 'L'
                case 102: { // 'f'
                    // handled by lua_getinfo
                    break;
                }
                default: {
                    status = 0;
                    break; // invalid option
                }
            }
        }
        return status;
    }
    function lua_getinfo(L, what, ar) {
        let status;
        let f = null;
        let ci = null;
        LuaLimits.lua_lock(L);
        if (CLib.CharPtr.isEqualChar(what, 62)) { // '>'
            const func = LuaObject.TValue.minus(L.top, 1); //StkId
            LuaConf.luai_apicheck(L, LuaObject.ttisfunction(func));
            what = what.next(); // skip the '>'
            f = LuaObject.clvalue(func);
            const top = [null];
            top[0] = L.top;
            //StkId
            LuaObject.TValue.dec(top); // pop function  - ref
            L.top = top[0];
        }
        else if (ar.i_ci !== 0) {
            // no tail call?
            ci = L.base_ci[ar.i_ci];
            LuaLimits.lua_assert(LuaObject.ttisfunction(ci.func));
            f = LuaObject.clvalue(ci.func);
        }
        status = auxgetinfo(L, what, ar, f, ci);
        if (CLib.CharPtr.isNotEqual(CLib.strchr(what, 102), null)) { // 'f'
            if (f === null) {
                LuaObject.setnilvalue(L.top);
            }
            else {
                LuaObject.setclvalue(L, L.top, f);
            }
            LuaDo.incr_top(L);
        }
        if (CLib.CharPtr.isNotEqual(CLib.strchr(what, 76), null)) { // 'L'
            collectvalidlines(L, f);
        }
        LuaLimits.lua_unlock(L);
        return status;
    }
    LuaDebug.lua_getinfo = lua_getinfo;
    //
    //		 ** {======================================================
    //		 ** Symbolic Execution and code checker
    //		 ** =======================================================
    //
    function checkjump(pt, pc) {
        if (!(0 <= pc && pc < pt.sizecode)) {
            return 0;
        }
        return 1;
    }
    function checkreg(pt, reg) {
        if (!((reg) < (pt).maxstacksize)) {
            return 0;
        }
        return 1;
    }
    function precheck(pt) {
        if (!(pt.maxstacksize <= LuaLimits.MAXSTACK)) {
            return 0;
        }
        if (!(pt.numparams + (pt.is_vararg & LuaObject.VARARG_HASARG) <= pt.maxstacksize)) {
            return 0;
        }
        if (!(((pt.is_vararg & LuaObject.VARARG_NEEDSARG) === 0) || ((pt.is_vararg & LuaObject.VARARG_HASARG) !== 0))) {
            return 0;
        }
        if (!(pt.sizeupvalues <= pt.nups)) {
            return 0;
        }
        if (!(pt.sizelineinfo === pt.sizecode || pt.sizelineinfo === 0)) {
            return 0;
        }
        if (!(pt.sizecode > 0 && LuaOpCodes.GET_OPCODE(pt.code[pt.sizecode - 1]) === LuaOpCodes.OpCode.OP_RETURN)) {
            return 0;
        }
        return 1;
    }
    function checkopenop(pt, pc) {
        return luaG_checkopenop(pt.code[pc + 1]);
    }
    LuaDebug.checkopenop = checkopenop;
    function luaG_checkopenop(i) {
        switch (LuaOpCodes.GET_OPCODE(i)) {
            case LuaOpCodes.OpCode.OP_CALL:
            case LuaOpCodes.OpCode.OP_TAILCALL:
            case LuaOpCodes.OpCode.OP_RETURN:
            case LuaOpCodes.OpCode.OP_SETLIST: {
                if (!(LuaOpCodes.GETARG_B(i) === 0)) {
                    return 0;
                }
                return 1;
            }
            default: {
                return 0; // invalid instruction after an open call
            }
        }
    }
    LuaDebug.luaG_checkopenop = luaG_checkopenop;
    function checkArgMode(pt, r, mode) {
        switch (mode) {
            case LuaOpCodes.OpArgMask.OpArgN: {
                if (r !== 0) {
                    return 0;
                }
                break;
            }
            case LuaOpCodes.OpArgMask.OpArgU: {
                break;
            }
            case LuaOpCodes.OpArgMask.OpArgR: {
                checkreg(pt, r);
                break;
            }
            case LuaOpCodes.OpArgMask.OpArgK: {
                if (!((LuaOpCodes.ISK(r) !== 0) ? LuaOpCodes.INDEXK(r) < pt.sizek : r < pt.maxstacksize)) {
                    return 0;
                }
                break;
            }
        }
        return 1;
    }
    function symbexec(pt, lastpc, reg) {
        let pc;
        let last; // stores position of last instruction that changed `reg'
        let dest;
        last = pt.sizecode - 1; // points to final return (a `neutral' instruction)
        if (precheck(pt) === 0) {
            return 0;
        }
        for (pc = 0; pc < lastpc; pc++) {
            const i = pt.code[pc]; //Instruction - UInt32
            const op = LuaOpCodes.GET_OPCODE(i);
            const a = LuaOpCodes.GETARG_A(i);
            let b = 0;
            let c = 0;
            if (!(op < LuaOpCodes.NUM_OPCODES)) {
                return 0;
            }
            checkreg(pt, a);
            switch (LuaOpCodes.getOpMode(op)) {
                case LuaOpCodes.OpMode.iABC: {
                    b = LuaOpCodes.GETARG_B(i);
                    c = LuaOpCodes.GETARG_C(i);
                    if (checkArgMode(pt, b, LuaOpCodes.getBMode(op)) === 0) {
                        return 0;
                    }
                    if (checkArgMode(pt, c, LuaOpCodes.getCMode(op)) === 0) {
                        return 0;
                    }
                    break;
                }
                case LuaOpCodes.OpMode.iABx: {
                    b = LuaOpCodes.GETARG_Bx(i);
                    if (LuaOpCodes.getBMode(op) === LuaOpCodes.OpArgMask.OpArgK) {
                        if (!(b < pt.sizek)) {
                            return 0;
                        }
                    }
                    break;
                }
                case LuaOpCodes.OpMode.iAsBx: {
                    b = LuaOpCodes.GETARG_sBx(i);
                    if (LuaOpCodes.getBMode(op) === LuaOpCodes.OpArgMask.OpArgR) {
                        dest = pc + 1 + b;
                        if (!((0 <= dest && dest < pt.sizecode))) {
                            return 0;
                        }
                        if (dest > 0) {
                            let j;
                            //                                     check that it does not jump to a setlist count; this
                            //					   is tricky, because the count from a previous setlist may
                            //					   have the same value of an invalid setlist; so, we must
                            //					   go all the way back to the first of them (if any)
                            for (j = 0; j < dest; j++) {
                                const d = pt.code[dest - 1 - j]; //Instruction - UInt32
                                if (!(LuaOpCodes.GET_OPCODE(d) === LuaOpCodes.OpCode.OP_SETLIST && LuaOpCodes.GETARG_C(d) === 0)) {
                                    break;
                                }
                            }
                            //                                     if 'j' is even, previous value is not a setlist (even if
                            //					   it looks like one)
                            if ((j & 1) !== 0) {
                                return 0;
                            }
                        }
                    }
                    break;
                }
            }
            if (LuaOpCodes.testAMode(op) !== 0) {
                if (a === reg) {
                    last = pc; // change register `a'
                }
            }
            if (LuaOpCodes.testTMode(op) !== 0) {
                if (!(pc + 2 < pt.sizecode)) {
                    return 0; // check skip
                }
                if (!(LuaOpCodes.GET_OPCODE(pt.code[pc + 1]) === LuaOpCodes.OpCode.OP_JMP)) {
                    return 0;
                }
            }
            switch (op) {
                case LuaOpCodes.OpCode.OP_LOADBOOL: {
                    if (c === 1) {
                        // does it jump?
                        if (!(pc + 2 < pt.sizecode)) {
                            return 0; // check its jump
                        }
                        if (!(LuaOpCodes.GET_OPCODE(pt.code[pc + 1]) !== LuaOpCodes.OpCode.OP_SETLIST || LuaOpCodes.GETARG_C(pt.code[pc + 1]) !== 0)) {
                            return 0;
                        }
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_LOADNIL: {
                    if (a <= reg && reg <= b) {
                        last = pc; // set registers from `a' to `b'
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_GETUPVAL:
                case LuaOpCodes.OpCode.OP_SETUPVAL: {
                    if (!(b < pt.nups)) {
                        return 0;
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_GETGLOBAL:
                case LuaOpCodes.OpCode.OP_SETGLOBAL: {
                    if (!(LuaObject.ttisstring(pt.k[b]))) {
                        return 0;
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_SELF: {
                    checkreg(pt, a + 1);
                    if (reg === a + 1) {
                        last = pc;
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_CONCAT: {
                    if (!(b < c)) {
                        return 0; // at least two operands
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_TFORLOOP: {
                    if (!(c >= 1)) {
                        return 0; // at least one result (control variable)
                    }
                    checkreg(pt, a + 2 + c); // space for results
                    if (reg >= a + 2) {
                        last = pc; // affect all regs above its base
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_FORLOOP:
                case LuaOpCodes.OpCode.OP_FORPREP: {
                    checkreg(pt, a + 3);
                    // go through ...no, on second thoughts don't, because this is C#
                    dest = pc + 1 + b;
                    // not full check and jump is forward and do not skip `lastpc'?
                    if (reg !== LuaOpCodes.NO_REG && pc < dest && dest <= lastpc) {
                        pc += b; // do the jump
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_JMP: {
                    dest = pc + 1 + b;
                    // not full check and jump is forward and do not skip `lastpc'?
                    if (reg !== LuaOpCodes.NO_REG && pc < dest && dest <= lastpc) {
                        pc += b; // do the jump
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_CALL:
                case LuaOpCodes.OpCode.OP_TAILCALL: {
                    if (b !== 0) {
                        checkreg(pt, a + b - 1);
                    }
                    c--; // c = num. returns
                    if (c === Lua.LUA_MULTRET) {
                        if (checkopenop(pt, pc) === 0) {
                            return 0;
                        }
                    }
                    else if (c !== 0) {
                        checkreg(pt, a + c - 1);
                    }
                    if (reg >= a) {
                        last = pc; // affect all registers above base
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_RETURN: {
                    b--; // b = num. returns
                    if (b > 0) {
                        checkreg(pt, a + b - 1);
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_SETLIST: {
                    if (b > 0) {
                        checkreg(pt, a + b);
                    }
                    if (c === 0) {
                        pc++;
                        if (!(pc < pt.sizecode - 1)) {
                            return 0;
                        }
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_CLOSURE: {
                    let nup, j;
                    if (!(b < pt.sizep)) {
                        return 0;
                    }
                    nup = pt.p[b].nups;
                    if (!(pc + nup < pt.sizecode)) {
                        return 0;
                    }
                    for (j = 1; j <= nup; j++) {
                        const op1 = LuaOpCodes.GET_OPCODE(pt.code[pc + j]);
                        if (!(op1 === LuaOpCodes.OpCode.OP_GETUPVAL || op1 === LuaOpCodes.OpCode.OP_MOVE)) {
                            return 0;
                        }
                    }
                    if (reg !== LuaOpCodes.NO_REG) { // tracing?
                        pc += nup; // do not 'execute' these pseudo-instructions
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_VARARG: {
                    if (!((pt.is_vararg & LuaObject.VARARG_ISVARARG) !== 0 && (pt.is_vararg & LuaObject.VARARG_NEEDSARG) === 0)) {
                        return 0;
                    }
                    b--;
                    if (b === Lua.LUA_MULTRET) {
                        if (checkopenop(pt, pc) === 0) {
                            return 0;
                        }
                    }
                    checkreg(pt, a + b - 1);
                    break;
                }
                default: {
                    break;
                }
            }
        }
        return pt.code[last];
    }
    ///#undef check
    ///#undef checkjump
    ///#undef checkreg
    // }======================================================
    function luaG_checkcode(pt) {
        return (symbexec(pt, pt.sizecode, LuaOpCodes.NO_REG) !== 0) ? 1 : 0;
    }
    LuaDebug.luaG_checkcode = luaG_checkcode;
    function kname(p, c) {
        if (LuaOpCodes.ISK(c) !== 0 && LuaObject.ttisstring(p.k[LuaOpCodes.INDEXK(c)])) {
            return LuaObject.svalue(p.k[LuaOpCodes.INDEXK(c)]);
        }
        else {
            return CLib.CharPtr.toCharPtr("?");
        }
    }
    function getobjname(L, ci, stackpos, name) {
        if (LuaState.isLua(ci)) {
            // a Lua function?
            const p = LuaState.ci_func(ci).l.p;
            const pc = currentpc(L, ci);
            let i; //Instruction - UInt32
            name[0] = LuaFunc.luaF_getlocalname(p, stackpos + 1, pc);
            if (CLib.CharPtr.isNotEqual(name[0], null)) { // is a local?
                return CLib.CharPtr.toCharPtr("local");
            }
            i = symbexec(p, pc, stackpos); // try symbolic execution
            LuaLimits.lua_assert(pc !== -1);
            switch (LuaOpCodes.GET_OPCODE(i)) {
                case LuaOpCodes.OpCode.OP_GETGLOBAL: {
                    const g = LuaOpCodes.GETARG_Bx(i); // global index
                    LuaLimits.lua_assert(LuaObject.ttisstring(p.k[g]));
                    name[0] = LuaObject.svalue(p.k[g]);
                    return CLib.CharPtr.toCharPtr("global");
                }
                case LuaOpCodes.OpCode.OP_MOVE: {
                    const a = LuaOpCodes.GETARG_A(i);
                    const b = LuaOpCodes.GETARG_B(i); // move from `b' to `a'
                    if (b < a) {
                        return getobjname(L, ci, b, name); // get name for `b'  - ref
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_GETTABLE: {
                    const k = LuaOpCodes.GETARG_C(i); // key index
                    name[0] = kname(p, k);
                    return CLib.CharPtr.toCharPtr("field");
                }
                case LuaOpCodes.OpCode.OP_GETUPVAL: {
                    const u = LuaOpCodes.GETARG_B(i); // upvalue index
                    name[0] = (p.upvalues !== null) ? LuaObject.getstr(p.upvalues[u]) : CLib.CharPtr.toCharPtr("?");
                    return CLib.CharPtr.toCharPtr("upvalue");
                }
                case LuaOpCodes.OpCode.OP_SELF: {
                    const k = LuaOpCodes.GETARG_C(i); // key index
                    name[0] = kname(p, k);
                    return CLib.CharPtr.toCharPtr("method");
                }
                default: {
                    break;
                }
            }
        }
        return null; // no useful name found
    }
    function getfuncname(L, ci, name) {
        let i; //Instruction - UInt32
        if ((LuaState.isLua(ci) && ci.tailcalls > 0) || !LuaState.isLua(LuaState.CallInfo.minus(ci, 1))) {
            return null; // calling function is not Lua (or is unknown)
        }
        const ci_ref = [null];
        ci_ref[0] = ci;
        LuaState.CallInfo.dec(ci_ref); // calling function  - ref
        ci = ci_ref[0];
        i = LuaState.ci_func(ci).l.p.code[currentpc(L, ci)];
        if (LuaOpCodes.GET_OPCODE(i) === LuaOpCodes.OpCode.OP_CALL || LuaOpCodes.GET_OPCODE(i) === LuaOpCodes.OpCode.OP_TAILCALL || LuaOpCodes.GET_OPCODE(i) === LuaOpCodes.OpCode.OP_TFORLOOP) {
            return getobjname(L, ci, LuaOpCodes.GETARG_A(i), name); //ref
        }
        else {
            return null; // no useful name can be found
        }
    }
    // only ANSI way to check whether a pointer points to an array
    function isinstack(ci, o) {
        const p = [null]; //StkId
        p[0] = new LuaObject.TValue();
        for (p[0] = ci.base_; LuaObject.TValue.lessThan(p[0], ci.top); LuaObject.TValue.inc(p)) { //ref - StkId
            if (o === p[0]) {
                return 1;
            }
        }
        return 0;
    }
    function luaG_typeerror(L, o, op) {
        let name = null;
        const t = LuaTM.luaT_typenames[LuaObject.ttype(o)];
        const name_ref = [null];
        name_ref[0] = name;
        const kind = (isinstack(L.ci, o)) !== 0 ? getobjname(L, L.ci, LuaLimits.cast_int(LuaObject.TValue.minus(o, L.base_)), name_ref) : null; //ref
        name = name_ref[0];
        if (CLib.CharPtr.isNotEqual(kind, null)) {
            luaG_runerror(L, CLib.CharPtr.toCharPtr("attempt to %s %s " + LuaConf.getLUA_QS() + " (a %s value)"), op, kind, name, t);
        }
        else {
            luaG_runerror(L, CLib.CharPtr.toCharPtr("attempt to %s a %s value"), op, t);
        }
    }
    LuaDebug.luaG_typeerror = luaG_typeerror;
    function luaG_concaterror(L, p1, p2) {
        if (LuaObject.ttisstring(p1) || LuaObject.ttisnumber(p1)) {
            p1 = p2;
        }
        LuaLimits.lua_assert(!LuaObject.ttisstring(p1) && !LuaObject.ttisnumber(p1));
        luaG_typeerror(L, p1, CLib.CharPtr.toCharPtr("concatenate"));
    }
    LuaDebug.luaG_concaterror = luaG_concaterror;
    function luaG_aritherror(L, p1, p2) {
        const temp = new LuaObject.TValue();
        if (LuaVM.luaV_tonumber(p1, temp) === null) {
            p2 = p1; // first operand is wrong
        }
        luaG_typeerror(L, p2, CLib.CharPtr.toCharPtr("perform arithmetic on"));
    }
    LuaDebug.luaG_aritherror = luaG_aritherror;
    function luaG_ordererror(L, p1, p2) {
        const t1 = LuaTM.luaT_typenames[LuaObject.ttype(p1)];
        const t2 = LuaTM.luaT_typenames[LuaObject.ttype(p2)];
        if (t1.get(2) === t2.get(2)) {
            luaG_runerror(L, CLib.CharPtr.toCharPtr("attempt to compare two %s values"), t1);
        }
        else {
            luaG_runerror(L, CLib.CharPtr.toCharPtr("attempt to compare %s with %s"), t1, t2);
        }
        return 0;
    }
    LuaDebug.luaG_ordererror = luaG_ordererror;
    function addinfo(L, msg) {
        const ci = L.ci;
        if (LuaState.isLua(ci)) {
            // is Lua code?
            const buff = new CLib.CharPtr(Conv.newChars(LuaConf.LUA_IDSIZE)); // add file:line information
            const line = currentline(L, ci);
            LuaObject.luaO_chunkid(buff, LuaObject.getstr(getluaproto(ci).source), LuaConf.LUA_IDSIZE);
            LuaObject.luaO_pushfstring(L, CLib.CharPtr.toCharPtr("%s:%d: %s"), buff, line, msg);
        }
    }
    function luaG_errormsg(L) {
        if (L.errfunc !== 0) {
            // is there an error handling function?
            const errfunc = LuaDo.restorestack(L, L.errfunc); //StkId
            if (!LuaObject.ttisfunction(errfunc)) {
                LuaDo.luaD_throw(L, Lua.LUA_ERRERR);
            }
            LuaObject.setobjs2s(L, L.top, LuaObject.TValue.minus(L.top, 1)); // move argument
            LuaObject.setobjs2s(L, LuaObject.TValue.minus(L.top, 1), errfunc); // push function
            LuaDo.incr_top(L);
            LuaDo.luaD_call(L, LuaObject.TValue.minus(L.top, 2), 1); // call it
        }
        LuaDo.luaD_throw(L, Lua.LUA_ERRRUN);
    }
    LuaDebug.luaG_errormsg = luaG_errormsg;
    function luaG_runerror(L, fmt, ...argp) {
        addinfo(L, LuaObject.luaO_pushvfstring(L, fmt, ...argp));
        luaG_errormsg(L);
    }
    LuaDebug.luaG_runerror = luaG_runerror;
})(LuaDebug || (LuaDebug = {}));
// Java LuaAPI.java
//
// ** $Id: lapi.c,v 2.55.1.5 2008/07/04 18:41:18 roberto Exp $
// ** Lua API
// ** See Copyright Notice in lua.h
//
var LuaAPI;
(function (LuaAPI) {
    LuaAPI.lua_ident = "$Lua: " + Lua.LUA_RELEASE + " " + Lua.LUA_COPYRIGHT + " $\n" + "$Authors: " + Lua.LUA_AUTHORS + " $\n" + "$URL: www.lua.org $\n";
    function api_checknelems(L, n) {
        LuaLimits.api_check(L, n <= LuaObject.TValue.minus(L.top, L.base_));
    }
    LuaAPI.api_checknelems = api_checknelems;
    function api_checkvalidindex(L, i) {
        LuaLimits.api_check(L, i !== LuaObject.luaO_nilobject);
    }
    LuaAPI.api_checkvalidindex = api_checkvalidindex;
    function api_incr_top(L) {
        LuaLimits.api_check(L, LuaObject.TValue.lessThan(L.top, L.ci.top));
        const top = Conv.newArray(1, null);
        top[0] = L.top;
        //StkId
        LuaObject.TValue.inc(top); //ref
        L.top = top[0];
    }
    LuaAPI.api_incr_top = api_incr_top;
    function index2adr(L, idx) {
        if (idx > 0) {
            const o = LuaObject.TValue.plus(L.base_, (idx - 1));
            LuaLimits.api_check(L, idx <= LuaObject.TValue.minus(L.ci.top, L.base_));
            if (LuaObject.TValue.greaterEqual(o, L.top)) {
                return LuaObject.luaO_nilobject;
            }
            else {
                return o;
            }
        }
        else if (idx > Lua.LUA_REGISTRYINDEX) {
            LuaLimits.api_check(L, idx !== 0 && -idx <= LuaObject.TValue.minus(L.top, L.base_));
            return LuaObject.TValue.plus(L.top, idx);
        }
        else {
            switch (idx) {
                // pseudo-indices
                case Lua.LUA_REGISTRYINDEX: {
                    return LuaState.registry(L);
                }
                case Lua.LUA_ENVIRONINDEX: {
                    const func = LuaState.curr_func(L);
                    LuaObject.sethvalue(L, L.env, func.c.getEnv());
                    return L.env;
                }
                case Lua.LUA_GLOBALSINDEX: {
                    return LuaState.gt(L);
                }
                default: {
                    const func = LuaState.curr_func(L);
                    idx = Lua.LUA_GLOBALSINDEX - idx;
                    return (idx <= func.c.getNupvalues()) ? func.c.upvalue[idx - 1] : LuaObject.luaO_nilobject;
                }
            }
        }
    }
    function getcurrenv(L) {
        if (L.ci === L.base_ci[0]) { // no enclosing function?
            return LuaObject.hvalue(LuaState.gt(L)); // use global table as environment
        }
        else {
            const func = LuaState.curr_func(L);
            return func.c.getEnv();
        }
    }
    function luaA_pushobject(L, o) {
        LuaObject.setobj2s(L, L.top, o);
        api_incr_top(L);
    }
    LuaAPI.luaA_pushobject = luaA_pushobject;
    function lua_checkstack(L, size) {
        let res = 1;
        LuaLimits.lua_lock(L);
        if (size > LuaConf.LUAI_MAXCSTACK || (LuaObject.TValue.minus(L.top, L.base_) + size) > LuaConf.LUAI_MAXCSTACK) {
            res = 0; // stack overflow
        }
        else if (size > 0) {
            LuaDo.luaD_checkstack(L, size);
            if (LuaObject.TValue.lessThan(L.ci.top, LuaObject.TValue.plus(L.top, size))) {
                L.ci.top = LuaObject.TValue.plus(L.top, size);
            }
        }
        LuaLimits.lua_unlock(L);
        return res;
    }
    LuaAPI.lua_checkstack = lua_checkstack;
    function lua_xmove(from, to, n) {
        let i;
        if (from === to) {
            return;
        }
        LuaLimits.lua_lock(to);
        api_checknelems(from, n);
        LuaLimits.api_check(from, LuaState.G(from) === LuaState.G(to));
        LuaLimits.api_check(from, LuaObject.TValue.minus(to.ci.top, to.top) >= n);
        from.top = LuaObject.TValue.minus(from.top, n);
        for (i = 0; i < n; i++) {
            const top = Conv.newArray(1, null);
            top[0] = to.top;
            const ret = LuaObject.TValue.inc(top); //ref - StkId
            to.top = top[0];
            LuaObject.setobj2s(to, ret, LuaObject.TValue.plus(from.top, i));
        }
        LuaLimits.lua_unlock(to);
    }
    LuaAPI.lua_xmove = lua_xmove;
    function lua_setlevel(from, to) {
        to.nCcalls = from.nCcalls;
    }
    LuaAPI.lua_setlevel = lua_setlevel;
    function lua_atpanic(L, panicf) {
        let old;
        LuaLimits.lua_lock(L);
        old = LuaState.G(L).panic;
        LuaState.G(L).panic = panicf;
        LuaLimits.lua_unlock(L);
        return old;
    }
    LuaAPI.lua_atpanic = lua_atpanic;
    function lua_newthread(L) {
        let L1;
        LuaLimits.lua_lock(L);
        LuaGC.luaC_checkGC(L);
        L1 = LuaState.luaE_newthread(L);
        LuaObject.setthvalue(L, L.top, L1);
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
        LuaConf.luai_userstatethread(L, L1);
        return L1;
    }
    LuaAPI.lua_newthread = lua_newthread;
    //
    // ** basic stack manipulation
    //
    function lua_gettop(L) {
        return LuaLimits.cast_int(LuaObject.TValue.minus(L.top, L.base_));
    }
    LuaAPI.lua_gettop = lua_gettop;
    function lua_settop(L, idx) {
        LuaLimits.lua_lock(L);
        if (idx >= 0) {
            LuaLimits.api_check(L, idx <= LuaObject.TValue.minus(L.stack_last, L.base_));
            while (LuaObject.TValue.lessThan(L.top, LuaObject.TValue.plus(L.base_, idx))) {
                const top = Conv.newArray(1, null);
                top[0] = L.top;
                LuaObject.setnilvalue(LuaObject.TValue.inc(top)); //ref - StkId
                L.top = top[0];
            }
            L.top = LuaObject.TValue.plus(L.base_, idx);
        }
        else {
            LuaLimits.api_check(L, -(idx + 1) <= LuaObject.TValue.minus(L.top, L.base_));
            L.top = LuaObject.TValue.plus(L.top, idx + 1); // `subtract' index (index is negative)
        }
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_settop = lua_settop;
    function lua_remove(L, idx) {
        let p; //StkId
        LuaLimits.lua_lock(L);
        p = index2adr(L, idx);
        api_checkvalidindex(L, p);
        while (LuaObject.TValue.lessThan((p = p.get(1)), L.top)) {
            LuaObject.setobjs2s(L, LuaObject.TValue.minus(p, 1), p);
        }
        const top = Conv.newArray(1, null);
        top[0] = L.top;
        //StkId
        LuaObject.TValue.dec(top); //ref
        L.top = top[0];
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_remove = lua_remove;
    function lua_insert(L, idx) {
        let p; //StkId
        const q = Conv.newArray(1, null); //StkId
        q[0] = new LuaObject.TValue();
        LuaLimits.lua_lock(L);
        p = index2adr(L, idx);
        api_checkvalidindex(L, p);
        for (q[0] = L.top; LuaObject.TValue.greaterThan(q[0], p); LuaObject.TValue.dec(q)) { //ref - StkId
            LuaObject.setobjs2s(L, q[0], LuaObject.TValue.minus(q[0], 1));
        }
        LuaObject.setobjs2s(L, p, L.top);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_insert = lua_insert;
    function lua_replace(L, idx) {
        let o; //StkId
        LuaLimits.lua_lock(L);
        // explicit test for incompatible code
        if (idx === Lua.LUA_ENVIRONINDEX && L.ci === L.base_ci[0]) {
            LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("no calling environment"));
        }
        api_checknelems(L, 1);
        o = index2adr(L, idx);
        api_checkvalidindex(L, o);
        if (idx === Lua.LUA_ENVIRONINDEX) {
            const func = LuaState.curr_func(L);
            LuaLimits.api_check(L, LuaObject.ttistable(LuaObject.TValue.minus(L.top, 1)));
            func.c.setEnv(LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1)));
            LuaGC.luaC_barrier(L, func, LuaObject.TValue.minus(L.top, 1));
        }
        else {
            LuaObject.setobj(L, o, LuaObject.TValue.minus(L.top, 1));
            if (idx < Lua.LUA_GLOBALSINDEX) { // function upvalue?
                LuaGC.luaC_barrier(L, LuaState.curr_func(L), LuaObject.TValue.minus(L.top, 1));
            }
        }
        const top = Conv.newArray(1, null);
        top[0] = L.top;
        //StkId
        LuaObject.TValue.dec(top); //ref
        L.top = top[0];
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_replace = lua_replace;
    function lua_pushvalue(L, idx) {
        LuaLimits.lua_lock(L);
        LuaObject.setobj2s(L, L.top, index2adr(L, idx));
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_pushvalue = lua_pushvalue;
    //
    // ** access functions (stack . C)
    //
    function lua_type(L, idx) {
        const o = index2adr(L, idx); //StkId
        return (o === LuaObject.luaO_nilobject) ? Lua.LUA_TNONE : LuaObject.ttype(o);
    }
    LuaAPI.lua_type = lua_type;
    function lua_typename(L, t) {
        //UNUSED(L);
        return (t === Lua.LUA_TNONE) ? CLib.CharPtr.toCharPtr("no value") : LuaTM.luaT_typenames[t];
    }
    LuaAPI.lua_typename = lua_typename;
    function lua_iscfunction(L, idx) {
        const o = index2adr(L, idx); //StkId
        return LuaObject.iscfunction(o);
    }
    LuaAPI.lua_iscfunction = lua_iscfunction;
    function lua_isnumber(L, idx) {
        const n = new LuaObject.TValue();
        let o = index2adr(L, idx);
        const o_ref = Conv.newArray(1, null);
        o_ref[0] = o;
        const ret = LuaVM.tonumber(o_ref, n); //ref
        o = o_ref[0];
        return ret;
    }
    LuaAPI.lua_isnumber = lua_isnumber;
    function lua_isstring(L, idx) {
        const t = lua_type(L, idx);
        return (t === Lua.LUA_TSTRING || t === Lua.LUA_TNUMBER) ? 1 : 0;
    }
    LuaAPI.lua_isstring = lua_isstring;
    function lua_isuserdata(L, idx) {
        const o = index2adr(L, idx);
        return (LuaObject.ttisuserdata(o) || LuaObject.ttislightuserdata(o)) ? 1 : 0;
    }
    LuaAPI.lua_isuserdata = lua_isuserdata;
    function lua_rawequal(L, index1, index2) {
        const o1 = index2adr(L, index1); //StkId
        const o2 = index2adr(L, index2); //StkId
        return (o1 === LuaObject.luaO_nilobject || o2 === LuaObject.luaO_nilobject) ? 0 : LuaObject.luaO_rawequalObj(o1, o2);
    }
    LuaAPI.lua_rawequal = lua_rawequal;
    function lua_equal(L, index1, index2) {
        let o1, o2; //StkId
        let i;
        LuaLimits.lua_lock(L); // may call tag method
        o1 = index2adr(L, index1);
        o2 = index2adr(L, index2);
        i = (o1 === LuaObject.luaO_nilobject || o2 === LuaObject.luaO_nilobject) ? 0 : LuaVM.equalobj(L, o1, o2);
        LuaLimits.lua_unlock(L);
        return i;
    }
    LuaAPI.lua_equal = lua_equal;
    function lua_lessthan(L, index1, index2) {
        let o1, o2; //StkId
        let i;
        LuaLimits.lua_lock(L); // may call tag method
        o1 = index2adr(L, index1);
        o2 = index2adr(L, index2);
        i = (o1 === LuaObject.luaO_nilobject || o2 === LuaObject.luaO_nilobject) ? 0 : LuaVM.luaV_lessthan(L, o1, o2);
        LuaLimits.lua_unlock(L);
        return i;
    }
    LuaAPI.lua_lessthan = lua_lessthan;
    function lua_tonumber(L, idx) {
        const n = new LuaObject.TValue();
        let o = index2adr(L, idx);
        const o_ref = Conv.newArray(1, null);
        o_ref[0] = o;
        const ret = LuaVM.tonumber(o_ref, n); //ref
        o = o_ref[0];
        if (ret !== 0) {
            return LuaObject.nvalue(o);
        }
        else {
            return 0;
        }
    }
    LuaAPI.lua_tonumber = lua_tonumber;
    function lua_tointeger(L, idx) {
        const n = new LuaObject.TValue();
        let o = index2adr(L, idx);
        const o_ref = Conv.newArray(1, null);
        o_ref[0] = o;
        const ret = LuaVM.tonumber(o_ref, n); //ref
        o = o_ref[0];
        if (ret !== 0) {
            const res = Conv.newInts(1); //lua_Integer - Int32
            const num = LuaObject.nvalue(o); //lua_Number - Double
            LuaConf.lua_number2integer(res, num); //out
            return res[0];
        }
        else {
            return 0;
        }
    }
    LuaAPI.lua_tointeger = lua_tointeger;
    function lua_toboolean(L, idx) {
        const o = index2adr(L, idx);
        return (LuaObject.l_isfalse(o) === 0) ? 1 : 0;
    }
    LuaAPI.lua_toboolean = lua_toboolean;
    function lua_tolstring(L, idx, len) {
        let o = index2adr(L, idx); //StkId
        if (!LuaObject.ttisstring(o)) {
            LuaLimits.lua_lock(L); // `luaV_tostring' may create a new string
            if (LuaVM.luaV_tostring(L, o) === 0) { // conversion failed?
                len[0] = 0;
                LuaLimits.lua_unlock(L);
                return null;
            }
            LuaGC.luaC_checkGC(L);
            o = index2adr(L, idx); // previous call may reallocate the stack
            LuaLimits.lua_unlock(L);
        }
        len[0] = LuaObject.tsvalue(o).len;
        return LuaObject.svalue(o);
    }
    LuaAPI.lua_tolstring = lua_tolstring;
    function lua_objlen(L, idx) {
        const o = index2adr(L, idx); //StkId
        switch (LuaObject.ttype(o)) {
            case Lua.LUA_TSTRING:
                return LuaObject.tsvalue(o).len;
            case Lua.LUA_TUSERDATA:
                return LuaObject.uvalue(o).len;
            case Lua.LUA_TTABLE:
                return LuaTable.luaH_getn(LuaObject.hvalue(o)); //(uint)
            case Lua.LUA_TNUMBER: {
                let l; //uint
                LuaLimits.lua_lock(L); // `luaV_tostring' may create a new string
                l = (LuaVM.luaV_tostring(L, o) !== 0 ? LuaObject.tsvalue(o).len : 0);
                LuaLimits.lua_unlock(L);
                return l;
            }
            default:
                return 0;
        }
    }
    LuaAPI.lua_objlen = lua_objlen;
    function lua_tocfunction(L, idx) {
        const o = index2adr(L, idx); //StkId
        return (!LuaObject.iscfunction(o)) ? null : LuaObject.clvalue(o).c.f;
    }
    LuaAPI.lua_tocfunction = lua_tocfunction;
    function lua_touserdata(L, idx) {
        const o = index2adr(L, idx); //StkId
        switch (LuaObject.ttype(o)) {
            case Lua.LUA_TUSERDATA: {
                return LuaObject.rawuvalue(o).user_data;
            }
            case Lua.LUA_TLIGHTUSERDATA: {
                return LuaObject.pvalue(o);
            }
            default: {
                return null;
            }
        }
    }
    LuaAPI.lua_touserdata = lua_touserdata;
    function lua_tothread(L, idx) {
        const o = index2adr(L, idx); //StkId
        return (!LuaObject.ttisthread(o)) ? null : LuaObject.thvalue(o);
    }
    LuaAPI.lua_tothread = lua_tothread;
    function lua_topointer(L, idx) {
        const o = index2adr(L, idx); //StkId
        switch (LuaObject.ttype(o)) {
            case Lua.LUA_TTABLE: {
                return LuaObject.hvalue(o);
            }
            case Lua.LUA_TFUNCTION: {
                return LuaObject.clvalue(o);
            }
            case Lua.LUA_TTHREAD: {
                return LuaObject.thvalue(o);
            }
            case Lua.LUA_TUSERDATA:
            case Lua.LUA_TLIGHTUSERDATA: {
                return lua_touserdata(L, idx);
            }
            default: {
                return null;
            }
        }
    }
    LuaAPI.lua_topointer = lua_topointer;
    //
    // ** push functions (C . stack)
    //
    function lua_pushnil(L) {
        LuaLimits.lua_lock(L);
        LuaObject.setnilvalue(L.top);
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_pushnil = lua_pushnil;
    function lua_pushnumber(L, n) {
        LuaLimits.lua_lock(L);
        LuaObject.setnvalue(L.top, n);
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_pushnumber = lua_pushnumber;
    function lua_pushinteger(L, n) {
        LuaLimits.lua_lock(L);
        LuaObject.setnvalue(L.top, LuaLimits.cast_num(n));
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_pushinteger = lua_pushinteger;
    function lua_pushlstring(L, s, len) {
        LuaLimits.lua_lock(L);
        LuaGC.luaC_checkGC(L);
        LuaObject.setsvalue2s(L, L.top, LuaString.luaS_newlstr(L, s, len));
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_pushlstring = lua_pushlstring;
    function lua_pushstring(L, s) {
        if (CLib.CharPtr.isEqual(s, null)) {
            lua_pushnil(L);
        }
        else {
            lua_pushlstring(L, s, CLib.strlen(s)); //(uint)
        }
    }
    LuaAPI.lua_pushstring = lua_pushstring;
    function lua_pushvfstring(L, fmt, argp) {
        let ret;
        LuaLimits.lua_lock(L);
        LuaGC.luaC_checkGC(L);
        ret = LuaObject.luaO_pushvfstring(L, fmt, ...argp);
        LuaLimits.lua_unlock(L);
        return ret;
    }
    LuaAPI.lua_pushvfstring = lua_pushvfstring;
    // Java had two overloads: lua_pushfstring(L, fmt) (which passed null)
    // and lua_pushfstring(L, fmt, Object... p).  Merged into one function.
    function lua_pushfstring(L, fmt, ...p) {
        let ret;
        LuaLimits.lua_lock(L);
        LuaGC.luaC_checkGC(L);
        ret = LuaObject.luaO_pushvfstring(L, fmt, ...p);
        LuaLimits.lua_unlock(L);
        return ret;
    }
    LuaAPI.lua_pushfstring = lua_pushfstring;
    function lua_pushcclosure(L, fn, n) {
        let cl;
        LuaLimits.lua_lock(L);
        LuaGC.luaC_checkGC(L);
        api_checknelems(L, n);
        cl = LuaFunc.luaF_newCclosure(L, n, getcurrenv(L));
        cl.c.f = fn;
        L.top = LuaObject.TValue.minus(L.top, n);
        while (n-- !== 0) {
            LuaObject.setobj2n(L, cl.c.upvalue[n], LuaObject.TValue.plus(L.top, n));
        }
        LuaObject.setclvalue(L, L.top, cl);
        LuaLimits.lua_assert(LuaGC.iswhite(LuaState.obj2gco(cl)));
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_pushcclosure = lua_pushcclosure;
    function lua_pushboolean(L, b) {
        LuaLimits.lua_lock(L);
        LuaObject.setbvalue(L.top, (b !== 0) ? 1 : 0); // ensure that true is 1
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_pushboolean = lua_pushboolean;
    function lua_pushlightuserdata(L, p) {
        LuaLimits.lua_lock(L);
        LuaObject.setpvalue(L.top, p);
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_pushlightuserdata = lua_pushlightuserdata;
    function lua_pushthread(L) {
        LuaLimits.lua_lock(L);
        LuaObject.setthvalue(L, L.top, L);
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
        return (LuaState.G(L).mainthread === L) ? 1 : 0;
    }
    LuaAPI.lua_pushthread = lua_pushthread;
    //
    // ** get functions (Lua . stack)
    //
    function lua_gettable(L, idx) {
        let t; //StkId
        LuaLimits.lua_lock(L);
        t = index2adr(L, idx);
        api_checkvalidindex(L, t);
        LuaVM.luaV_gettable(L, t, LuaObject.TValue.minus(L.top, 1), LuaObject.TValue.minus(L.top, 1));
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_gettable = lua_gettable;
    function lua_getfield(L, idx, k) {
        let t; //StkId
        const key = new LuaObject.TValue();
        LuaLimits.lua_lock(L);
        t = index2adr(L, idx);
        api_checkvalidindex(L, t);
        LuaObject.setsvalue(L, key, LuaString.luaS_new(L, k));
        LuaVM.luaV_gettable(L, t, key, L.top);
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_getfield = lua_getfield;
    function lua_rawget(L, idx) {
        let t; //StkId
        LuaLimits.lua_lock(L);
        t = index2adr(L, idx);
        LuaLimits.api_check(L, LuaObject.ttistable(t));
        LuaObject.setobj2s(L, LuaObject.TValue.minus(L.top, 1), LuaTable.luaH_get(LuaObject.hvalue(t), LuaObject.TValue.minus(L.top, 1)));
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_rawget = lua_rawget;
    function lua_rawgeti(L, idx, n) {
        let o; //StkId
        LuaLimits.lua_lock(L);
        o = index2adr(L, idx);
        LuaLimits.api_check(L, LuaObject.ttistable(o));
        LuaObject.setobj2s(L, L.top, LuaTable.luaH_getnum(LuaObject.hvalue(o), n));
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_rawgeti = lua_rawgeti;
    function lua_createtable(L, narray, nrec) {
        LuaLimits.lua_lock(L);
        LuaGC.luaC_checkGC(L);
        LuaObject.sethvalue(L, L.top, LuaTable.luaH_new(L, narray, nrec));
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_createtable = lua_createtable;
    function lua_getmetatable(L, objindex) {
        let obj;
        let mt = null;
        let res;
        LuaLimits.lua_lock(L);
        obj = index2adr(L, objindex);
        switch (LuaObject.ttype(obj)) {
            case Lua.LUA_TTABLE: {
                mt = LuaObject.hvalue(obj).metatable;
                break;
            }
            case Lua.LUA_TUSERDATA: {
                mt = LuaObject.uvalue(obj).metatable;
                break;
            }
            default: {
                mt = LuaState.G(L).mt[LuaObject.ttype(obj)];
                break;
            }
        }
        if (mt === null) {
            res = 0;
        }
        else {
            LuaObject.sethvalue(L, L.top, mt);
            api_incr_top(L);
            res = 1;
        }
        LuaLimits.lua_unlock(L);
        return res;
    }
    LuaAPI.lua_getmetatable = lua_getmetatable;
    function lua_getfenv(L, idx) {
        let o; //StkId
        LuaLimits.lua_lock(L);
        o = index2adr(L, idx);
        api_checkvalidindex(L, o);
        switch (LuaObject.ttype(o)) {
            case Lua.LUA_TFUNCTION: {
                LuaObject.sethvalue(L, L.top, LuaObject.clvalue(o).c.getEnv());
                break;
            }
            case Lua.LUA_TUSERDATA: {
                LuaObject.sethvalue(L, L.top, LuaObject.uvalue(o).env);
                break;
            }
            case Lua.LUA_TTHREAD: {
                LuaObject.setobj2s(L, L.top, LuaState.gt(LuaObject.thvalue(o)));
                break;
            }
            default: {
                LuaObject.setnilvalue(L.top);
                break;
            }
        }
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_getfenv = lua_getfenv;
    //
    // ** set functions (stack . Lua)
    //
    function lua_settable(L, idx) {
        let t; //StkId
        LuaLimits.lua_lock(L);
        api_checknelems(L, 2);
        t = index2adr(L, idx);
        api_checkvalidindex(L, t);
        LuaVM.luaV_settable(L, t, LuaObject.TValue.minus(L.top, 2), LuaObject.TValue.minus(L.top, 1));
        L.top = LuaObject.TValue.minus(L.top, 2); // pop index and value
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_settable = lua_settable;
    function lua_setfield(L, idx, k) {
        let t; //StkId
        const key = new LuaObject.TValue();
        LuaLimits.lua_lock(L);
        api_checknelems(L, 1);
        t = index2adr(L, idx);
        api_checkvalidindex(L, t);
        LuaObject.setsvalue(L, key, LuaString.luaS_new(L, k));
        LuaVM.luaV_settable(L, t, key, LuaObject.TValue.minus(L.top, 1));
        const top = Conv.newArray(1, null);
        top[0] = L.top;
        //StkId
        LuaObject.TValue.dec(top); // pop value  - ref
        L.top = top[0];
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_setfield = lua_setfield;
    function lua_rawset(L, idx) {
        let t; //StkId
        LuaLimits.lua_lock(L);
        api_checknelems(L, 2);
        t = index2adr(L, idx);
        LuaLimits.api_check(L, LuaObject.ttistable(t));
        LuaObject.setobj2t(L, LuaTable.luaH_set(L, LuaObject.hvalue(t), LuaObject.TValue.minus(L.top, 2)), LuaObject.TValue.minus(L.top, 1));
        LuaGC.luaC_barriert(L, LuaObject.hvalue(t), LuaObject.TValue.minus(L.top, 1));
        L.top = LuaObject.TValue.minus(L.top, 2);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_rawset = lua_rawset;
    function lua_rawseti(L, idx, n) {
        let o; //StkId
        LuaLimits.lua_lock(L);
        api_checknelems(L, 1);
        o = index2adr(L, idx);
        LuaLimits.api_check(L, LuaObject.ttistable(o));
        LuaObject.setobj2t(L, LuaTable.luaH_setnum(L, LuaObject.hvalue(o), n), LuaObject.TValue.minus(L.top, 1));
        LuaGC.luaC_barriert(L, LuaObject.hvalue(o), LuaObject.TValue.minus(L.top, 1));
        const top = Conv.newArray(1, null);
        top[0] = L.top;
        //StkId
        LuaObject.TValue.dec(top); //ref
        L.top = top[0];
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_rawseti = lua_rawseti;
    function lua_setmetatable(L, objindex) {
        let obj;
        let mt;
        LuaLimits.lua_lock(L);
        api_checknelems(L, 1);
        obj = index2adr(L, objindex);
        api_checkvalidindex(L, obj);
        if (LuaObject.ttisnil(LuaObject.TValue.minus(L.top, 1))) {
            mt = null;
        }
        else {
            LuaLimits.api_check(L, LuaObject.ttistable(LuaObject.TValue.minus(L.top, 1)));
            mt = LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1));
        }
        switch (LuaObject.ttype(obj)) {
            case Lua.LUA_TTABLE: {
                LuaObject.hvalue(obj).metatable = mt;
                if (mt !== null) {
                    LuaGC.luaC_objbarriert(L, LuaObject.hvalue(obj), mt);
                }
                break;
            }
            case Lua.LUA_TUSERDATA: {
                LuaObject.uvalue(obj).metatable = mt;
                if (mt !== null) {
                    LuaGC.luaC_objbarrier(L, LuaObject.rawuvalue(obj), mt);
                }
                break;
            }
            default: {
                LuaState.G(L).mt[LuaObject.ttype(obj)] = mt;
                break;
            }
        }
        const top = Conv.newArray(1, null);
        top[0] = L.top;
        //StkId
        LuaObject.TValue.dec(top); //ref
        L.top = top[0];
        LuaLimits.lua_unlock(L);
        return 1;
    }
    LuaAPI.lua_setmetatable = lua_setmetatable;
    function lua_setfenv(L, idx) {
        let o; //StkId
        let res = 1;
        LuaLimits.lua_lock(L);
        api_checknelems(L, 1);
        o = index2adr(L, idx);
        api_checkvalidindex(L, o);
        LuaLimits.api_check(L, LuaObject.ttistable(LuaObject.TValue.minus(L.top, 1)));
        switch (LuaObject.ttype(o)) {
            case Lua.LUA_TFUNCTION: {
                LuaObject.clvalue(o).c.setEnv(LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1)));
                break;
            }
            case Lua.LUA_TUSERDATA: {
                LuaObject.uvalue(o).env = LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1));
                break;
            }
            case Lua.LUA_TTHREAD: {
                LuaObject.sethvalue(L, LuaState.gt(LuaObject.thvalue(o)), LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1)));
                break;
            }
            default: {
                res = 0;
                break;
            }
        }
        if (res !== 0) {
            LuaGC.luaC_objbarrier(L, LuaObject.gcvalue(o), LuaObject.hvalue(LuaObject.TValue.minus(L.top, 1)));
        }
        const top = Conv.newArray(1, null);
        top[0] = L.top;
        //StkId
        LuaObject.TValue.dec(top); //ref
        L.top = top[0];
        LuaLimits.lua_unlock(L);
        return res;
    }
    LuaAPI.lua_setfenv = lua_setfenv;
    //
    // ** `load' and `call' functions (run Lua code)
    //
    function adjustresults(L, nres) {
        if (nres === Lua.LUA_MULTRET && LuaObject.TValue.greaterEqual(L.top, L.ci.top)) {
            L.ci.top = L.top;
        }
    }
    LuaAPI.adjustresults = adjustresults;
    function checkresults(L, na, nr) {
        LuaLimits.api_check(L, (nr) === Lua.LUA_MULTRET || (LuaObject.TValue.minus(L.ci.top, L.top) >= (nr) - (na)));
    }
    LuaAPI.checkresults = checkresults;
    function lua_call(L, nargs, nresults) {
        let func; //StkId
        LuaLimits.lua_lock(L);
        api_checknelems(L, nargs + 1);
        checkresults(L, nargs, nresults);
        func = LuaObject.TValue.minus(L.top, (nargs + 1));
        LuaDo.luaD_call(L, func, nresults);
        adjustresults(L, nresults);
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_call = lua_call;
    /*
     ** Execute a protected call.
     */
    class CallS {
    }
    LuaAPI.CallS = CallS;
    function f_call(L, ud) {
        const c = (ud instanceof CallS) ? ud : null;
        LuaDo.luaD_call(L, c.func, c.nresults);
    }
    class f_call_delegate {
        exec(L, ud) {
            f_call(L, ud);
        }
    }
    LuaAPI.f_call_delegate = f_call_delegate;
    function lua_pcall(L, nargs, nresults, errfunc) {
        const c = new CallS();
        let status;
        let func; //ptrdiff_t - Int32
        LuaLimits.lua_lock(L);
        api_checknelems(L, nargs + 1);
        checkresults(L, nargs, nresults);
        if (errfunc === 0) {
            func = 0;
        }
        else {
            const o = index2adr(L, errfunc); //StkId
            api_checkvalidindex(L, o);
            func = LuaDo.savestack(L, o);
        }
        c.func = LuaObject.TValue.minus(L.top, (nargs + 1)); // function to be called
        c.nresults = nresults;
        status = LuaDo.luaD_pcall(L, new f_call_delegate(), c, LuaDo.savestack(L, c.func), func);
        adjustresults(L, nresults);
        LuaLimits.lua_unlock(L);
        return status;
    }
    LuaAPI.lua_pcall = lua_pcall;
    /*
     ** Execute a protected C call.
     */
    class CCallS {
    }
    LuaAPI.CCallS = CCallS;
    function f_Ccall(L, ud) {
        const c = (ud instanceof CCallS) ? ud : null;
        let cl;
        cl = LuaFunc.luaF_newCclosure(L, 0, getcurrenv(L));
        cl.c.f = c.func;
        LuaObject.setclvalue(L, L.top, cl); // push function
        api_incr_top(L);
        LuaObject.setpvalue(L.top, c.ud); // push only argument
        api_incr_top(L);
        LuaDo.luaD_call(L, LuaObject.TValue.minus(L.top, 2), 0);
    }
    class f_Ccall_delegate {
        exec(L, ud) {
            f_Ccall(L, ud);
        }
    }
    LuaAPI.f_Ccall_delegate = f_Ccall_delegate;
    function lua_cpcall(L, func, ud) {
        const c = new CCallS();
        let status;
        LuaLimits.lua_lock(L);
        c.func = func;
        c.ud = ud;
        status = LuaDo.luaD_pcall(L, new f_Ccall_delegate(), c, LuaDo.savestack(L, L.top), 0);
        LuaLimits.lua_unlock(L);
        return status;
    }
    LuaAPI.lua_cpcall = lua_cpcall;
    function lua_load(L, reader, data, chunkname) {
        const z = new LuaZIO.ZIO();
        let status;
        LuaLimits.lua_lock(L);
        if (CLib.CharPtr.isEqual(chunkname, null)) {
            chunkname = CLib.CharPtr.toCharPtr("?");
        }
        LuaZIO.luaZ_init(L, z, reader, data);
        status = LuaDo.luaD_protectedparser(L, z, chunkname);
        LuaLimits.lua_unlock(L);
        return status;
    }
    LuaAPI.lua_load = lua_load;
    function lua_dump(L, writer, data) {
        let status;
        let o;
        LuaLimits.lua_lock(L);
        api_checknelems(L, 1);
        o = LuaObject.TValue.minus(L.top, 1);
        if (LuaObject.isLfunction(o)) {
            status = LuaDump.luaU_dump(L, LuaObject.clvalue(o).l.p, writer, data, 0);
        }
        else {
            status = 1;
        }
        LuaLimits.lua_unlock(L);
        return status;
    }
    LuaAPI.lua_dump = lua_dump;
    function lua_status(L) {
        return L.status;
    }
    LuaAPI.lua_status = lua_status;
    //
    // ** Garbage-collection function
    //
    function lua_gc(L, what, data) {
        let res = 0;
        let g;
        LuaLimits.lua_lock(L);
        g = LuaState.G(L);
        switch (what) {
            case Lua.LUA_GCSTOP: {
                g.GCthreshold = LuaLimits.MAX_LUMEM;
                break;
            }
            case Lua.LUA_GCRESTART: {
                g.GCthreshold = g.totalbytes;
                break;
            }
            case Lua.LUA_GCCOLLECT: {
                LuaGC.luaC_fullgc(L);
                break;
            }
            case Lua.LUA_GCCOUNT: {
                // GC values are expressed in Kbytes: #bytes/2^10
                res = LuaLimits.cast_int(g.totalbytes >> 10);
                break;
            }
            case Lua.LUA_GCCOUNTB: {
                res = LuaLimits.cast_int(g.totalbytes & 0x3ff);
                break;
            }
            case Lua.LUA_GCSTEP: {
                const a = Conv.toLong(data) << 10; //lu_mem - UInt32 - lu_mem - UInt32
                if (a <= g.totalbytes) {
                    g.GCthreshold = (g.totalbytes - a); //(uint)
                }
                else {
                    g.GCthreshold = 0;
                }
                while (g.GCthreshold <= g.totalbytes) {
                    LuaGC.luaC_step(L);
                    if (g.gcstate === LuaGC.GCSpause) {
                        // end of cycle?
                        res = 1; // signal it
                        break;
                    }
                }
                break;
            }
            case Lua.LUA_GCSETPAUSE: {
                res = g.gcpause;
                g.gcpause = data;
                break;
            }
            case Lua.LUA_GCSETSTEPMUL: {
                res = g.gcstepmul;
                g.gcstepmul = data;
                break;
            }
            default: {
                res = -1; // invalid option
                break;
            }
        }
        LuaLimits.lua_unlock(L);
        return res;
    }
    LuaAPI.lua_gc = lua_gc;
    //
    // ** miscellaneous functions
    //
    function lua_error(L) {
        LuaLimits.lua_lock(L);
        api_checknelems(L, 1);
        LuaDebug.luaG_errormsg(L);
        LuaLimits.lua_unlock(L);
        return 0; // to avoid warnings
    }
    LuaAPI.lua_error = lua_error;
    function lua_next(L, idx) {
        let t; //StkId
        let more;
        LuaLimits.lua_lock(L);
        t = index2adr(L, idx);
        LuaLimits.api_check(L, LuaObject.ttistable(t));
        more = LuaTable.luaH_next(L, LuaObject.hvalue(t), LuaObject.TValue.minus(L.top, 1));
        if (more !== 0) {
            api_incr_top(L);
        }
        else { // no more elements
            const top = Conv.newArray(1, null);
            top[0] = L.top;
            //StkId
            LuaObject.TValue.dec(top); // remove key  - ref
            L.top = top[0];
        }
        LuaLimits.lua_unlock(L);
        return more;
    }
    LuaAPI.lua_next = lua_next;
    function lua_concat(L, n) {
        LuaLimits.lua_lock(L);
        api_checknelems(L, n);
        if (n >= 2) {
            LuaGC.luaC_checkGC(L);
            LuaVM.luaV_concat(L, n, LuaLimits.cast_int(LuaObject.TValue.minus(L.top, L.base_)) - 1); //FIXME:
            L.top = LuaObject.TValue.minus(L.top, (n - 1));
        }
        else if (n === 0) {
            // push empty string
            LuaObject.setsvalue2s(L, L.top, LuaString.luaS_newlstr(L, CLib.CharPtr.toCharPtr(""), 0));
            api_incr_top(L);
        }
        // else n == 1; nothing to do
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_concat = lua_concat;
    function lua_getallocf(L, ud) {
        let f;
        LuaLimits.lua_lock(L);
        if (ud[0] !== null) {
            ud[0] = LuaState.G(L).ud;
        }
        f = LuaState.G(L).frealloc;
        LuaLimits.lua_unlock(L);
        return f;
    }
    LuaAPI.lua_getallocf = lua_getallocf;
    function lua_setallocf(L, f, ud) {
        LuaLimits.lua_lock(L);
        LuaState.G(L).ud = ud;
        LuaState.G(L).frealloc = f;
        LuaLimits.lua_unlock(L);
    }
    LuaAPI.lua_setallocf = lua_setallocf;
    // Java overloads (int size) and (ClassType t) merged into one function.
    function lua_newuserdata(L, sizeOrT) {
        let u;
        LuaLimits.lua_lock(L);
        LuaGC.luaC_checkGC(L);
        if (typeof sizeOrT === "number") {
            u = LuaString.luaS_newudata(L, sizeOrT, getcurrenv(L));
        }
        else {
            u = LuaString.luaS_newudata(L, sizeOrT, getcurrenv(L));
        }
        LuaObject.setuvalue(L, L.top, u);
        api_incr_top(L);
        LuaLimits.lua_unlock(L);
        return u.user_data;
    }
    LuaAPI.lua_newuserdata = lua_newuserdata;
    function aux_upvalue(fi, n, val) {
        let f;
        if (!LuaObject.ttisfunction(fi)) {
            return null;
        }
        f = LuaObject.clvalue(fi);
        if (f.c.getIsC() !== 0) {
            if (!(1 <= n && n <= f.c.getNupvalues())) {
                return null;
            }
            val[0] = f.c.upvalue[n - 1];
            return CLib.CharPtr.toCharPtr("");
        }
        else {
            const p = f.l.p;
            if (!(1 <= n && n <= p.sizeupvalues)) {
                return null;
            }
            val[0] = f.l.upvals[n - 1].v;
            return LuaObject.getstr(p.upvalues[n - 1]);
        }
    }
    function lua_getupvalue(L, funcindex, n) {
        let name;
        let val = new LuaObject.TValue();
        LuaLimits.lua_lock(L);
        const val_ref = Conv.newArray(1, null);
        val_ref[0] = val;
        name = aux_upvalue(index2adr(L, funcindex), n, val_ref); //ref
        val = val_ref[0];
        if (CLib.CharPtr.isNotEqual(name, null)) {
            LuaObject.setobj2s(L, L.top, val);
            api_incr_top(L);
        }
        LuaLimits.lua_unlock(L);
        return name;
    }
    LuaAPI.lua_getupvalue = lua_getupvalue;
    function lua_setupvalue(L, funcindex, n) {
        let name;
        let val = new LuaObject.TValue();
        let fi; //StkId
        LuaLimits.lua_lock(L);
        fi = index2adr(L, funcindex);
        api_checknelems(L, 1);
        const val_ref = Conv.newArray(1, null);
        val_ref[0] = val;
        name = aux_upvalue(fi, n, val_ref); //ref
        val = val_ref[0];
        if (CLib.CharPtr.isNotEqual(name, null)) {
            const top = Conv.newArray(1, null);
            top[0] = L.top;
            //StkId
            LuaObject.TValue.dec(top); //ref
            L.top = top[0];
            LuaObject.setobj(L, val, L.top);
            LuaGC.luaC_barrier(L, LuaObject.clvalue(fi), L.top);
        }
        LuaLimits.lua_unlock(L);
        return name;
    }
    LuaAPI.lua_setupvalue = lua_setupvalue;
})(LuaAPI || (LuaAPI = {}));
// Java LuaVM.java
//
// ** $Id: lvm.c,v 2.63.1.3 2007/12/28 15:32:23 roberto Exp $
// ** Lua virtual machine
// ** See Copyright Notice in lua.h
var LuaVM;
(function (LuaVM) {
    function tostring(L, o) {
        return ((LuaObject.ttype(o) === Lua.LUA_TSTRING) || (luaV_tostring(L, o) !== 0)) ? 1 : 0;
    }
    LuaVM.tostring = tostring;
    function tonumber(o, n) {
        return ((LuaObject.ttype(o[0]) === Lua.LUA_TNUMBER || ((o[0] = luaV_tonumber(o[0], n)) !== null))) ? 1 : 0;
    }
    LuaVM.tonumber = tonumber;
    function equalobj(L, o1, o2) {
        return ((LuaObject.ttype(o1) === LuaObject.ttype(o2)) && (luaV_equalval(L, o1, o2) !== 0)) ? 1 : 0;
    }
    LuaVM.equalobj = equalobj;
    // limit for table tag-method chains (to avoid loops)
    LuaVM.MAXTAGLOOP = 100;
    function luaV_tonumber(obj, n) {
        const num = Conv.newInts(1); //lua_Number
        if (LuaObject.ttisnumber(obj)) {
            return obj;
        }
        if (LuaObject.ttisstring(obj) && (LuaObject.luaO_str2d(LuaObject.svalue(obj), num) !== 0)) { //out
            LuaObject.setnvalue(n, num[0]);
            return n;
        }
        else {
            return null;
        }
    }
    LuaVM.luaV_tonumber = luaV_tonumber;
    function luaV_tostring(L, obj) {
        if (!LuaObject.ttisnumber(obj)) {
            return 0;
        }
        else {
            const n = LuaObject.nvalue(obj); //lua_Number
            const s = LuaConf.lua_number2str(n);
            LuaObject.setsvalue2s(L, obj, LuaString.luaS_new(L, s));
            return 1;
        }
    }
    LuaVM.luaV_tostring = luaV_tostring;
    function traceexec(L, pc) {
        const mask = L.hookmask; //lu_byte
        const oldpc = LuaCode.InstructionPtr.Assign(L.savedpc);
        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
        if (((mask & Lua.LUA_MASKCOUNT) !== 0) && (L.hookcount === 0)) {
            LuaDebug.resethookcount(L);
            LuaDo.luaD_callhook(L, Lua.LUA_HOOKCOUNT, -1);
        }
        if ((mask & Lua.LUA_MASKLINE) !== 0) {
            const p = LuaState.ci_func(L.ci).l.p;
            const npc = LuaDebug.pcRel(pc, p);
            const newline = LuaDebug.getline(p, npc);
            //                 call linehook when enter a new function, when jump back (loop),
            //			   or when enter a new line
            if (npc === 0 || LuaCode.InstructionPtr.lessEqual(pc, oldpc) || newline !== LuaDebug.getline(p, LuaDebug.pcRel(oldpc, p))) {
                LuaDo.luaD_callhook(L, Lua.LUA_HOOKLINE, newline);
            }
        }
    }
    function callTMres(L, res, f, p1, p2) {
        const result = LuaDo.savestack(L, res); //ptrdiff_t - Int32
        LuaObject.setobj2s(L, L.top, f); // push function
        LuaObject.setobj2s(L, LuaObject.TValue.plus(L.top, 1), p1); // 1st argument
        LuaObject.setobj2s(L, LuaObject.TValue.plus(L.top, 2), p2); // 2nd argument
        LuaDo.luaD_checkstack(L, 3);
        L.top = LuaObject.TValue.plus(L.top, 3);
        LuaDo.luaD_call(L, LuaObject.TValue.minus(L.top, 3), 1);
        res = LuaDo.restorestack(L, result);
        const top = Conv.newArray(1, null);
        top[0] = L.top;
        //StkId
        LuaObject.TValue.dec(top); //ref
        L.top = top[0];
        LuaObject.setobjs2s(L, res, L.top);
    }
    function callTM(L, f, p1, p2, p3) {
        LuaObject.setobj2s(L, L.top, f); // push function
        LuaObject.setobj2s(L, LuaObject.TValue.plus(L.top, 1), p1); // 1st argument
        LuaObject.setobj2s(L, LuaObject.TValue.plus(L.top, 2), p2); // 2nd argument
        LuaObject.setobj2s(L, LuaObject.TValue.plus(L.top, 3), p3); // 3th argument
        LuaDo.luaD_checkstack(L, 4);
        L.top = LuaObject.TValue.plus(L.top, 4);
        LuaDo.luaD_call(L, LuaObject.TValue.minus(L.top, 4), 0);
    }
    function luaV_gettable(L, t, key, val) {
        let loop;
        for (loop = 0; loop < LuaVM.MAXTAGLOOP; loop++) {
            let tm = null;
            if (LuaObject.ttistable(t)) {
                // `t' is a table?
                const h = LuaObject.hvalue(t);
                const res = LuaTable.luaH_get(h, key); // do a primitive get
                if (!LuaObject.ttisnil(res) || (tm = LuaTM.fasttm(L, h.metatable, LuaTM.TMS.TM_INDEX)) === null) { // result is no nil?
                    // or no TM?
                    LuaObject.setobj2s(L, val, res);
                    return;
                }
                // else will try the tag method
            }
            else if (LuaObject.ttisnil(tm = LuaTM.luaT_gettmbyobj(L, t, LuaTM.TMS.TM_INDEX))) {
                LuaDebug.luaG_typeerror(L, t, CLib.CharPtr.toCharPtr("index"));
            }
            if (LuaObject.ttisfunction(tm)) {
                callTMres(L, val, tm, t, key);
                return;
            }
            t = tm; // else repeat with `tm'
        }
        LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("loop in gettable"));
    }
    LuaVM.luaV_gettable = luaV_gettable;
    function luaV_settable(L, t, key, val) {
        let loop;
        for (loop = 0; loop < LuaVM.MAXTAGLOOP; loop++) {
            let tm = null;
            if (LuaObject.ttistable(t)) {
                // `t' is a table?
                const h = LuaObject.hvalue(t);
                const oldval = LuaTable.luaH_set(L, h, key); // do a primitive set
                if (!LuaObject.ttisnil(oldval) || (tm = LuaTM.fasttm(L, h.metatable, LuaTM.TMS.TM_NEWINDEX)) === null) { // result is no nil?
                    // or no TM?
                    LuaObject.setobj2t(L, oldval, val);
                    LuaGC.luaC_barriert(L, h, val);
                    return;
                }
                // else will try the tag method
            }
            else if (LuaObject.ttisnil(tm = LuaTM.luaT_gettmbyobj(L, t, LuaTM.TMS.TM_NEWINDEX))) {
                LuaDebug.luaG_typeerror(L, t, CLib.CharPtr.toCharPtr("index"));
            }
            if (LuaObject.ttisfunction(tm)) {
                callTM(L, tm, t, key, val);
                return;
            }
            t = tm; // else repeat with `tm'
        }
        LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("loop in settable"));
    }
    LuaVM.luaV_settable = luaV_settable;
    function call_binTM(L, p1, p2, res, event_) {
        let tm = LuaTM.luaT_gettmbyobj(L, p1, event_); // try first operand
        if (LuaObject.ttisnil(tm)) {
            tm = LuaTM.luaT_gettmbyobj(L, p2, event_); // try second operand
        }
        if (LuaObject.ttisnil(tm)) {
            return 0;
        }
        callTMres(L, res, tm, p1, p2);
        return 1;
    }
    function get_compTM(L, mt1, mt2, event_) {
        const tm1 = LuaTM.fasttm(L, mt1, event_);
        let tm2;
        if (tm1 === null) {
            return null; // no metamethod
        }
        if (mt1 === mt2) {
            return tm1; // same metatables => same metamethods
        }
        tm2 = LuaTM.fasttm(L, mt2, event_);
        if (tm2 === null) {
            return null; // no metamethod
        }
        if (LuaObject.luaO_rawequalObj(tm1, tm2) !== 0) { // same metamethods?
            return tm1;
        }
        return null;
    }
    function call_orderTM(L, p1, p2, event_) {
        const tm1 = LuaTM.luaT_gettmbyobj(L, p1, event_);
        let tm2;
        if (LuaObject.ttisnil(tm1)) {
            return -1; // no metamethod?
        }
        tm2 = LuaTM.luaT_gettmbyobj(L, p2, event_);
        if (LuaObject.luaO_rawequalObj(tm1, tm2) === 0) { // different metamethods?
            return -1;
        }
        callTMres(L, L.top, tm1, p1, p2);
        return LuaObject.l_isfalse(L.top) === 0 ? 1 : 0;
    }
    // Java: String.compareTo.  JavaScript string ordering compares UTF-16 code units.
    function compareStrings(a, b) {
        if (a === b) {
            return 0;
        }
        return a < b ? -1 : 1;
    }
    function l_strcmp(ls, rs) {
        let l = LuaObject.getstr(ls);
        let ll = ls.getTsv().len; //uint
        let r = LuaObject.getstr(rs);
        let lr = rs.getTsv().len; //uint
        for (;;) {
            //int temp = strcoll(l, r);
            const temp = compareStrings(l.toString(), r.toString());
            if (temp !== 0) {
                return temp;
            }
            else {
                // strings are equal up to a `\0'
                let len = l.toString().length; // index of first `\0' in both strings  - (uint) - uint
                if (len === lr) { // r is finished?
                    return (len === ll) ? 0 : 1;
                }
                else if (len === ll) { // l is finished?
                    return -1; // l is smaller than r (because r is not finished)
                }
                // both strings longer than `len'; go on comparing (after the `\0')
                len++;
                l = CLib.CharPtr.plus(l, len);
                ll -= len;
                r = CLib.CharPtr.plus(r, len);
                lr -= len;
            }
        }
    }
    function luaV_lessthan(L, l, r) {
        let res;
        if (LuaObject.ttype(l) !== LuaObject.ttype(r)) {
            return LuaDebug.luaG_ordererror(L, l, r);
        }
        else if (LuaObject.ttisnumber(l)) {
            return LuaConf.luai_numlt(LuaObject.nvalue(l), LuaObject.nvalue(r)) ? 1 : 0;
        }
        else if (LuaObject.ttisstring(l)) {
            return (l_strcmp(LuaObject.rawtsvalue(l), LuaObject.rawtsvalue(r)) < 0) ? 1 : 0;
        }
        else if ((res = call_orderTM(L, l, r, LuaTM.TMS.TM_LT)) !== -1) {
            return res;
        }
        return LuaDebug.luaG_ordererror(L, l, r);
    }
    LuaVM.luaV_lessthan = luaV_lessthan;
    function lessequal(L, l, r) {
        let res;
        if (LuaObject.ttype(l) !== LuaObject.ttype(r)) {
            return LuaDebug.luaG_ordererror(L, l, r);
        }
        else if (LuaObject.ttisnumber(l)) {
            return LuaConf.luai_numle(LuaObject.nvalue(l), LuaObject.nvalue(r)) ? 1 : 0;
        }
        else if (LuaObject.ttisstring(l)) {
            return (l_strcmp(LuaObject.rawtsvalue(l), LuaObject.rawtsvalue(r)) <= 0) ? 1 : 0;
        }
        else if ((res = call_orderTM(L, l, r, LuaTM.TMS.TM_LE)) !== -1) { // first try `le'
            return res;
        }
        else if ((res = call_orderTM(L, r, l, LuaTM.TMS.TM_LT)) !== -1) { // else try `lt'
            return (res === 0) ? 1 : 0;
        }
        return LuaDebug.luaG_ordererror(L, l, r);
    }
    let mybuff = null;
    function luaV_equalval(L, t1, t2) {
        let tm = null;
        LuaLimits.lua_assert(LuaObject.ttype(t1) === LuaObject.ttype(t2));
        switch (LuaObject.ttype(t1)) {
            case Lua.LUA_TNIL: {
                return 1;
            }
            case Lua.LUA_TNUMBER: {
                return LuaConf.luai_numeq(LuaObject.nvalue(t1), LuaObject.nvalue(t2)) ? 1 : 0;
            }
            case Lua.LUA_TBOOLEAN: {
                return (LuaObject.bvalue(t1) === LuaObject.bvalue(t2)) ? 1 : 0; // true must be 1 !!
            }
            case Lua.LUA_TLIGHTUSERDATA: {
                return (LuaObject.pvalue(t1) === LuaObject.pvalue(t2)) ? 1 : 0;
            }
            case Lua.LUA_TUSERDATA: {
                if (LuaObject.uvalue(t1) === LuaObject.uvalue(t2)) {
                    return 1;
                }
                tm = get_compTM(L, LuaObject.uvalue(t1).metatable, LuaObject.uvalue(t2).metatable, LuaTM.TMS.TM_EQ);
                break; // will try TM
            }
            case Lua.LUA_TTABLE: {
                if (LuaObject.hvalue(t1) === LuaObject.hvalue(t2)) {
                    return 1;
                }
                tm = get_compTM(L, LuaObject.hvalue(t1).metatable, LuaObject.hvalue(t2).metatable, LuaTM.TMS.TM_EQ);
                break; // will try TM
            }
            default: {
                return (LuaObject.gcvalue(t1) === LuaObject.gcvalue(t2)) ? 1 : 0;
            }
        }
        if (tm === null) {
            return 0; // no TM?
        }
        callTMres(L, L.top, tm, t1, t2); // call TM
        return LuaObject.l_isfalse(L.top) === 0 ? 1 : 0;
    }
    LuaVM.luaV_equalval = luaV_equalval;
    function luaV_concat(L, total, last) {
        do {
            const top = LuaObject.TValue.plus(L.base_, last + 1); //StkId
            let n = 2; // number of elements handled in this pass (at least 2)
            if (!(LuaObject.ttisstring(LuaObject.TValue.minus(top, 2)) || LuaObject.ttisnumber(LuaObject.TValue.minus(top, 2))) || (tostring(L, LuaObject.TValue.minus(top, 1)) === 0)) {
                if (call_binTM(L, LuaObject.TValue.minus(top, 2), LuaObject.TValue.minus(top, 1), LuaObject.TValue.minus(top, 2), LuaTM.TMS.TM_CONCAT) === 0) {
                    LuaDebug.luaG_concaterror(L, LuaObject.TValue.minus(top, 2), LuaObject.TValue.minus(top, 1));
                }
            }
            else if (LuaObject.tsvalue(LuaObject.TValue.minus(top, 1)).len === 0) { // second op is empty?
                tostring(L, LuaObject.TValue.minus(top, 2)); // result is first op (as string)
            }
            else {
                // at least two string values; get as many as possible
                let tl = LuaObject.tsvalue(LuaObject.TValue.minus(top, 1)).len; //uint
                let buffer;
                let i;
                // collect total length
                for (n = 1; n < total && (tostring(L, LuaObject.TValue.minus(LuaObject.TValue.minus(top, n), 1)) !== 0); n++) { //FIXME:
                    const l = LuaObject.tsvalue(LuaObject.TValue.minus(LuaObject.TValue.minus(top, n), 1)).len; //uint
                    if (l >= LuaLimits.MAX_SIZET - tl) {
                        LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr("string length overflow"));
                    }
                    tl += l;
                }
                buffer = LuaZIO.luaZ_openspace(L, LuaState.G(L).buff, tl);
                if (CLib.CharPtr.isEqual(mybuff, null)) {
                    mybuff = buffer;
                }
                tl = 0;
                for (i = n; i > 0; i--) {
                    // concat all strings
                    const l = LuaObject.tsvalue(LuaObject.TValue.minus(top, i)).len; //uint
                    CLib.memcpy_char(buffer.chars, tl, LuaObject.svalue(LuaObject.TValue.minus(top, i)).chars, Conv.toInt(l)); //(int)
                    tl += l;
                }
                LuaObject.setsvalue2s(L, LuaObject.TValue.minus(top, n), LuaString.luaS_newlstr(L, buffer, tl));
            }
            total -= n - 1; // got `n' strings to create 1 new
            last -= n - 1;
        } while (total > 1); // repeat until only 1 result left
    }
    LuaVM.luaV_concat = luaV_concat;
    function Arith(L, ra, rb, rc, op) {
        const tempb = new LuaObject.TValue(), tempc = new LuaObject.TValue();
        let b, c;
        if ((b = luaV_tonumber(rb, tempb)) !== null && (c = luaV_tonumber(rc, tempc)) !== null) {
            const nb = LuaObject.nvalue(b), nc = LuaObject.nvalue(c); //lua_Number
            switch (op) {
                case LuaTM.TMS.TM_ADD: {
                    LuaObject.setnvalue(ra, LuaConf.luai_numadd(nb, nc));
                    break;
                }
                case LuaTM.TMS.TM_SUB: {
                    LuaObject.setnvalue(ra, LuaConf.luai_numsub(nb, nc));
                    break;
                }
                case LuaTM.TMS.TM_MUL: {
                    LuaObject.setnvalue(ra, LuaConf.luai_nummul(nb, nc));
                    break;
                }
                case LuaTM.TMS.TM_DIV: {
                    LuaObject.setnvalue(ra, LuaConf.luai_numdiv(nb, nc));
                    break;
                }
                case LuaTM.TMS.TM_MOD: {
                    LuaObject.setnvalue(ra, LuaConf.luai_nummod(nb, nc));
                    break;
                }
                case LuaTM.TMS.TM_POW: {
                    LuaObject.setnvalue(ra, LuaConf.luai_numpow(nb, nc));
                    break;
                }
                case LuaTM.TMS.TM_UNM: {
                    LuaObject.setnvalue(ra, LuaConf.luai_numunm(nb));
                    break;
                }
                default: {
                    LuaLimits.lua_assert(false);
                    break;
                }
            }
        }
        else if (call_binTM(L, rb, rc, ra, op) === 0) {
            LuaDebug.luaG_aritherror(L, rb, rc);
        }
    }
    LuaVM.Arith = Arith;
    //
    //		 ** some macros for common tasks in `luaV_execute'
    //
    function runtime_check(L, c) {
        ClassType.Assert(c);
    }
    LuaVM.runtime_check = runtime_check;
    ///#define RA(i)	(base+GETARG_A(i))
    // to be used after possible stack reallocation
    ///#define RB(i)	check_exp(getBMode(GET_OPCODE(i)) == OpArgMask.OpArgR, base+GETARG_B(i))
    ///#define RC(i)	check_exp(getCMode(GET_OPCODE(i)) == OpArgMask.OpArgR, base+GETARG_C(i))
    ///#define RKB(i)	check_exp(getBMode(GET_OPCODE(i)) == OpArgMask.OpArgK, \
    //ISK(GETARG_B(i)) ? k+INDEXK(GETARG_B(i)) : base+GETARG_B(i))
    ///#define RKC(i)	check_exp(getCMode(GET_OPCODE(i)) == OpArgMask.OpArgK, \
    //	ISK(GETARG_C(i)) ? k+INDEXK(GETARG_C(i)) : base+GETARG_C(i))
    ///#define KBx(i)	check_exp(getBMode(GET_OPCODE(i)) == OpArgMask.OpArgK, k+GETARG_Bx(i))
    // todo: implement proper checks, as above
    function RA(L, base_, i) {
        return LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_A(i));
    }
    LuaVM.RA = RA;
    function RB(L, base_, i) {
        return LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_B(i));
    }
    LuaVM.RB = RB;
    function RC(L, base_, i) {
        return LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_C(i));
    }
    LuaVM.RC = RC;
    function RKB(L, base_, i, k) {
        return LuaOpCodes.ISK(LuaOpCodes.GETARG_B(i)) !== 0 ? k[LuaOpCodes.INDEXK(LuaOpCodes.GETARG_B(i))] : LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_B(i));
    }
    LuaVM.RKB = RKB;
    function RKC(L, base_, i, k) {
        return LuaOpCodes.ISK(LuaOpCodes.GETARG_C(i)) !== 0 ? k[LuaOpCodes.INDEXK(LuaOpCodes.GETARG_C(i))] : LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_C(i));
    }
    LuaVM.RKC = RKC;
    function KBx(L, i, k) {
        return k[LuaOpCodes.GETARG_Bx(i)];
    }
    LuaVM.KBx = KBx;
    function dojump(L, pc, i) {
        pc.pc += i;
        LuaLimits.luai_threadyield(L);
    }
    LuaVM.dojump = dojump;
    ///#define Protect(x)	{ L.savedpc = pc; {x;}; base = L.base_; }
    function arith_op(L, op, tm, base_, i, k, ra, pc) {
        const rb = RKB(L, base_, i, k);
        const rc = RKC(L, base_, i, k);
        if (LuaObject.ttisnumber(rb) && LuaObject.ttisnumber(rc)) {
            const nb = LuaObject.nvalue(rb), nc = LuaObject.nvalue(rc); //lua_Number
            LuaObject.setnvalue(ra, op.exec(nb, nc));
        }
        else {
            //Protect(
            L.savedpc = LuaCode.InstructionPtr.Assign(pc);
            Arith(L, ra, rb, rc, tm);
            base_ = L.base_;
            //);
        }
    }
    LuaVM.arith_op = arith_op;
    function Dump(pc, i) {
        const A = LuaOpCodes.GETARG_A(i);
        const B = LuaOpCodes.GETARG_B(i);
        const C = LuaOpCodes.GETARG_C(i);
        const Bx = LuaOpCodes.GETARG_Bx(i);
        let sBx = LuaOpCodes.GETARG_sBx(i);
        if ((sBx & 0x100) !== 0) {
            sBx = -(sBx & 0xff);
        }
        StreamProxy.Write("" + pc + " (" + i + "): "); //FIXME:"{0,5} ({1,10}): "
        StreamProxy.Write("" + LuaOpCodes.luaP_opnames[LuaOpCodes.GET_OPCODE(i)].toString() + "\t"); //"{0,-10}\t"
        switch (LuaOpCodes.GET_OPCODE(i)) {
            case LuaOpCodes.OpCode.OP_CLOSE: {
                StreamProxy.Write("" + A + "");
                break;
            }
            case LuaOpCodes.OpCode.OP_MOVE:
            case LuaOpCodes.OpCode.OP_LOADNIL:
            case LuaOpCodes.OpCode.OP_GETUPVAL:
            case LuaOpCodes.OpCode.OP_SETUPVAL:
            case LuaOpCodes.OpCode.OP_UNM:
            case LuaOpCodes.OpCode.OP_NOT:
            case LuaOpCodes.OpCode.OP_RETURN: {
                StreamProxy.Write("" + A + ", " + B + "");
                break;
            }
            case LuaOpCodes.OpCode.OP_LOADBOOL:
            case LuaOpCodes.OpCode.OP_GETTABLE:
            case LuaOpCodes.OpCode.OP_SETTABLE:
            case LuaOpCodes.OpCode.OP_NEWTABLE:
            case LuaOpCodes.OpCode.OP_SELF:
            case LuaOpCodes.OpCode.OP_ADD:
            case LuaOpCodes.OpCode.OP_SUB:
            case LuaOpCodes.OpCode.OP_MUL:
            case LuaOpCodes.OpCode.OP_DIV:
            case LuaOpCodes.OpCode.OP_POW:
            case LuaOpCodes.OpCode.OP_CONCAT:
            case LuaOpCodes.OpCode.OP_EQ:
            case LuaOpCodes.OpCode.OP_LT:
            case LuaOpCodes.OpCode.OP_LE:
            case LuaOpCodes.OpCode.OP_TEST:
            case LuaOpCodes.OpCode.OP_CALL:
            case LuaOpCodes.OpCode.OP_TAILCALL: {
                StreamProxy.Write("" + A + ", " + B + ", " + C + "");
                break;
            }
            case LuaOpCodes.OpCode.OP_LOADK: {
                StreamProxy.Write("" + A + ", " + Bx + "");
                break;
            }
            case LuaOpCodes.OpCode.OP_GETGLOBAL:
            case LuaOpCodes.OpCode.OP_SETGLOBAL:
            case LuaOpCodes.OpCode.OP_SETLIST:
            case LuaOpCodes.OpCode.OP_CLOSURE: {
                StreamProxy.Write("" + A + ", " + Bx + "");
                break;
            }
            case LuaOpCodes.OpCode.OP_TFORLOOP: {
                StreamProxy.Write("" + A + ", " + C + "");
                break;
            }
            case LuaOpCodes.OpCode.OP_JMP:
            case LuaOpCodes.OpCode.OP_FORLOOP:
            case LuaOpCodes.OpCode.OP_FORPREP: {
                StreamProxy.Write("" + A + ", " + sBx + "");
                break;
            }
        }
        StreamProxy.WriteLine();
    }
    function luaV_execute(L, nexeccalls) {
        let cl;
        let base_; //StkId
        let k;
        //const
        let pc;
        //reentry:  /* entry point */
        while (true) {
            let reentry = false;
            LuaLimits.lua_assert(LuaState.isLua(L.ci));
            pc = LuaCode.InstructionPtr.Assign(L.savedpc);
            cl = LuaObject.clvalue(L.ci.func).l;
            base_ = L.base_;
            k = cl.p.k;
            // main loop of interpreter
            for (;;) {
                const pc_ref = Conv.newArray(1, null);
                pc_ref[0] = pc;
                const ret = LuaCode.InstructionPtr.inc(pc_ref); //ref
                pc = pc_ref[0];
                //const
                const i = ret.get(0); //Instruction - UInt32
                let ra; //StkId
                if (((L.hookmask & (Lua.LUA_MASKLINE | Lua.LUA_MASKCOUNT)) !== 0) && (((--L.hookcount) === 0) || ((L.hookmask & Lua.LUA_MASKLINE) !== 0))) {
                    traceexec(L, pc);
                    if (L.status === Lua.LUA_YIELD) {
                        // did hook yield?
                        L.savedpc = new LuaCode.InstructionPtr(pc.codes, pc.pc - 1);
                        return;
                    }
                    base_ = L.base_;
                }
                // warning!! several calls may realloc the stack and invalidate `ra'
                ra = RA(L, base_, i);
                LuaLimits.lua_assert(base_ === L.base_ && L.base_ === L.ci.base_);
                LuaLimits.lua_assert(LuaObject.TValue.lessEqual(base_, L.top) && ((LuaObject.TValue.minus(L.top, L.stack)) <= L.stacksize));
                LuaLimits.lua_assert(L.top === L.ci.top || (LuaDebug.luaG_checkopenop(i) !== 0));
                //Dump(pc.pc, i);
                let reentry2 = false;
                switch (LuaOpCodes.GET_OPCODE(i)) {
                    case LuaOpCodes.OpCode.OP_MOVE: {
                        LuaObject.setobjs2s(L, ra, RB(L, base_, i));
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_LOADK: {
                        LuaObject.setobj2s(L, ra, KBx(L, i, k));
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_LOADBOOL: {
                        LuaObject.setbvalue(ra, LuaOpCodes.GETARG_B(i));
                        if (LuaOpCodes.GETARG_C(i) !== 0) {
                            const pc_ref2 = Conv.newArray(1, null);
                            pc_ref2[0] = pc;
                            LuaCode.InstructionPtr.inc(pc_ref2); // skip next instruction (if C)  - ref
                            pc = pc_ref2[0];
                        }
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_LOADNIL: {
                        let rb = RB(L, base_, i);
                        do {
                            const rb_ref = Conv.newArray(1, null);
                            rb_ref[0] = rb;
                            const ret2 = LuaObject.TValue.dec(rb_ref); //ref - StkId
                            rb = rb_ref[0];
                            LuaObject.setnilvalue(ret2);
                        } while (LuaObject.TValue.greaterEqual(rb, ra));
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_GETUPVAL: {
                        const b = LuaOpCodes.GETARG_B(i);
                        LuaObject.setobj2s(L, ra, cl.upvals[b].v);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_GETGLOBAL: {
                        const g = new LuaObject.TValue();
                        const rb = KBx(L, i, k);
                        LuaObject.sethvalue(L, g, cl.getEnv());
                        LuaLimits.lua_assert(LuaObject.ttisstring(rb));
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        luaV_gettable(L, g, rb, ra);
                        base_ = L.base_;
                        //);
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_GETTABLE: {
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        luaV_gettable(L, RB(L, base_, i), RKC(L, base_, i, k), ra);
                        base_ = L.base_;
                        //);
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_SETGLOBAL: {
                        const g = new LuaObject.TValue();
                        LuaObject.sethvalue(L, g, cl.getEnv());
                        LuaLimits.lua_assert(LuaObject.ttisstring(KBx(L, i, k)));
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        luaV_settable(L, g, KBx(L, i, k), ra);
                        base_ = L.base_;
                        //);
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_SETUPVAL: {
                        const uv = cl.upvals[LuaOpCodes.GETARG_B(i)];
                        LuaObject.setobj(L, uv.v, ra);
                        LuaGC.luaC_barrier(L, uv, ra);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_SETTABLE: {
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        luaV_settable(L, ra, RKB(L, base_, i, k), RKC(L, base_, i, k));
                        base_ = L.base_;
                        //);
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_NEWTABLE: {
                        const b = LuaOpCodes.GETARG_B(i);
                        const c = LuaOpCodes.GETARG_C(i);
                        LuaObject.sethvalue(L, ra, LuaTable.luaH_new(L, LuaObject.luaO_fb2int(b), LuaObject.luaO_fb2int(c)));
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        LuaGC.luaC_checkGC(L);
                        base_ = L.base_;
                        //);
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_SELF: {
                        //StkId
                        const rb = RB(L, base_, i);
                        LuaObject.setobjs2s(L, LuaObject.TValue.plus(ra, 1), rb);
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        luaV_gettable(L, rb, RKC(L, base_, i, k), ra);
                        base_ = L.base_;
                        //);
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_ADD: {
                        arith_op(L, new LuaConf.luai_numadd_delegate(), LuaTM.TMS.TM_ADD, base_, i, k, ra, pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_SUB: {
                        arith_op(L, new LuaConf.luai_numsub_delegate(), LuaTM.TMS.TM_SUB, base_, i, k, ra, pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_MUL: {
                        arith_op(L, new LuaConf.luai_nummul_delegate(), LuaTM.TMS.TM_MUL, base_, i, k, ra, pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_DIV: {
                        arith_op(L, new LuaConf.luai_numdiv_delegate(), LuaTM.TMS.TM_DIV, base_, i, k, ra, pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_MOD: {
                        arith_op(L, new LuaConf.luai_nummod_delegate(), LuaTM.TMS.TM_MOD, base_, i, k, ra, pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_POW: {
                        arith_op(L, new LuaConf.luai_numpow_delegate(), LuaTM.TMS.TM_POW, base_, i, k, ra, pc);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_UNM: {
                        const rb = RB(L, base_, i);
                        if (LuaObject.ttisnumber(rb)) {
                            const nb = LuaObject.nvalue(rb); //lua_Number
                            LuaObject.setnvalue(ra, LuaConf.luai_numunm(nb));
                        }
                        else {
                            //Protect(
                            L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                            Arith(L, ra, rb, rb, LuaTM.TMS.TM_UNM);
                            base_ = L.base_;
                            //);
                            L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        }
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_NOT: {
                        const res = LuaObject.l_isfalse(RB(L, base_, i)) === 0 ? 0 : 1; // next assignment may change this value
                        LuaObject.setbvalue(ra, res);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_LEN: {
                        const rb = RB(L, base_, i);
                        switch (LuaObject.ttype(rb)) {
                            case Lua.LUA_TTABLE: {
                                LuaObject.setnvalue(ra, LuaTable.luaH_getn(LuaObject.hvalue(rb))); //lua_Number
                                break;
                            }
                            case Lua.LUA_TSTRING: {
                                LuaObject.setnvalue(ra, LuaObject.tsvalue(rb).len); //lua_Number
                                break;
                            }
                            default: {
                                // try metamethod
                                //Protect(
                                L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                                if (call_binTM(L, rb, LuaObject.luaO_nilobject, ra, LuaTM.TMS.TM_LEN) === 0) {
                                    LuaDebug.luaG_typeerror(L, rb, CLib.CharPtr.toCharPtr("get length of"));
                                }
                                base_ = L.base_;
                                //)
                                break;
                            }
                        }
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_CONCAT: {
                        const b = LuaOpCodes.GETARG_B(i);
                        const c = LuaOpCodes.GETARG_C(i);
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        luaV_concat(L, c - b + 1, c);
                        LuaGC.luaC_checkGC(L);
                        base_ = L.base_;
                        //);
                        LuaObject.setobjs2s(L, RA(L, base_, i), LuaObject.TValue.plus(base_, b));
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_JMP: {
                        dojump(L, pc, LuaOpCodes.GETARG_sBx(i));
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_EQ: {
                        const rb = RKB(L, base_, i, k);
                        const rc = RKC(L, base_, i, k);
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        if (equalobj(L, rb, rc) === LuaOpCodes.GETARG_A(i)) {
                            dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0)));
                        }
                        base_ = L.base_;
                        //);
                        const pc_ref2 = Conv.newArray(1, null);
                        pc_ref2[0] = pc;
                        LuaCode.InstructionPtr.inc(pc_ref2); //ref
                        pc = pc_ref2[0];
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_LT: {
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        if (luaV_lessthan(L, RKB(L, base_, i, k), RKC(L, base_, i, k)) === LuaOpCodes.GETARG_A(i)) {
                            dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0)));
                        }
                        base_ = L.base_;
                        //);
                        const pc_ref3 = Conv.newArray(1, null);
                        pc_ref3[0] = pc;
                        LuaCode.InstructionPtr.inc(pc_ref3); //ref
                        pc = pc_ref3[0];
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_LE: {
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        if (lessequal(L, RKB(L, base_, i, k), RKC(L, base_, i, k)) === LuaOpCodes.GETARG_A(i)) {
                            dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0)));
                        }
                        base_ = L.base_;
                        //);
                        const pc_ref4 = Conv.newArray(1, null);
                        pc_ref4[0] = pc;
                        LuaCode.InstructionPtr.inc(pc_ref4); //ref
                        pc = pc_ref4[0];
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_TEST: {
                        if (LuaObject.l_isfalse(ra) !== LuaOpCodes.GETARG_C(i)) {
                            dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0)));
                        }
                        const pc_ref5 = Conv.newArray(1, null);
                        pc_ref5[0] = pc;
                        LuaCode.InstructionPtr.inc(pc_ref5); //ref
                        pc = pc_ref5[0];
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_TESTSET: {
                        const rb = RB(L, base_, i);
                        if (LuaObject.l_isfalse(rb) !== LuaOpCodes.GETARG_C(i)) {
                            LuaObject.setobjs2s(L, ra, rb);
                            dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0)));
                        }
                        const pc_ref6 = Conv.newArray(1, null);
                        pc_ref6[0] = pc;
                        LuaCode.InstructionPtr.inc(pc_ref6); //ref
                        pc = pc_ref6[0];
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_CALL: {
                        const b = LuaOpCodes.GETARG_B(i);
                        const nresults = LuaOpCodes.GETARG_C(i) - 1;
                        if (b !== 0) {
                            L.top = LuaObject.TValue.plus(ra, b); // else previous instruction set top
                        }
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        let reentry3 = false;
                        switch (LuaDo.luaD_precall(L, ra, nresults)) {
                            case LuaDo.PCRLUA: {
                                nexeccalls++;
                                //goto reentry;  /* restart luaV_execute over new Lua function */
                                reentry3 = true;
                                break;
                            }
                            case LuaDo.PCRC: {
                                // it was a C function (`precall' called it); adjust results
                                if (nresults >= 0) {
                                    L.top = L.ci.top;
                                }
                                base_ = L.base_;
                                continue;
                            }
                            default: {
                                return; // yield
                            }
                        }
                        if (reentry3) {
                            reentry2 = true;
                            break;
                        }
                        else {
                            break;
                        }
                    }
                    case LuaOpCodes.OpCode.OP_TAILCALL: {
                        const b = LuaOpCodes.GETARG_B(i);
                        if (b !== 0) {
                            L.top = LuaObject.TValue.plus(ra, b); // else previous instruction set top
                        }
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        LuaLimits.lua_assert(LuaOpCodes.GETARG_C(i) - 1 === Lua.LUA_MULTRET);
                        let reentry4 = false;
                        switch (LuaDo.luaD_precall(L, ra, Lua.LUA_MULTRET)) {
                            case LuaDo.PCRLUA: {
                                // tail call: put new frame in place of previous one
                                const ci = LuaState.CallInfo.minus(L.ci, 1); // previous frame
                                let aux;
                                const func = ci.func; //StkId
                                const pfunc = LuaState.CallInfo.plus(ci, 1).func; // previous function index  - StkId
                                if (L.openupval !== null) {
                                    LuaFunc.luaF_close(L, ci.base_);
                                }
                                L.base_ = ci.base_ = LuaObject.TValue.plus(ci.func, LuaObject.TValue.minus(ci.get(1).base_, pfunc));
                                for (aux = 0; LuaObject.TValue.lessThan(LuaObject.TValue.plus(pfunc, aux), L.top); aux++) { // move frame down
                                    LuaObject.setobjs2s(L, LuaObject.TValue.plus(func, aux), LuaObject.TValue.plus(pfunc, aux));
                                }
                                ci.top = L.top = LuaObject.TValue.plus(func, aux); // correct top
                                LuaLimits.lua_assert(L.top === LuaObject.TValue.plus(L.base_, LuaObject.clvalue(func).l.p.maxstacksize));
                                ci.savedpc = LuaCode.InstructionPtr.Assign(L.savedpc);
                                ci.tailcalls++; // one more call lost
                                const ci_ref3 = Conv.newArray(1, null);
                                ci_ref3[0] = L.ci;
                                LuaState.CallInfo.dec(ci_ref3); // remove new frame  - ref
                                L.ci = ci_ref3[0];
                                //goto reentry;
                                reentry4 = true;
                                break;
                            }
                            case LuaDo.PCRC: {
                                // it was a C function (`precall' called it)
                                base_ = L.base_;
                                continue;
                            }
                            default: {
                                return; // yield
                            }
                        }
                        if (reentry4) {
                            reentry2 = true;
                            break;
                        }
                        else {
                            break;
                        }
                    }
                    case LuaOpCodes.OpCode.OP_RETURN: {
                        let b = LuaOpCodes.GETARG_B(i);
                        if (b !== 0) {
                            L.top = LuaObject.TValue.plus(ra, b - 1); //FIXME:
                        }
                        if (L.openupval !== null) {
                            LuaFunc.luaF_close(L, base_);
                        }
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        b = LuaDo.luaD_poscall(L, ra);
                        if (--nexeccalls === 0) { // was previous function running `here'?
                            return; // no: return
                        }
                        else {
                            // yes: continue its execution
                            if (b !== 0) {
                                L.top = L.ci.top;
                            }
                            LuaLimits.lua_assert(LuaState.isLua(L.ci));
                            LuaLimits.lua_assert(LuaOpCodes.GET_OPCODE(L.ci.savedpc.get(-1)) === LuaOpCodes.OpCode.OP_CALL);
                            //goto reentry;
                            reentry2 = true;
                            break;
                        }
                    }
                    case LuaOpCodes.OpCode.OP_FORLOOP: {
                        const step = LuaObject.nvalue(LuaObject.TValue.plus(ra, 2)); //lua_Number
                        const idx = LuaConf.luai_numadd(LuaObject.nvalue(ra), step); // increment index  - lua_Number
                        const limit = LuaObject.nvalue(LuaObject.TValue.plus(ra, 1)); //lua_Number
                        if (LuaConf.luai_numlt(0, step) ? LuaConf.luai_numle(idx, limit) : LuaConf.luai_numle(limit, idx)) {
                            dojump(L, pc, LuaOpCodes.GETARG_sBx(i)); // jump back
                            LuaObject.setnvalue(ra, idx); // update internal index...
                            LuaObject.setnvalue(LuaObject.TValue.plus(ra, 3), idx); //...and external index
                        }
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_FORPREP: {
                        let init = ra;
                        let plimit = LuaObject.TValue.plus(ra, 1);
                        let pstep = LuaObject.TValue.plus(ra, 2);
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc); // next steps may throw errors
                        let retxxx;
                        const init_ref = Conv.newArray(1, null);
                        init_ref[0] = init;
                        retxxx = tonumber(init_ref, ra); //ref
                        init = init_ref[0];
                        if (retxxx === 0) {
                            LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("for") + " initial value must be a number"));
                        }
                        else {
                            const plimit_ref = Conv.newArray(1, null);
                            plimit_ref[0] = plimit;
                            retxxx = tonumber(plimit_ref, LuaObject.TValue.plus(ra, 1)); //ref
                            plimit = plimit_ref[0];
                            if (retxxx === 0) {
                                LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("for") + " limit must be a number"));
                            }
                            else {
                                const pstep_ref = Conv.newArray(1, null);
                                pstep_ref[0] = pstep;
                                retxxx = tonumber(pstep_ref, LuaObject.TValue.plus(ra, 2)); //ref
                                pstep = pstep_ref[0];
                                if (retxxx === 0) {
                                    LuaDebug.luaG_runerror(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("for") + " step must be a number"));
                                }
                            }
                        }
                        LuaObject.setnvalue(ra, LuaConf.luai_numsub(LuaObject.nvalue(ra), LuaObject.nvalue(pstep)));
                        dojump(L, pc, LuaOpCodes.GETARG_sBx(i));
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_TFORLOOP: {
                        let cb = LuaObject.TValue.plus(ra, 3); // call base  - StkId
                        LuaObject.setobjs2s(L, LuaObject.TValue.plus(cb, 2), LuaObject.TValue.plus(ra, 2));
                        LuaObject.setobjs2s(L, LuaObject.TValue.plus(cb, 1), LuaObject.TValue.plus(ra, 1));
                        LuaObject.setobjs2s(L, cb, ra);
                        L.top = LuaObject.TValue.plus(cb, 3); // func. + 2 args (state and index)
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        LuaDo.luaD_call(L, cb, LuaOpCodes.GETARG_C(i));
                        base_ = L.base_;
                        //);
                        L.top = L.ci.top;
                        cb = LuaObject.TValue.plus(RA(L, base_, i), 3); // previous call may change the stack
                        if (!LuaObject.ttisnil(cb)) {
                            // continue loop?
                            LuaObject.setobjs2s(L, LuaObject.TValue.minus(cb, 1), cb); // save control variable
                            dojump(L, pc, LuaOpCodes.GETARG_sBx(pc.get(0))); // jump back
                        }
                        const pc_ref3 = Conv.newArray(1, null);
                        pc_ref3[0] = pc;
                        LuaCode.InstructionPtr.inc(pc_ref3); //ref
                        pc = pc_ref3[0];
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_SETLIST: {
                        let n = LuaOpCodes.GETARG_B(i);
                        let c = LuaOpCodes.GETARG_C(i);
                        let last;
                        let h;
                        if (n === 0) {
                            n = LuaLimits.cast_int(LuaObject.TValue.minus(L.top, ra)) - 1;
                            L.top = L.ci.top;
                        }
                        if (c === 0) {
                            c = LuaLimits.cast_int_instruction(pc.get(0));
                            const pc_ref5 = Conv.newArray(1, null);
                            pc_ref5[0] = pc;
                            LuaCode.InstructionPtr.inc(pc_ref5); //ref
                            pc = pc_ref5[0];
                        }
                        runtime_check(L, LuaObject.ttistable(ra));
                        h = LuaObject.hvalue(ra);
                        last = ((c - 1) * LuaOpCodes.LFIELDS_PER_FLUSH) + n;
                        if (last > h.sizearray) { // needs more space?
                            LuaTable.luaH_resizearray(L, h, last); // pre-alloc it at once
                        }
                        for (; n > 0; n--) {
                            const val = LuaObject.TValue.plus(ra, n);
                            LuaObject.setobj2t(L, LuaTable.luaH_setnum(L, h, last--), val);
                            LuaGC.luaC_barriert(L, h, val);
                        }
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_CLOSE: {
                        LuaFunc.luaF_close(L, ra);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_CLOSURE: {
                        let p;
                        let ncl;
                        let nup, j;
                        p = cl.p.p[LuaOpCodes.GETARG_Bx(i)];
                        nup = p.nups;
                        ncl = LuaFunc.luaF_newLclosure(L, nup, cl.getEnv());
                        ncl.l.p = p;
                        for (j = 0; j < nup;) {
                            if (LuaOpCodes.GET_OPCODE(pc.get(0)) === LuaOpCodes.OpCode.OP_GETUPVAL) {
                                ncl.l.upvals[j] = cl.upvals[LuaOpCodes.GETARG_B(pc.get(0))];
                            }
                            else {
                                LuaLimits.lua_assert(LuaOpCodes.GET_OPCODE(pc.get(0)) === LuaOpCodes.OpCode.OP_MOVE);
                                ncl.l.upvals[j] = LuaFunc.luaF_findupval(L, LuaObject.TValue.plus(base_, LuaOpCodes.GETARG_B(pc.get(0))));
                            }
                            j++;
                            const pc_ref4 = Conv.newArray(1, null);
                            pc_ref4[0] = pc;
                            LuaCode.InstructionPtr.inc(pc_ref4); //ref
                            pc = pc_ref4[0];
                        }
                        LuaObject.setclvalue(L, ra, ncl);
                        //Protect(
                        L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                        LuaGC.luaC_checkGC(L);
                        base_ = L.base_;
                        //);
                        continue;
                    }
                    case LuaOpCodes.OpCode.OP_VARARG: {
                        let b = LuaOpCodes.GETARG_B(i) - 1;
                        let j;
                        const ci = L.ci;
                        const n = LuaLimits.cast_int(LuaObject.TValue.minus(ci.base_, ci.func)) - cl.p.numparams - 1;
                        if (b === Lua.LUA_MULTRET) {
                            //Protect(
                            L.savedpc = LuaCode.InstructionPtr.Assign(pc);
                            LuaDo.luaD_checkstack(L, n);
                            base_ = L.base_;
                            //);
                            ra = RA(L, base_, i); // previous call may change the stack
                            b = n;
                            L.top = LuaObject.TValue.plus(ra, n);
                        }
                        for (j = 0; j < b; j++) {
                            if (j < n) {
                                LuaObject.setobjs2s(L, LuaObject.TValue.plus(ra, j), LuaObject.TValue.plus(LuaObject.TValue.minus(ci.base_, n), j)); //FIXME:
                            }
                            else {
                                LuaObject.setnilvalue(LuaObject.TValue.plus(ra, j));
                            }
                        }
                        continue;
                    }
                }
                if (reentry2 === true) {
                    reentry = true;
                    break;
                }
            } //end for
            if (reentry === true) {
                continue;
            }
            else {
                break;
            }
        } //end while
    }
    LuaVM.luaV_execute = luaV_execute;
})(LuaVM || (LuaVM = {}));
// Java LuaAuxLib.java
//
// ** $Id: lauxlib.c,v 1.159.1.3 2008/01/21 13:20:51 roberto Exp $
// ** Auxiliary functions for building Lua libraries
// ** See Copyright Notice in lua.h
var LuaAuxLib;
(function (LuaAuxLib) {
    function luaL_getn(L, i) {
        return Conv.toInt(LuaAPI.lua_objlen(L, i));
    }
    LuaAuxLib.luaL_getn = luaL_getn;
    function luaL_setn(L, i, j) {
    }
    LuaAuxLib.luaL_setn = luaL_setn;
    // extra error code for `luaL_load'
    LuaAuxLib.LUA_ERRFILE = (Lua.LUA_ERRERR + 1);
    class luaL_Reg {
        constructor(name, func) {
            this.name = name;
            this.func = func;
        }
    }
    LuaAuxLib.luaL_Reg = luaL_Reg;
    // ** ===============================================================
    // ** some useful macros
    // ** ===============================================================
    function luaL_argcheck(L, cond, numarg, extramsg) {
        if (!cond) {
            luaL_argerror(L, numarg, CLib.CharPtr.toCharPtr(extramsg));
        }
    }
    LuaAuxLib.luaL_argcheck = luaL_argcheck;
    function luaL_checkstring(L, n) {
        return luaL_checklstring(L, n);
    }
    LuaAuxLib.luaL_checkstring = luaL_checkstring;
    function luaL_optstring(L, n, d) {
        const len = Conv.newInts(1); //uint
        return luaL_optlstring(L, n, d, len); //out
    }
    LuaAuxLib.luaL_optstring = luaL_optstring;
    function luaL_checkint(L, n) {
        return luaL_checkinteger(L, n); //(int)
    }
    LuaAuxLib.luaL_checkint = luaL_checkint;
    class luaL_checkint_delegate {
        exec(L, narg) {
            return luaL_checkint(L, narg);
        }
    }
    LuaAuxLib.luaL_checkint_delegate = luaL_checkint_delegate;
    function luaL_optint(L, n, d) {
        return luaL_optinteger(L, n, d); //(int)
    }
    LuaAuxLib.luaL_optint = luaL_optint;
    function luaL_checklong(L, n) {
        return luaL_checkinteger(L, n);
    }
    LuaAuxLib.luaL_checklong = luaL_checklong;
    function luaL_optlong(L, n, d) {
        return luaL_optinteger(L, n, d);
    }
    LuaAuxLib.luaL_optlong = luaL_optlong;
    function luaL_typename(L, i) {
        return LuaAPI.lua_typename(L, LuaAPI.lua_type(L, i));
    }
    LuaAuxLib.luaL_typename = luaL_typename;
    function luaL_getmetatable(L, n) {
        LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, n);
    }
    LuaAuxLib.luaL_getmetatable = luaL_getmetatable;
    function luaL_opt(L, f, n, d) {
        // C: lua_isnoneornil(L,(n)) ? (d) : f(L,(n))
        // The Java port accidentally tested the default value as a stack index here.
        return Lua.lua_isnoneornil(L, n) ? d : f.exec(L, n);
    }
    LuaAuxLib.luaL_opt = luaL_opt;
    function luaL_opt_integer(L, f, n, d) {
        return Conv.toInt(Lua.lua_isnoneornil(L, n) ? d : f.exec(L, (n))); //lua_Integer - Int32
    }
    LuaAuxLib.luaL_opt_integer = luaL_opt_integer;
    // ** {======================================================
    // ** Generic Buffer manipulation
    // ** =======================================================
    class luaL_Buffer {
        constructor() {
            this.p = 0; /* current position in buffer */
            this.lvl = 0; /* number of strings in the stack (level) */
            this.L = null;
            this.buffer = CLib.CharPtr.toCharPtr(Conv.newChars(LuaConf.LUAL_BUFFERSIZE));
        }
    }
    LuaAuxLib.luaL_Buffer = luaL_Buffer;
    function luaL_addchar(B, c) {
        if (B.p >= LuaConf.LUAL_BUFFERSIZE) {
            luaL_prepbuffer(B);
        }
        B.buffer.set(B.p++, c);
    }
    LuaAuxLib.luaL_addchar = luaL_addchar;
    // compatibility only
    function luaL_putchar(B, c) {
        luaL_addchar(B, c);
    }
    LuaAuxLib.luaL_putchar = luaL_putchar;
    function luaL_addsize(B, n) {
        B.p += n;
    }
    LuaAuxLib.luaL_addsize = luaL_addsize;
    // }======================================================
    // compatibility with ref system
    // pre-defined references
    LuaAuxLib.LUA_NOREF = (-2);
    LuaAuxLib.LUA_REFNIL = (-1);
    // ** {======================================================
    // ** Error-report functions
    // ** =======================================================
    function abs_index(L, i) {
        return ((i) > 0 || (i) <= Lua.LUA_REGISTRYINDEX ? (i) : LuaAPI.lua_gettop(L) + (i) + 1);
    }
    LuaAuxLib.abs_index = abs_index;
    // free list of references
    LuaAuxLib.FREELIST_REF = 0;
    function luaL_argerror(L, narg, extramsg) {
        const ar = new Lua.lua_Debug();
        if (LuaDebug.lua_getstack(L, 0, ar) === 0) { // no stack frame?
            return luaL_error(L, CLib.CharPtr.toCharPtr("bad argument #%d (%s)"), narg, extramsg);
        }
        LuaDebug.lua_getinfo(L, CLib.CharPtr.toCharPtr("n"), ar);
        if (CLib.strcmp(ar.namewhat, CLib.CharPtr.toCharPtr("method")) === 0) {
            narg--; // do not count `self'
            if (narg === 0) { // error is in the self argument itself?
                return luaL_error(L, CLib.CharPtr.toCharPtr(`calling ${LuaConf.getLUA_QS()} on bad self ({1})`), ar.name, extramsg); //FIXME:
            }
        }
        if (CLib.CharPtr.isEqual(ar.name, null)) {
            ar.name = CLib.CharPtr.toCharPtr("?");
        }
        return luaL_error(L, CLib.CharPtr.toCharPtr(`bad argument #%d to ${LuaConf.getLUA_QS()} (%s)`), narg, ar.name, extramsg);
    }
    LuaAuxLib.luaL_argerror = luaL_argerror;
    function luaL_typerror(L, narg, tname) {
        const msg = LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s expected, got %s"), tname, luaL_typename(L, narg));
        return luaL_argerror(L, narg, msg);
    }
    LuaAuxLib.luaL_typerror = luaL_typerror;
    function tag_error(L, narg, tag) {
        luaL_typerror(L, narg, LuaAPI.lua_typename(L, tag));
    }
    function luaL_where(L, level) {
        const ar = new Lua.lua_Debug();
        if (LuaDebug.lua_getstack(L, level, ar) !== 0) {
            // check function at level
            LuaDebug.lua_getinfo(L, CLib.CharPtr.toCharPtr("Sl"), ar); // get info about it
            if (ar.currentline > 0) {
                // is there info?
                LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s:%d: "), ar.short_src, ar.currentline);
                return;
            }
        }
        Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("")); // else, no information available...
    }
    LuaAuxLib.luaL_where = luaL_where;
    function luaL_error(L, fmt, ...p) {
        luaL_where(L, 1);
        LuaAPI.lua_pushvfstring(L, fmt, p);
        LuaAPI.lua_concat(L, 2);
        return LuaAPI.lua_error(L);
    }
    LuaAuxLib.luaL_error = luaL_error;
    // }======================================================
    function luaL_checkoption(L, narg, def, lst) {
        const name = (CLib.CharPtr.isNotEqual(def, null)) ? luaL_optstring(L, narg, def) : luaL_checkstring(L, narg);
        let i;
        for (i = 0; i < lst.length; i++) {
            if (CLib.strcmp(lst[i], name) === 0) {
                return i;
            }
        }
        return luaL_argerror(L, narg, LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr(`invalid option ${LuaConf.getLUA_QS()}`), name));
    }
    LuaAuxLib.luaL_checkoption = luaL_checkoption;
    function luaL_newmetatable(L, tname) {
        LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, tname); // get registry.name
        if (!Lua.lua_isnil(L, -1)) { // name already in use?
            return 0; // leave previous value on top, but return 0
        }
        Lua.lua_pop(L, 1);
        Lua.lua_newtable(L); // create metatable
        LuaAPI.lua_pushvalue(L, -1);
        LuaAPI.lua_setfield(L, Lua.LUA_REGISTRYINDEX, tname); // registry.name = metatable
        return 1;
    }
    LuaAuxLib.luaL_newmetatable = luaL_newmetatable;
    function luaL_checkudata(L, ud, tname) {
        const p = LuaAPI.lua_touserdata(L, ud);
        if (p !== null) {
            // value is a userdata?
            if (LuaAPI.lua_getmetatable(L, ud) !== 0) {
                // does it have a metatable?
                LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, tname); // get correct metatable
                if (LuaAPI.lua_rawequal(L, -1, -2) !== 0) {
                    // does it have the correct mt?
                    Lua.lua_pop(L, 2); // remove both metatables
                    return p;
                }
            }
        }
        luaL_typerror(L, ud, tname); // else error
        return null; // to avoid warnings
    }
    LuaAuxLib.luaL_checkudata = luaL_checkudata;
    function luaL_checkstack(L, space, mes) {
        if (LuaAPI.lua_checkstack(L, space) === 0) {
            luaL_error(L, CLib.CharPtr.toCharPtr("stack overflow (%s)"), mes);
        }
    }
    LuaAuxLib.luaL_checkstack = luaL_checkstack;
    function luaL_checktype(L, narg, t) {
        if (LuaAPI.lua_type(L, narg) !== t) {
            tag_error(L, narg, t);
        }
    }
    LuaAuxLib.luaL_checktype = luaL_checktype;
    function luaL_checkany(L, narg) {
        if (LuaAPI.lua_type(L, narg) === Lua.LUA_TNONE) {
            luaL_argerror(L, narg, CLib.CharPtr.toCharPtr("value expected"));
        }
    }
    LuaAuxLib.luaL_checkany = luaL_checkany;
    // Java had a one-argument overload plus the len[] overload; TS allows one
    // implementation, so len is optional.
    function luaL_checklstring(L, narg, len) {
        if (len === undefined) {
            len = Conv.newInts(1); //uint
        }
        const s = LuaAPI.lua_tolstring(L, narg, len); //out
        if (CLib.CharPtr.isEqual(s, null)) {
            tag_error(L, narg, Lua.LUA_TSTRING);
        }
        return s;
    }
    LuaAuxLib.luaL_checklstring = luaL_checklstring;
    // Java had a three-argument overload plus the len[] overload; len is optional.
    function luaL_optlstring(L, narg, def, len) {
        if (len === undefined) {
            len = Conv.newInts(1); //uint
        }
        if (Lua.lua_isnoneornil(L, narg)) {
            len[0] = ((CLib.CharPtr.isNotEqual(def, null)) ? CLib.strlen(def) : 0); //(uint)
            return def;
        }
        else {
            return luaL_checklstring(L, narg, len); //out
        }
    }
    LuaAuxLib.luaL_optlstring = luaL_optlstring;
    function luaL_checknumber(L, narg) {
        const d = LuaAPI.lua_tonumber(L, narg); //lua_Number - Double
        if ((d === 0) && (LuaAPI.lua_isnumber(L, narg) === 0)) { // avoid extra test when d is not 0
            tag_error(L, narg, Lua.LUA_TNUMBER);
        }
        return d;
    }
    LuaAuxLib.luaL_checknumber = luaL_checknumber;
    class luaL_checknumber_delegate {
        exec(L, narg) {
            return luaL_checknumber(L, narg);
        }
    }
    LuaAuxLib.luaL_checknumber_delegate = luaL_checknumber_delegate;
    function luaL_optnumber(L, narg, def) {
        return luaL_opt(L, new luaL_checknumber_delegate(), narg, def);
    }
    LuaAuxLib.luaL_optnumber = luaL_optnumber;
    function luaL_checkinteger(L, narg) {
        const d = LuaAPI.lua_tointeger(L, narg); //lua_Integer - Int32
        if (d === 0 && LuaAPI.lua_isnumber(L, narg) === 0) { // avoid extra test when d is not 0
            tag_error(L, narg, Lua.LUA_TNUMBER);
        }
        return d;
    }
    LuaAuxLib.luaL_checkinteger = luaL_checkinteger;
    class luaL_checkinteger_delegate {
        exec(L, narg) {
            return luaL_checkinteger(L, narg);
        }
    }
    LuaAuxLib.luaL_checkinteger_delegate = luaL_checkinteger_delegate;
    function luaL_optinteger(L, narg, def) {
        return luaL_opt_integer(L, new luaL_checkinteger_delegate(), narg, def);
    }
    LuaAuxLib.luaL_optinteger = luaL_optinteger;
    function luaL_getmetafield(L, obj, event_) {
        if (LuaAPI.lua_getmetatable(L, obj) === 0) { // no metatable?
            return 0;
        }
        LuaAPI.lua_pushstring(L, event_);
        LuaAPI.lua_rawget(L, -2);
        if (Lua.lua_isnil(L, -1)) {
            Lua.lua_pop(L, 2); // remove metatable and metafield
            return 0;
        }
        else {
            LuaAPI.lua_remove(L, -2); // remove only metatable
            return 1;
        }
    }
    LuaAuxLib.luaL_getmetafield = luaL_getmetafield;
    function luaL_callmeta(L, obj, event_) {
        obj = abs_index(L, obj);
        if (luaL_getmetafield(L, obj, event_) === 0) { // no metafield?
            return 0;
        }
        LuaAPI.lua_pushvalue(L, obj);
        LuaAPI.lua_call(L, 1, 1);
        return 1;
    }
    LuaAuxLib.luaL_callmeta = luaL_callmeta;
    function luaL_register(L, libname, l) {
        luaI_openlib(L, libname, l, 0);
    }
    LuaAuxLib.luaL_register = luaL_register;
    // we could just take the .Length member here, but let's try
    // to keep it as close to the C implementation as possible.
    function libsize(l) {
        let size = 0;
        for (; CLib.CharPtr.isNotEqual(l[size].name, null); size++) {
            ;
        }
        return size;
    }
    function luaI_openlib(L, libname, l, nup) {
        if (CLib.CharPtr.isNotEqual(libname, null)) {
            const size = libsize(l);
            // check whether lib already exists
            luaL_findtable(L, Lua.LUA_REGISTRYINDEX, CLib.CharPtr.toCharPtr("_LOADED"), 1);
            LuaAPI.lua_getfield(L, -1, libname); // get _LOADED[libname]
            if (!Lua.lua_istable(L, -1)) {
                // not found?
                Lua.lua_pop(L, 1); // remove previous result
                // try global variable (and create one if it does not exist)
                if (CLib.CharPtr.isNotEqual(luaL_findtable(L, Lua.LUA_GLOBALSINDEX, libname, size), null)) {
                    luaL_error(L, CLib.CharPtr.toCharPtr(`name conflict for module ${LuaConf.getLUA_QS()}`), libname);
                }
                LuaAPI.lua_pushvalue(L, -1);
                LuaAPI.lua_setfield(L, -3, libname); // _LOADED[libname] = new table
            }
            LuaAPI.lua_remove(L, -2); // remove _LOADED table
            LuaAPI.lua_insert(L, -(nup + 1)); // move library table to below upvalues
        }
        let reg_num = 0;
        for (; CLib.CharPtr.isNotEqual(l[reg_num].name, null); reg_num++) {
            let i;
            for (i = 0; i < nup; i++) { // copy upvalues to the top
                LuaAPI.lua_pushvalue(L, -nup);
            }
            LuaAPI.lua_pushcclosure(L, l[reg_num].func, nup);
            LuaAPI.lua_setfield(L, -(nup + 2), l[reg_num].name);
        }
        Lua.lua_pop(L, nup); // remove upvalues
    }
    LuaAuxLib.luaI_openlib = luaI_openlib;
    function luaL_gsub(L, s, p, r) {
        let wild;
        const l = CLib.strlen(p); //(uint) - uint
        const b = new luaL_Buffer();
        luaL_buffinit(L, b);
        while (CLib.CharPtr.isNotEqual((wild = CLib.strstr(s, p)), null)) {
            luaL_addlstring(b, s, CLib.CharPtr.minus(wild, s)); // push prefix  - (uint)
            luaL_addstring(b, r); // push replacement in place of pattern
            s = CLib.CharPtr.plus(wild, l); // continue after `p'
        }
        luaL_addstring(b, s); // push last suffix
        luaL_pushresult(b);
        return Lua.lua_tostring(L, -1);
    }
    LuaAuxLib.luaL_gsub = luaL_gsub;
    function luaL_findtable(L, idx, fname, szhint) {
        let e;
        LuaAPI.lua_pushvalue(L, idx);
        do {
            e = CLib.strchr(fname, 46); // '.'
            if (CLib.CharPtr.isEqual(e, null)) {
                e = CLib.CharPtr.plus(fname, CLib.strlen(fname));
            }
            LuaAPI.lua_pushlstring(L, fname, CLib.CharPtr.minus(e, fname)); //(uint)
            LuaAPI.lua_rawget(L, -2);
            if (Lua.lua_isnil(L, -1)) {
                // no such field?
                Lua.lua_pop(L, 1); // remove this nil
                LuaAPI.lua_createtable(L, 0, (CLib.CharPtr.isEqualChar(e, 46) ? 1 : szhint)); // new table for field
                LuaAPI.lua_pushlstring(L, fname, CLib.CharPtr.minus(e, fname)); //(uint)
                LuaAPI.lua_pushvalue(L, -2);
                LuaAPI.lua_settable(L, -4); // set new table into field
            }
            else if (!Lua.lua_istable(L, -1)) {
                // field has a non-table value?
                Lua.lua_pop(L, 2); // remove table and value
                return fname; // return problematic part of the name
            }
            LuaAPI.lua_remove(L, -2); // remove previous table
            fname = CLib.CharPtr.plus(e, 1);
        } while (CLib.CharPtr.isEqualChar(e, 46));
        return null;
    }
    LuaAuxLib.luaL_findtable = luaL_findtable;
    function bufflen(B) {
        return B.p;
    }
    function bufffree(B) {
        return LuaConf.LUAL_BUFFERSIZE - bufflen(B);
    }
    LuaAuxLib.LIMIT = Conv.toInt(Lua.LUA_MINSTACK / 2);
    function emptybuffer(B) {
        const l = bufflen(B); //(uint) - uint
        if (l === 0) {
            return 0; // put nothing on stack
        }
        else {
            LuaAPI.lua_pushlstring(B.L, B.buffer, l);
            B.p = 0;
            B.lvl++;
            return 1;
        }
    }
    function adjuststack(B) {
        if (B.lvl > 1) {
            const L = B.L;
            let toget = 1; // number of levels to concat
            let toplen = Lua.lua_strlen(L, -1); //uint
            do {
                const l = Lua.lua_strlen(L, -(toget + 1)); //uint
                if (B.lvl - toget + 1 >= LuaAuxLib.LIMIT || toplen > l) {
                    toplen += l;
                    toget++;
                }
                else {
                    break;
                }
            } while (toget < B.lvl);
            LuaAPI.lua_concat(L, toget);
            B.lvl = B.lvl - toget + 1;
        }
    }
    function luaL_prepbuffer(B) {
        if (emptybuffer(B) !== 0) {
            adjuststack(B);
        }
        return new CLib.CharPtr(B.buffer, B.p);
    }
    LuaAuxLib.luaL_prepbuffer = luaL_prepbuffer;
    function luaL_addlstring(B, s, l) {
        while (l-- !== 0) {
            const c = s.get(0);
            s = s.next();
            luaL_addchar(B, c);
        }
    }
    LuaAuxLib.luaL_addlstring = luaL_addlstring;
    function luaL_addstring(B, s) {
        luaL_addlstring(B, s, CLib.strlen(s)); //(uint)
    }
    LuaAuxLib.luaL_addstring = luaL_addstring;
    function luaL_pushresult(B) {
        emptybuffer(B);
        LuaAPI.lua_concat(B.L, B.lvl);
        B.lvl = 1;
    }
    LuaAuxLib.luaL_pushresult = luaL_pushresult;
    function luaL_addvalue(B) {
        const L = B.L;
        const vl = Conv.newInts(1); //uint
        const s = LuaAPI.lua_tolstring(L, -1, vl); //out
        if (vl[0] <= bufffree(B)) {
            // fit into buffer?
            const dst = new CLib.CharPtr(B.buffer.chars, B.buffer.index + B.p);
            const src = new CLib.CharPtr(s.chars, s.index);
            for (let i = 0; i < vl[0]; i++) { //uint
                dst.set(i, src.get(i));
            }
            B.p += vl[0]; //(int)
            Lua.lua_pop(L, 1); // remove from stack
        }
        else {
            if (emptybuffer(B) !== 0) {
                LuaAPI.lua_insert(L, -2); // put buffer before new value
            }
            B.lvl++; // add new value into B stack
            adjuststack(B);
        }
    }
    LuaAuxLib.luaL_addvalue = luaL_addvalue;
    function luaL_buffinit(L, B) {
        B.L = L;
        B.p = 0; //B.buffer
        B.lvl = 0;
    }
    LuaAuxLib.luaL_buffinit = luaL_buffinit;
    // }======================================================
    function luaL_ref(L, t) {
        let ref_;
        t = abs_index(L, t);
        if (Lua.lua_isnil(L, -1)) {
            Lua.lua_pop(L, 1); // remove from stack
            return LuaAuxLib.LUA_REFNIL; // `nil' has a unique fixed reference
        }
        LuaAPI.lua_rawgeti(L, t, LuaAuxLib.FREELIST_REF); // get first free element
        ref_ = LuaAPI.lua_tointeger(L, -1); // ref = t[FREELIST_REF]  - (int)
        Lua.lua_pop(L, 1); // remove it from stack
        if (ref_ !== 0) {
            // any free element?
            LuaAPI.lua_rawgeti(L, t, ref_); // remove it from list
            LuaAPI.lua_rawseti(L, t, LuaAuxLib.FREELIST_REF); // (t[FREELIST_REF] = t[ref])
        }
        else {
            // no free elements
            ref_ = LuaAPI.lua_objlen(L, t); //(int)
            ref_++; // create new reference
        }
        LuaAPI.lua_rawseti(L, t, ref_);
        return ref_;
    }
    LuaAuxLib.luaL_ref = luaL_ref;
    function luaL_unref(L, t, ref_) {
        if (ref_ >= 0) {
            t = abs_index(L, t);
            LuaAPI.lua_rawgeti(L, t, LuaAuxLib.FREELIST_REF);
            LuaAPI.lua_rawseti(L, t, ref_); // t[ref] = t[FREELIST_REF]
            LuaAPI.lua_pushinteger(L, ref_);
            LuaAPI.lua_rawseti(L, t, LuaAuxLib.FREELIST_REF); // t[FREELIST_REF] = ref
        }
    }
    LuaAuxLib.luaL_unref = luaL_unref;
    // ** {======================================================
    // ** Load functions
    // ** =======================================================
    class LoadF {
        constructor() {
            this.extraline = 0;
            this.f = null;
            this.buff = CLib.CharPtr.toCharPtr(Conv.newChars(LuaConf.LUAL_BUFFERSIZE));
        }
    }
    LuaAuxLib.LoadF = LoadF;
    function getF(L, ud, size) {
        size[0] = 0;
        const lf = ud;
        //(void)L;
        if (lf.extraline !== 0) {
            lf.extraline = 0;
            size[0] = 1;
            return CLib.CharPtr.toCharPtr("\n");
        }
        if (CLib.feof(lf.f) !== 0) {
            return null;
        }
        size[0] = CLib.fread(lf.buff, 1, lf.buff.chars.length, lf.f); //(uint)
        return (size[0] > 0) ? new CLib.CharPtr(lf.buff) : null;
    }
    LuaAuxLib.getF = getF;
    function errfile(L, what, fnameindex) {
        const serr = CLib.strerror(CLib.errno());
        const filename = CLib.CharPtr.plus(Lua.lua_tostring(L, fnameindex), 1);
        LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("cannot %s %s: %s"), what, filename, serr);
        LuaAPI.lua_remove(L, fnameindex);
        return LuaAuxLib.LUA_ERRFILE;
    }
    function luaL_loadfile(L, filename) {
        const lf = new LoadF();
        let status, readstatus;
        let c;
        const fnameindex = LuaAPI.lua_gettop(L) + 1; // index of filename on the stack
        lf.extraline = 0;
        if (CLib.CharPtr.isEqual(filename, null)) {
            Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("=stdin"));
            lf.f = CLib.stdin;
        }
        else {
            LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("@%s"), filename);
            lf.f = CLib.fopen(filename, CLib.CharPtr.toCharPtr("r"));
            if (lf.f === null) {
                return errfile(L, CLib.CharPtr.toCharPtr("open"), fnameindex);
            }
        }
        c = CLib.getc(lf.f);
        if (c === 35) { // '#' Unix exec. file?
            lf.extraline = 1;
            while ((c = CLib.getc(lf.f)) !== CLib.EOF && c !== 10) { // '\n'
                ; // skip first line
            }
            if (c === 10) { // '\n'
                c = CLib.getc(lf.f);
            }
        }
        if (c === Conv.charAt(Lua.LUA_SIGNATURE, 0) && (CLib.CharPtr.isNotEqual(filename, null))) {
            // binary file?
            lf.f = CLib.freopen(filename, CLib.CharPtr.toCharPtr("rb"), lf.f); // reopen in binary mode
            if (lf.f === null) {
                return errfile(L, CLib.CharPtr.toCharPtr("reopen"), fnameindex);
            }
            // skip eventual `#!...'
            while ((c = CLib.getc(lf.f)) !== CLib.EOF && c !== Conv.charAt(Lua.LUA_SIGNATURE, 0)) {
                ;
            }
            lf.extraline = 0;
        }
        CLib.ungetc(c, lf.f);
        status = LuaAPI.lua_load(L, new getF_delegate(), lf, Lua.lua_tostring(L, -1));
        readstatus = CLib.ferror(lf.f);
        if (CLib.CharPtr.isNotEqual(filename, null)) {
            CLib.fclose(lf.f); // close file (even in case of errors)
        }
        if (readstatus !== 0) {
            LuaAPI.lua_settop(L, fnameindex); // ignore results from `lua_load'
            return errfile(L, CLib.CharPtr.toCharPtr("read"), fnameindex);
        }
        LuaAPI.lua_remove(L, fnameindex);
        return status;
    }
    LuaAuxLib.luaL_loadfile = luaL_loadfile;
    class LoadS {
        constructor() {
            this.s = null;
            this.size = 0;
        }
    }
    LuaAuxLib.LoadS = LoadS;
    function getS(L, ud, size) {
        const ls = ud;
        //(void)L;
        //if (ls.size == 0) return null;
        size[0] = ls.size;
        ls.size = 0;
        return ls.s;
    }
    function luaL_loadbuffer(L, buff, size, name) {
        const ls = new LoadS();
        ls.s = new CLib.CharPtr(buff);
        ls.size = size;
        return LuaAPI.lua_load(L, new getS_delegate(), ls, name);
    }
    LuaAuxLib.luaL_loadbuffer = luaL_loadbuffer;
    function luaL_loadstring(L, s) {
        return luaL_loadbuffer(L, s, CLib.strlen(s), s); //(uint)
    }
    LuaAuxLib.luaL_loadstring = luaL_loadstring;
    // }======================================================
    function l_alloc(t) {
        return t.Alloc();
    }
    class l_alloc_delegate {
        exec(t) {
            return l_alloc(t);
        }
    }
    LuaAuxLib.l_alloc_delegate = l_alloc_delegate;
    function panic(L) {
        //(void)L;  /* to avoid warnings */
        CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("PANIC: unprotected error in call to Lua API (%s)\n"), Lua.lua_tostring(L, -1));
        return 0;
    }
    function luaL_newstate() {
        const L = LuaState.lua_newstate(new l_alloc_delegate(), null);
        if (L !== null) {
            LuaAPI.lua_atpanic(L, new LuaAuxLib_delegate("panic"));
        }
        return L;
    }
    LuaAuxLib.luaL_newstate = luaL_newstate;
    class LuaAuxLib_delegate {
        constructor(name) {
            this.name = name;
        }
        exec(L) {
            if (("panic") === this.name) {
                return panic(L);
            }
            else {
                return 0;
            }
        }
    }
    LuaAuxLib.LuaAuxLib_delegate = LuaAuxLib_delegate;
    class getF_delegate {
        exec(L, ud, sz) {
            return getF(L, ud, sz); //out
        }
    }
    LuaAuxLib.getF_delegate = getF_delegate;
    class getS_delegate {
        exec(L, ud, sz) {
            return getS(L, ud, sz); //out
        }
    }
    LuaAuxLib.getS_delegate = getS_delegate;
})(LuaAuxLib || (LuaAuxLib = {}));
// Java LuaLib.java
var LuaLib;
(function (LuaLib) {
    /* Key to file-handle type */
    LuaLib.LUA_FILEHANDLE = "FILE*";
    LuaLib.LUA_COLIBNAME = "coroutine";
    LuaLib.LUA_TABLIBNAME = "table";
    LuaLib.LUA_IOLIBNAME = "io";
    LuaLib.LUA_OSLIBNAME = "os";
    LuaLib.LUA_STRLIBNAME = "string";
    LuaLib.LUA_MATHLIBNAME = "math";
    LuaLib.LUA_DBLIBNAME = "debug";
    LuaLib.LUA_LOADLIBNAME = "package";
})(LuaLib || (LuaLib = {}));
// Java LuaBaseLib.java
//
// ** $Id: lbaselib.c,v 1.191.1.6 2008/02/14 16:46:22 roberto Exp $
// ** Basic library
// ** See Copyright Notice in lua.h
var LuaBaseLib;
(function (LuaBaseLib) {
    //
    // ** If your system does not support `stdout', you can just remove this function.
    // ** If you need, you can define your own `print' function, following this
    // ** model but changing `fputs' to put the strings at a proper place
    // ** (a console window or a log file, for instance).
    //
    function luaB_print(L) {
        const n = LuaAPI.lua_gettop(L); // number of arguments
        let i;
        Lua.lua_getglobal(L, CLib.CharPtr.toCharPtr("tostring"));
        for (i = 1; i <= n; i++) {
            let s;
            LuaAPI.lua_pushvalue(L, -1); // function to be called
            LuaAPI.lua_pushvalue(L, i); // value to print
            LuaAPI.lua_call(L, 1, 1);
            s = Lua.lua_tostring(L, -1); // get result
            if (CLib.CharPtr.isEqual(s, null)) {
                return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("tostring") + " must return a string to " + LuaConf.LUA_QL("print"))); //FIXME:
            }
            if (i > 1) {
                CLib.fputs(CLib.CharPtr.toCharPtr("\t"), CLib.stdout);
            }
            CLib.fputs(s, CLib.stdout);
            Lua.lua_pop(L, 1); // pop result
        }
        //FIXME:
        //Console.Write("\n", CLib.stdout);
        StreamProxy.Write("\n");
        return 0;
    }
    function luaB_tonumber(L) {
        const base_ = LuaAuxLib.luaL_optint(L, 2, 10);
        if (base_ === 10) {
            // standard conversion
            LuaAuxLib.luaL_checkany(L, 1);
            if (LuaAPI.lua_isnumber(L, 1) !== 0) {
                LuaAPI.lua_pushnumber(L, LuaAPI.lua_tonumber(L, 1));
                return 1;
            }
        }
        else {
            const s1 = LuaAuxLib.luaL_checkstring(L, 1);
            const s2 = Conv.newArray(1, null);
            s2[0] = new CLib.CharPtr();
            let n; //ulong
            LuaAuxLib.luaL_argcheck(L, 2 <= base_ && base_ <= 36, 2, "base out of range");
            n = CLib.strtoul(s1, s2, base_); //out
            if (CLib.CharPtr.isNotEqual(s1, s2[0])) {
                // at least one valid digit?
                while (CLib.isspace(Conv.toByte(s2[0].get(0)))) {
                    s2[0] = s2[0].next(); // skip trailing spaces
                }
                if (s2[0].get(0) === 0) {
                    // no invalid trailing characters?
                    LuaAPI.lua_pushnumber(L, n); //lua_Number
                    return 1;
                }
            }
        }
        LuaAPI.lua_pushnil(L); // else not a number
        return 1;
    }
    function luaB_error(L) {
        const level = LuaAuxLib.luaL_optint(L, 2, 1);
        LuaAPI.lua_settop(L, 1);
        if ((LuaAPI.lua_isstring(L, 1) !== 0) && (level > 0)) {
            // add extra information?
            LuaAuxLib.luaL_where(L, level);
            LuaAPI.lua_pushvalue(L, 1);
            LuaAPI.lua_concat(L, 2);
        }
        return LuaAPI.lua_error(L);
    }
    function luaB_getmetatable(L) {
        LuaAuxLib.luaL_checkany(L, 1);
        if (LuaAPI.lua_getmetatable(L, 1) === 0) {
            LuaAPI.lua_pushnil(L);
            return 1; // no metatable
        }
        LuaAuxLib.luaL_getmetafield(L, 1, CLib.CharPtr.toCharPtr("__metatable"));
        return 1; // returns either __metatable field (if present) or metatable
    }
    function luaB_setmetatable(L) {
        const t = LuaAPI.lua_type(L, 2);
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        LuaAuxLib.luaL_argcheck(L, t === Lua.LUA_TNIL || t === Lua.LUA_TTABLE, 2, "nil or table expected");
        if (LuaAuxLib.luaL_getmetafield(L, 1, CLib.CharPtr.toCharPtr("__metatable")) !== 0) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("cannot change a protected metatable"));
        }
        LuaAPI.lua_settop(L, 2);
        LuaAPI.lua_setmetatable(L, 1);
        return 1;
    }
    function getfunc(L, opt) {
        if (Lua.lua_isfunction(L, 1)) {
            LuaAPI.lua_pushvalue(L, 1);
        }
        else {
            const ar = new Lua.lua_Debug();
            const level = (opt !== 0) ? LuaAuxLib.luaL_optint(L, 1, 1) : LuaAuxLib.luaL_checkint(L, 1);
            LuaAuxLib.luaL_argcheck(L, level >= 0, 1, "level must be non-negative");
            if (LuaDebug.lua_getstack(L, level, ar) === 0) {
                LuaAuxLib.luaL_argerror(L, 1, CLib.CharPtr.toCharPtr("invalid level"));
            }
            LuaDebug.lua_getinfo(L, CLib.CharPtr.toCharPtr("f"), ar);
            if (Lua.lua_isnil(L, -1)) {
                LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("no function environment for tail call at level %d"), level);
            }
        }
    }
    function luaB_getfenv(L) {
        getfunc(L, 1);
        if (LuaAPI.lua_iscfunction(L, -1)) { // is a C function?
            LuaAPI.lua_pushvalue(L, Lua.LUA_GLOBALSINDEX); // return the thread's global env.
        }
        else {
            LuaAPI.lua_getfenv(L, -1);
        }
        return 1;
    }
    function luaB_setfenv(L) {
        LuaAuxLib.luaL_checktype(L, 2, Lua.LUA_TTABLE);
        getfunc(L, 0);
        LuaAPI.lua_pushvalue(L, 2);
        if ((LuaAPI.lua_isnumber(L, 1) !== 0) && (LuaAPI.lua_tonumber(L, 1) === 0)) {
            // change environment of current thread
            LuaAPI.lua_pushthread(L);
            LuaAPI.lua_insert(L, -2);
            LuaAPI.lua_setfenv(L, -2);
            return 0;
        }
        else if (LuaAPI.lua_iscfunction(L, -2) || LuaAPI.lua_setfenv(L, -2) === 0) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("setfenv") + " cannot change environment of given object"));
        }
        return 1;
    }
    function luaB_rawequal(L) {
        LuaAuxLib.luaL_checkany(L, 1);
        LuaAuxLib.luaL_checkany(L, 2);
        LuaAPI.lua_pushboolean(L, LuaAPI.lua_rawequal(L, 1, 2));
        return 1;
    }
    function luaB_rawget(L) {
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        LuaAuxLib.luaL_checkany(L, 2);
        LuaAPI.lua_settop(L, 2);
        LuaAPI.lua_rawget(L, 1);
        return 1;
    }
    function luaB_rawset(L) {
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        LuaAuxLib.luaL_checkany(L, 2);
        LuaAuxLib.luaL_checkany(L, 3);
        LuaAPI.lua_settop(L, 3);
        LuaAPI.lua_rawset(L, 1);
        return 1;
    }
    function luaB_gcinfo(L) {
        LuaAPI.lua_pushinteger(L, Lua.lua_getgccount(L));
        return 1;
    }
    LuaBaseLib.opts = [
        CLib.CharPtr.toCharPtr("stop"),
        CLib.CharPtr.toCharPtr("restart"),
        CLib.CharPtr.toCharPtr("collect"),
        CLib.CharPtr.toCharPtr("count"),
        CLib.CharPtr.toCharPtr("step"),
        CLib.CharPtr.toCharPtr("setpause"),
        CLib.CharPtr.toCharPtr("setstepmul"),
        null
    ];
    LuaBaseLib.optsnum = [
        Lua.LUA_GCSTOP,
        Lua.LUA_GCRESTART,
        Lua.LUA_GCCOLLECT,
        Lua.LUA_GCCOUNT,
        Lua.LUA_GCSTEP,
        Lua.LUA_GCSETPAUSE,
        Lua.LUA_GCSETSTEPMUL
    ];
    function luaB_collectgarbage(L) {
        const o = LuaAuxLib.luaL_checkoption(L, 1, CLib.CharPtr.toCharPtr("collect"), LuaBaseLib.opts);
        const ex = LuaAuxLib.luaL_optint(L, 2, 0);
        const res = LuaAPI.lua_gc(L, LuaBaseLib.optsnum[o], ex);
        switch (LuaBaseLib.optsnum[o]) {
            case Lua.LUA_GCCOUNT: {
                const b = LuaAPI.lua_gc(L, Lua.LUA_GCCOUNTB, 0);
                LuaAPI.lua_pushnumber(L, res + (b / 1024)); //lua_Number
                return 1;
            }
            case Lua.LUA_GCSTEP: {
                LuaAPI.lua_pushboolean(L, res);
                return 1;
            }
            default: {
                LuaAPI.lua_pushnumber(L, res);
                return 1;
            }
        }
    }
    function luaB_type(L) {
        LuaAuxLib.luaL_checkany(L, 1);
        LuaAPI.lua_pushstring(L, LuaAuxLib.luaL_typename(L, 1));
        return 1;
    }
    function luaB_next(L) {
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        LuaAPI.lua_settop(L, 2); // create a 2nd argument if there isn't one
        if (LuaAPI.lua_next(L, 1) !== 0) {
            return 2;
        }
        else {
            LuaAPI.lua_pushnil(L);
            return 1;
        }
    }
    function luaB_pairs(L) {
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        LuaAPI.lua_pushvalue(L, Lua.lua_upvalueindex(1)); // return generator,
        LuaAPI.lua_pushvalue(L, 1); // state,
        LuaAPI.lua_pushnil(L); // and initial value
        return 3;
    }
    function ipairsaux(L) {
        let i = LuaAuxLib.luaL_checkint(L, 2);
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        i++; // next value
        LuaAPI.lua_pushinteger(L, i);
        LuaAPI.lua_rawgeti(L, 1, i);
        return (Lua.lua_isnil(L, -1)) ? 0 : 2;
    }
    function luaB_ipairs(L) {
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        LuaAPI.lua_pushvalue(L, Lua.lua_upvalueindex(1)); // return generator,
        LuaAPI.lua_pushvalue(L, 1); // state,
        LuaAPI.lua_pushinteger(L, 0); // and initial value
        return 3;
    }
    function load_aux(L, status) {
        if (status === 0) { // OK?
            return 1;
        }
        else {
            LuaAPI.lua_pushnil(L);
            LuaAPI.lua_insert(L, -2); // put before error message
            return 2; // return nil plus error message
        }
    }
    function luaB_loadstring(L) {
        const l = Conv.newInts(1); //uint
        const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
        const chunkname = LuaAuxLib.luaL_optstring(L, 2, s);
        return load_aux(L, LuaAuxLib.luaL_loadbuffer(L, s, l[0], chunkname));
    }
    function luaB_loadfile(L) {
        const fname = LuaAuxLib.luaL_optstring(L, 1, null);
        return load_aux(L, LuaAuxLib.luaL_loadfile(L, fname));
    }
    //
    // ** Reader for generic `load' function: `lua_load' uses the
    // ** stack for internal stuff, so the reader cannot change the
    // ** stack top. Instead, it keeps its resulting string in a
    // ** reserved slot inside the stack.
    //
    function generic_reader(L, ud, size) {
        //(void)ud;  /* to avoid warnings */
        LuaAuxLib.luaL_checkstack(L, 2, CLib.CharPtr.toCharPtr("too many nested functions"));
        LuaAPI.lua_pushvalue(L, 1); // get function
        LuaAPI.lua_call(L, 0, 1); // call it
        if (Lua.lua_isnil(L, -1)) {
            size[0] = 0;
            return null;
        }
        else if (LuaAPI.lua_isstring(L, -1) !== 0) {
            LuaAPI.lua_replace(L, 3); // save string in a reserved stack slot
            return LuaAPI.lua_tolstring(L, 3, size); //out
        }
        else {
            size[0] = 0;
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("reader function must return a string"));
        }
        return null; // to avoid warnings
    }
    class generic_reader_delegate {
        exec(L, ud, sz) {
            return generic_reader(L, ud, sz); //out
        }
    }
    LuaBaseLib.generic_reader_delegate = generic_reader_delegate;
    function luaB_load(L) {
        let status;
        const cname = LuaAuxLib.luaL_optstring(L, 2, CLib.CharPtr.toCharPtr("=(load)"));
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TFUNCTION);
        LuaAPI.lua_settop(L, 3); // function, eventual name, plus one reserved slot
        status = LuaAPI.lua_load(L, new generic_reader_delegate(), null, cname);
        return load_aux(L, status);
    }
    function luaB_dofile(L) {
        const fname = LuaAuxLib.luaL_optstring(L, 1, null);
        const n = LuaAPI.lua_gettop(L);
        if (LuaAuxLib.luaL_loadfile(L, fname) !== 0) {
            LuaAPI.lua_error(L);
        }
        LuaAPI.lua_call(L, 0, Lua.LUA_MULTRET);
        return LuaAPI.lua_gettop(L) - n;
    }
    function luaB_assert(L) {
        LuaAuxLib.luaL_checkany(L, 1);
        if (LuaAPI.lua_toboolean(L, 1) === 0) {
            return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("%s"), LuaAuxLib.luaL_optstring(L, 2, CLib.CharPtr.toCharPtr("assertion failed!")));
        }
        return LuaAPI.lua_gettop(L);
    }
    function luaB_unpack(L) {
        let i, e, n;
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        i = LuaAuxLib.luaL_optint(L, 2, 1);
        e = LuaAuxLib.luaL_opt_integer(L, new LuaAuxLib.luaL_checkint_delegate(), 3, LuaAuxLib.luaL_getn(L, 1));
        if (i > e) {
            return 0; // empty range
        }
        n = e - i + 1; // number of elements
        if (n <= 0 || (LuaAPI.lua_checkstack(L, n) === 0)) { // n <= 0 means arith. overflow
            return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("too many results to unpack"));
        }
        LuaAPI.lua_rawgeti(L, 1, i); // push arg[i] (avoiding overflow problems)
        while (i++ < e) { // push arg[i + 1...e]
            LuaAPI.lua_rawgeti(L, 1, i);
        }
        return n;
    }
    function luaB_select(L) {
        const n = LuaAPI.lua_gettop(L);
        if (LuaAPI.lua_type(L, 1) === Lua.LUA_TSTRING && Lua.lua_tostring(L, 1).get(0) === 35) {
            LuaAPI.lua_pushinteger(L, n - 1);
            return 1;
        }
        else {
            let i = LuaAuxLib.luaL_checkint(L, 1);
            if (i < 0) {
                i = n + i;
            }
            else if (i > n) {
                i = n;
            }
            LuaAuxLib.luaL_argcheck(L, 1 <= i, 1, "index out of range");
            return n - i;
        }
    }
    function luaB_pcall(L) {
        let status;
        LuaAuxLib.luaL_checkany(L, 1);
        status = LuaAPI.lua_pcall(L, LuaAPI.lua_gettop(L) - 1, Lua.LUA_MULTRET, 0);
        LuaAPI.lua_pushboolean(L, (status === 0) ? 1 : 0);
        LuaAPI.lua_insert(L, 1);
        return LuaAPI.lua_gettop(L); // return status + all results
    }
    function luaB_xpcall(L) {
        let status;
        LuaAuxLib.luaL_checkany(L, 2);
        LuaAPI.lua_settop(L, 2);
        LuaAPI.lua_insert(L, 1); // put error function under function to be called
        status = LuaAPI.lua_pcall(L, 0, Lua.LUA_MULTRET, 1);
        LuaAPI.lua_pushboolean(L, (status === 0) ? 1 : 0);
        LuaAPI.lua_replace(L, 1);
        return LuaAPI.lua_gettop(L); // return status + all results
    }
    function luaB_tostring(L) {
        LuaAuxLib.luaL_checkany(L, 1);
        if (LuaAuxLib.luaL_callmeta(L, 1, CLib.CharPtr.toCharPtr("__tostring")) !== 0) { // is there a metafield?
            return 1; // use its value
        }
        switch (LuaAPI.lua_type(L, 1)) {
            case Lua.LUA_TNUMBER: {
                LuaAPI.lua_pushstring(L, Lua.lua_tostring(L, 1));
                break;
            }
            case Lua.LUA_TSTRING: {
                LuaAPI.lua_pushvalue(L, 1);
                break;
            }
            case Lua.LUA_TBOOLEAN: {
                LuaAPI.lua_pushstring(L, (LuaAPI.lua_toboolean(L, 1) !== 0 ? CLib.CharPtr.toCharPtr("true") : CLib.CharPtr.toCharPtr("false")));
                break;
            }
            case Lua.LUA_TNIL: {
                Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("nil"));
                break;
            }
            default: {
                LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s: %p"), LuaAuxLib.luaL_typename(L, 1), LuaAPI.lua_topointer(L, 1));
                break;
            }
        }
        return 1;
    }
    function luaB_newproxy(L) {
        LuaAPI.lua_settop(L, 1);
        LuaAPI.lua_newuserdata(L, 0); // create proxy
        if (LuaAPI.lua_toboolean(L, 1) === 0) {
            return 1; // no metatable
        }
        else if (Lua.lua_isboolean(L, 1)) {
            Lua.lua_newtable(L); // create a new metatable `m'...
            LuaAPI.lua_pushvalue(L, -1); //... and mark `m' as a valid metatable
            LuaAPI.lua_pushboolean(L, 1);
            LuaAPI.lua_rawset(L, Lua.lua_upvalueindex(1)); // weaktable[m] = true
        }
        else {
            let validproxy = 0; // to check if weaktable[metatable(u)] == true
            if (LuaAPI.lua_getmetatable(L, 1) !== 0) {
                LuaAPI.lua_rawget(L, Lua.lua_upvalueindex(1));
                validproxy = LuaAPI.lua_toboolean(L, -1);
                Lua.lua_pop(L, 1); // remove value
            }
            LuaAuxLib.luaL_argcheck(L, validproxy !== 0, 1, "boolean or proxy expected");
            LuaAPI.lua_getmetatable(L, 1); // metatable is valid; get it
        }
        LuaAPI.lua_setmetatable(L, 2);
        return 1;
    }
    //
    // The delegate class is declared before `base_funcs' / `co_funcs' because
    // those static arrays construct it at namespace-initialisation time.
    // Its methods may call the functions above/below; function declarations
    // are hoisted inside the namespace.
    //
    class LuaBaseLib_delegate {
        constructor(name) {
            this.name = name;
        }
        exec(L) {
            if (("luaB_assert") === this.name) {
                return luaB_assert(L);
            }
            else if (("luaB_collectgarbage") === this.name) {
                return luaB_collectgarbage(L);
            }
            else if (("luaB_dofile") === this.name) {
                return luaB_dofile(L);
            }
            else if (("luaB_error") === this.name) {
                return luaB_error(L);
            }
            else if (("luaB_gcinfo") === this.name) {
                return luaB_gcinfo(L);
            }
            else if (("luaB_getfenv") === this.name) {
                return luaB_getfenv(L);
            }
            else if (("luaB_getmetatable") === this.name) {
                return luaB_getmetatable(L);
            }
            else if (("luaB_loadfile") === this.name) {
                return luaB_loadfile(L);
            }
            else if (("luaB_load") === this.name) {
                return luaB_load(L);
            }
            else if (("luaB_loadstring") === this.name) {
                return luaB_loadstring(L);
            }
            else if (("luaB_next") === this.name) {
                return luaB_next(L);
            }
            else if (("luaB_pcall") === this.name) {
                return luaB_pcall(L);
            }
            else if (("luaB_print") === this.name) {
                return luaB_print(L);
            }
            else if (("luaB_rawequal") === this.name) {
                return luaB_rawequal(L);
            }
            else if (("luaB_rawget") === this.name) {
                return luaB_rawget(L);
            }
            else if (("luaB_rawset") === this.name) {
                return luaB_rawset(L);
            }
            else if (("luaB_select") === this.name) {
                return luaB_select(L);
            }
            else if (("luaB_setfenv") === this.name) {
                return luaB_setfenv(L);
            }
            else if (("luaB_setmetatable") === this.name) {
                return luaB_setmetatable(L);
            }
            else if (("luaB_tonumber") === this.name) {
                return luaB_tonumber(L);
            }
            else if (("luaB_tostring") === this.name) {
                return luaB_tostring(L);
            }
            else if (("luaB_type") === this.name) {
                return luaB_type(L);
            }
            else if (("luaB_unpack") === this.name) {
                return luaB_unpack(L);
            }
            else if (("luaB_xpcall") === this.name) {
                return luaB_xpcall(L);
            }
            if (("luaB_cocreate") === this.name) {
                return luaB_cocreate(L);
            }
            else if (("luaB_coresume") === this.name) {
                return luaB_coresume(L);
            }
            else if (("luaB_corunning") === this.name) {
                return luaB_corunning(L);
            }
            else if (("luaB_costatus") === this.name) {
                return luaB_costatus(L);
            }
            else if (("luaB_cowrap") === this.name) {
                return luaB_cowrap(L);
            }
            else if (("luaB_yield") === this.name) {
                return luaB_yield(L);
            }
            else if (("luaB_ipairs") === this.name) {
                return luaB_ipairs(L);
            }
            else if (("ipairsaux") === this.name) {
                return ipairsaux(L);
            }
            else if (("luaB_pairs") === this.name) {
                return luaB_pairs(L);
            }
            else if (("luaB_next") === this.name) {
                return luaB_next(L);
            }
            else if (("luaB_newproxy") === this.name) {
                return luaB_newproxy(L);
            }
            else if (("luaB_auxwrap") === this.name) {
                return luaB_auxwrap(L);
            }
            else {
                return 0;
            }
        }
    }
    LuaBaseLib.LuaBaseLib_delegate = LuaBaseLib_delegate;
    LuaBaseLib.base_funcs = [
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("assert"), new LuaBaseLib_delegate("luaB_assert")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("collectgarbage"), new LuaBaseLib_delegate("luaB_collectgarbage")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("dofile"), new LuaBaseLib_delegate("luaB_dofile")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("error"), new LuaBaseLib_delegate("luaB_error")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("gcinfo"), new LuaBaseLib_delegate("luaB_gcinfo")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("getfenv"), new LuaBaseLib_delegate("luaB_getfenv")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("getmetatable"), new LuaBaseLib_delegate("luaB_getmetatable")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("loadfile"), new LuaBaseLib_delegate("luaB_loadfile")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("load"), new LuaBaseLib_delegate("luaB_load")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("loadstring"), new LuaBaseLib_delegate("luaB_loadstring")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("next"), new LuaBaseLib_delegate("luaB_next")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("pcall"), new LuaBaseLib_delegate("luaB_pcall")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("print"), new LuaBaseLib_delegate("luaB_print")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("rawequal"), new LuaBaseLib_delegate("luaB_rawequal")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("rawget"), new LuaBaseLib_delegate("luaB_rawget")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("rawset"), new LuaBaseLib_delegate("luaB_rawset")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("select"), new LuaBaseLib_delegate("luaB_select")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("setfenv"), new LuaBaseLib_delegate("luaB_setfenv")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("setmetatable"), new LuaBaseLib_delegate("luaB_setmetatable")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("tonumber"), new LuaBaseLib_delegate("luaB_tonumber")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("tostring"), new LuaBaseLib_delegate("luaB_tostring")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("type"), new LuaBaseLib_delegate("luaB_type")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("unpack"), new LuaBaseLib_delegate("luaB_unpack")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("xpcall"), new LuaBaseLib_delegate("luaB_xpcall")),
        new LuaAuxLib.luaL_Reg(null, null)
    ];
    //
    // ** {======================================================
    // ** Coroutine library
    // ** =======================================================
    //
    LuaBaseLib.CO_RUN = 0; // running
    LuaBaseLib.CO_SUS = 1; // suspended
    LuaBaseLib.CO_NOR = 2; // 'normal' (it resumed another coroutine)
    LuaBaseLib.CO_DEAD = 3;
    const statnames = ["running", "suspended", "normal", "dead"];
    function costatus(L, co) {
        if (L === co) {
            return LuaBaseLib.CO_RUN;
        }
        switch (LuaAPI.lua_status(co)) {
            case Lua.LUA_YIELD: {
                return LuaBaseLib.CO_SUS;
            }
            case 0: {
                const ar = new Lua.lua_Debug();
                if (LuaDebug.lua_getstack(co, 0, ar) > 0) { // does it have frames?
                    return LuaBaseLib.CO_NOR; // it is running
                }
                else if (LuaAPI.lua_gettop(co) === 0) {
                    return LuaBaseLib.CO_DEAD;
                }
                else {
                    return LuaBaseLib.CO_SUS; // initial state
                }
            }
            default: { // some error occured
                return LuaBaseLib.CO_DEAD;
            }
        }
    }
    function luaB_costatus(L) {
        const co = LuaAPI.lua_tothread(L, 1);
        LuaAuxLib.luaL_argcheck(L, co !== null, 1, "coroutine expected");
        LuaAPI.lua_pushstring(L, CLib.CharPtr.toCharPtr(statnames[costatus(L, co)]));
        return 1;
    }
    function auxresume(L, co, narg) {
        let status = costatus(L, co);
        if (LuaAPI.lua_checkstack(co, narg) === 0) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("too many arguments to resume"));
        }
        if (status !== LuaBaseLib.CO_SUS) {
            LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("cannot resume %s coroutine"), statnames[status]);
            return -1; // error flag
        }
        LuaAPI.lua_xmove(L, co, narg);
        LuaAPI.lua_setlevel(L, co);
        status = LuaDo.lua_resume(co, narg);
        if (status === 0 || status === Lua.LUA_YIELD) {
            const nres = LuaAPI.lua_gettop(co);
            if (LuaAPI.lua_checkstack(L, nres + 1) === 0) {
                LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("too many results to resume"));
            }
            LuaAPI.lua_xmove(co, L, nres); // move yielded values
            return nres;
        }
        else {
            LuaAPI.lua_xmove(co, L, 1); // move error message
            return -1; // error flag
        }
    }
    function luaB_coresume(L) {
        const co = LuaAPI.lua_tothread(L, 1);
        let r;
        LuaAuxLib.luaL_argcheck(L, co !== null, 1, "coroutine expected");
        r = auxresume(L, co, LuaAPI.lua_gettop(L) - 1);
        if (r < 0) {
            LuaAPI.lua_pushboolean(L, 0);
            LuaAPI.lua_insert(L, -2);
            return 2; // return false + error message
        }
        else {
            LuaAPI.lua_pushboolean(L, 1);
            LuaAPI.lua_insert(L, -(r + 1));
            return r + 1; // return true + `resume' returns
        }
    }
    function luaB_auxwrap(L) {
        const co = LuaAPI.lua_tothread(L, Lua.lua_upvalueindex(1));
        const r = auxresume(L, co, LuaAPI.lua_gettop(L));
        if (r < 0) {
            if (LuaAPI.lua_isstring(L, -1) !== 0) {
                // error object is a string?
                LuaAuxLib.luaL_where(L, 1); // add extra info
                LuaAPI.lua_insert(L, -2);
                LuaAPI.lua_concat(L, 2);
            }
            LuaAPI.lua_error(L); // propagate error
        }
        return r;
    }
    function luaB_cocreate(L) {
        const NL = LuaAPI.lua_newthread(L);
        LuaAuxLib.luaL_argcheck(L, Lua.lua_isfunction(L, 1) && !LuaAPI.lua_iscfunction(L, 1), 1, "Lua function expected");
        LuaAPI.lua_pushvalue(L, 1); // move function to top
        LuaAPI.lua_xmove(L, NL, 1); // move function from L to NL
        return 1;
    }
    function luaB_cowrap(L) {
        luaB_cocreate(L);
        LuaAPI.lua_pushcclosure(L, new LuaBaseLib_delegate("luaB_auxwrap"), 1);
        return 1;
    }
    function luaB_yield(L) {
        return LuaDo.lua_yield(L, LuaAPI.lua_gettop(L));
    }
    function luaB_corunning(L) {
        if (LuaAPI.lua_pushthread(L) !== 0) {
            LuaAPI.lua_pushnil(L); // main thread is not a coroutine
        }
        return 1;
    }
    LuaBaseLib.co_funcs = [
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("create"), new LuaBaseLib_delegate("luaB_cocreate")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("resume"), new LuaBaseLib_delegate("luaB_coresume")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("running"), new LuaBaseLib_delegate("luaB_corunning")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("status"), new LuaBaseLib_delegate("luaB_costatus")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("wrap"), new LuaBaseLib_delegate("luaB_cowrap")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("yield"), new LuaBaseLib_delegate("luaB_yield")),
        new LuaAuxLib.luaL_Reg(null, null)
    ];
    // }======================================================
    function auxopen(L, name, f, u) {
        Lua.lua_pushcfunction(L, u);
        LuaAPI.lua_pushcclosure(L, f, 1);
        LuaAPI.lua_setfield(L, -2, name);
    }
    function base_open(L) {
        // set global _G
        LuaAPI.lua_pushvalue(L, Lua.LUA_GLOBALSINDEX);
        Lua.lua_setglobal(L, CLib.CharPtr.toCharPtr("_G"));
        // open lib into global table
        LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr("_G"), LuaBaseLib.base_funcs);
        Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr(Lua.LUA_VERSION));
        Lua.lua_setglobal(L, CLib.CharPtr.toCharPtr("_VERSION")); // set global _VERSION
        // `ipairs' and `pairs' need auxliliary functions as upvalues
        auxopen(L, CLib.CharPtr.toCharPtr("ipairs"), new LuaBaseLib_delegate("luaB_ipairs"), new LuaBaseLib_delegate("ipairsaux"));
        auxopen(L, CLib.CharPtr.toCharPtr("pairs"), new LuaBaseLib_delegate("luaB_pairs"), new LuaBaseLib_delegate("luaB_next"));
        // `newproxy' needs a weaktable as upvalue
        LuaAPI.lua_createtable(L, 0, 1); // new table `w'
        LuaAPI.lua_pushvalue(L, -1); // `w' will be its own metatable
        LuaAPI.lua_setmetatable(L, -2);
        Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("kv"));
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("__mode")); // metatable(w).__mode = "kv"
        LuaAPI.lua_pushcclosure(L, new LuaBaseLib_delegate("luaB_newproxy"), 1);
        Lua.lua_setglobal(L, CLib.CharPtr.toCharPtr("newproxy")); // set global `newproxy'
    }
    function luaopen_base(L) {
        base_open(L);
        LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_COLIBNAME), LuaBaseLib.co_funcs);
        return 2;
    }
    LuaBaseLib.luaopen_base = luaopen_base;
})(LuaBaseLib || (LuaBaseLib = {}));
// Java LuaStrLib.java
//
// ** $Id: lstrlib.c,v 1.132.1.4 2008/07/11 17:27:21 roberto Exp $
// ** Standard library for string operations and pattern-matching
// ** See Copyright Notice in lua.h
var LuaStrLib;
(function (LuaStrLib) {
    function str_len(L) {
        const l = Conv.newInts(1); //uint
        LuaAuxLib.luaL_checklstring(L, 1, l); //out
        LuaAPI.lua_pushinteger(L, l[0]); //(int)
        return 1;
    }
    LuaStrLib.str_len = str_len;
    function posrelat(pos, len) {
        // relative string position: negative means back from end
        if (pos < 0) {
            pos += Conv.toInt(len) + 1; //ptrdiff_t - Int32
        }
        return (pos >= 0) ? pos : 0;
    }
    function str_sub(L) {
        const l = Conv.newInts(1); //uint
        const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
        let start = posrelat(LuaAuxLib.luaL_checkinteger(L, 2), l[0]); //ptrdiff_t - Int32
        let end = posrelat(LuaAuxLib.luaL_optinteger(L, 3, -1), l[0]); //ptrdiff_t - Int32
        if (start < 1) {
            start = 1;
        }
        if (end > Conv.toInt(l[0])) { //ptrdiff_t - Int32
            end = Conv.toInt(l[0]); //ptrdiff_t - Int32
        }
        if (start <= end) {
            LuaAPI.lua_pushlstring(L, CLib.CharPtr.plus(s, start - 1), (end - start + 1)); //(uint)
        }
        else {
            Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr(""));
        }
        return 1;
    }
    LuaStrLib.str_sub = str_sub;
    function str_reverse(L) {
        const l = Conv.newInts(1); //uint
        const b = new LuaAuxLib.luaL_Buffer();
        const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
        LuaAuxLib.luaL_buffinit(L, b);
        while ((l[0]--) !== 0) {
            LuaAuxLib.luaL_addchar(b, s.get(l[0]));
        }
        LuaAuxLib.luaL_pushresult(b);
        return 1;
    }
    LuaStrLib.str_reverse = str_reverse;
    function str_lower(L) {
        const l = Conv.newInts(1); //uint
        let i; //uint
        const b = new LuaAuxLib.luaL_Buffer();
        const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
        LuaAuxLib.luaL_buffinit(L, b);
        for (i = 0; i < l[0]; i++) {
            LuaAuxLib.luaL_addchar(b, CLib.tolower(s.get(i)));
        }
        LuaAuxLib.luaL_pushresult(b);
        return 1;
    }
    LuaStrLib.str_lower = str_lower;
    function str_upper(L) {
        const l = Conv.newInts(1); //uint
        let i; //uint
        const b = new LuaAuxLib.luaL_Buffer();
        const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
        LuaAuxLib.luaL_buffinit(L, b);
        for (i = 0; i < l[0]; i++) {
            LuaAuxLib.luaL_addchar(b, CLib.toupper(s.get(i)));
        }
        LuaAuxLib.luaL_pushresult(b);
        return 1;
    }
    LuaStrLib.str_upper = str_upper;
    function str_rep(L) {
        const l = Conv.newInts(1); //uint
        const b = new LuaAuxLib.luaL_Buffer();
        const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
        let n = LuaAuxLib.luaL_checkint(L, 2);
        LuaAuxLib.luaL_buffinit(L, b);
        while (n-- > 0) {
            LuaAuxLib.luaL_addlstring(b, s, l[0]);
        }
        LuaAuxLib.luaL_pushresult(b);
        return 1;
    }
    LuaStrLib.str_rep = str_rep;
    function str_byte(L) {
        const l = Conv.newInts(1); //uint
        const s = LuaAuxLib.luaL_checklstring(L, 1, l); //out
        let posi = posrelat(LuaAuxLib.luaL_optinteger(L, 2, 1), l[0]); //ptrdiff_t - Int32
        let pose = posrelat(LuaAuxLib.luaL_optinteger(L, 3, posi), l[0]); //ptrdiff_t - Int32
        let n, i;
        if (posi <= 0) {
            posi = 1;
        }
        if (Conv.toInt(pose) > l[0]) { //uint
            pose = Conv.toInt(l[0]);
        }
        if (posi > pose) {
            return 0; // empty interval; return no values
        }
        n = Conv.toInt(pose - posi + 1);
        if (posi + n <= pose) { // overflow?
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("string slice too long"));
        }
        LuaAuxLib.luaL_checkstack(L, n, CLib.CharPtr.toCharPtr("string slice too long"));
        for (i = 0; i < n; i++) {
            LuaAPI.lua_pushinteger(L, s.get(posi + i - 1) & 0xff);
        }
        return n;
    }
    LuaStrLib.str_byte = str_byte;
    function str_char(L) {
        const n = LuaAPI.lua_gettop(L); // number of arguments
        let i;
        const b = new LuaAuxLib.luaL_Buffer();
        LuaAuxLib.luaL_buffinit(L, b);
        for (i = 1; i <= n; i++) {
            const c = LuaAuxLib.luaL_checkint(L, i);
            LuaAuxLib.luaL_argcheck(L, 0 <= c && c <= 255, i, "invalid value");
            LuaAuxLib.luaL_addchar(b, Conv.toChar(c));
        }
        LuaAuxLib.luaL_pushresult(b);
        return 1;
    }
    LuaStrLib.str_char = str_char;
    function writer(L, b, size, B, t) {
        // `b` is already the CharPtr holding `size` bytes to append.
        LuaAuxLib.luaL_addlstring(B, b, size);
        return 0;
    }
    class writer_delegate {
        exec(L, p, sz, ud) {
            return writer(L, p, sz, ud, new ClassType(ClassType.TYPE_CHARPTR));
        }
    }
    LuaStrLib.writer_delegate = writer_delegate;
    function str_dump(L) {
        const b = new LuaAuxLib.luaL_Buffer();
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TFUNCTION);
        LuaAPI.lua_settop(L, 1);
        LuaAuxLib.luaL_buffinit(L, b);
        if (LuaAPI.lua_dump(L, new writer_delegate(), b) !== 0) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("unable to dump given function"));
        }
        LuaAuxLib.luaL_pushresult(b);
        return 1;
    }
    LuaStrLib.str_dump = str_dump;
    //
    //		 ** {======================================================
    //		 ** PATTERN MATCHING
    //		 ** =======================================================
    //
    LuaStrLib.CAP_UNFINISHED = (-1);
    LuaStrLib.CAP_POSITION = (-2);
    class capture_ {
        constructor() {
            this.init = null;
            this.len = 0;
        }
    }
    LuaStrLib.capture_ = capture_;
    class MatchState {
        constructor() {
            this.src_init = null; /* init of source string */
            this.src_end = null; /* end (`\0') of source string */
            this.L = null;
            this.level = 0; /* total number of captures (finished or unfinished) */
            this.capture = Conv.newArray(LuaConf.LUA_MAXCAPTURES, null);
            for (let i = 0; i < LuaConf.LUA_MAXCAPTURES; i++) {
                this.capture[i] = new capture_();
            }
        }
    }
    LuaStrLib.MatchState = MatchState;
    LuaStrLib.L_ESC = 37; // '%'
    LuaStrLib.SPECIALS = "^$*+?.([%-";
    function check_capture(ms, l) {
        l -= 49; // '1'
        if (l < 0 || l >= ms.level || ms.capture[l].len === LuaStrLib.CAP_UNFINISHED) {
            return LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("invalid capture index"));
        }
        return l;
    }
    function capture_to_close(ms) {
        let level = ms.level;
        for (level--; level >= 0; level--) {
            if (ms.capture[level].len === LuaStrLib.CAP_UNFINISHED) {
                return level;
            }
        }
        return LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("invalid pattern capture"));
    }
    function classend(ms, p) {
        p = new CLib.CharPtr(p);
        let c = p.get(0);
        p = p.next();
        switch (c) {
            case LuaStrLib.L_ESC: {
                if (p.get(0) === 0) {
                    LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("malformed pattern (ends with " + LuaConf.LUA_QL("%%") + ")"));
                }
                return CLib.CharPtr.plus(p, 1);
            }
            case 91: { // '['
                if (p.get(0) === 94) { // '^'
                    p = p.next();
                }
                do {
                    // look for a `]'
                    if (p.get(0) === 0) {
                        LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("malformed pattern (missing " + LuaConf.LUA_QL("]") + ")"));
                    }
                    c = p.get(0);
                    p = p.next();
                    if (c === LuaStrLib.L_ESC && p.get(0) !== 0) {
                        p = p.next(); // skip escapes (e.g. `%]')
                    }
                } while (p.get(0) !== 93); // ']'
                return CLib.CharPtr.plus(p, 1);
            }
            default: {
                return p;
            }
        }
    }
    function match_class(c, cl) {
        let res;
        switch (CLib.tolower(cl)) {
            case 97: { // 'a'
                res = CLib.isalpha(c);
                break;
            }
            case 99: { // 'c'
                res = CLib.iscntrl(c);
                break;
            }
            case 100: { // 'd'
                res = CLib.isdigit(c);
                break;
            }
            case 108: { // 'l'
                res = CLib.islower(c);
                break;
            }
            case 112: { // 'p'
                res = CLib.ispunct(c);
                break;
            }
            case 115: { // 's'
                res = CLib.isspace(c);
                break;
            }
            case 117: { // 'u'
                res = CLib.isupper(c);
                break;
            }
            case 119: { // 'w'
                res = CLib.isalnum(c);
                break;
            }
            case 120: { // 'x'
                res = CLib.isxdigit(Conv.toChar(c));
                break;
            }
            case 122: { // 'z'
                res = (c === 0);
                break;
            }
            default: {
                return (cl === c) ? 1 : 0;
            }
        }
        return (CLib.islower(cl) ? (res ? 1 : 0) : ((!res) ? 1 : 0));
    }
    function matchbracketclass(c, p, ec) {
        let sig = 1;
        if (p.get(1) === 94) { // '^'
            sig = 0;
            p = p.next(); // skip the `^'
        }
        while (CLib.CharPtr.lessThan((p = p.next()), ec)) {
            if (CLib.CharPtr.isEqualChar(p, LuaStrLib.L_ESC)) {
                p = p.next();
                if (match_class(c, Conv.toUByte(p.get(0))) !== 0) {
                    return sig;
                }
            }
            else if ((p.get(1) === 45) && (CLib.CharPtr.lessThan(CLib.CharPtr.plus(p, 2), ec))) { // '-'
                p = CLib.CharPtr.plus(p, 2);
                if (Conv.toUByte(p.get(-2)) <= c && (c <= Conv.toUByte(p.get(0)))) {
                    return sig;
                }
            }
            else if (Conv.toUByte(p.get(0)) === c) {
                return sig;
            }
        }
        return (sig === 0) ? 1 : 0;
    }
    function singlematch(c, p, ep) {
        switch (p.get(0)) {
            case 46: { // '.'
                return 1; // matches any char
            }
            case LuaStrLib.L_ESC: {
                return match_class(c, Conv.toUByte(p.get(1)));
            }
            case 91: { // '['
                return matchbracketclass(c, p, CLib.CharPtr.minus(ep, 1));
            }
            default: {
                return (Conv.toUByte(p.get(0)) === c) ? 1 : 0;
            }
        }
    }
    function matchbalance(ms, s, p) {
        if ((p.get(0) === 0) || (p.get(1) === 0)) {
            LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("unbalanced pattern"));
        }
        if (s.get(0) !== p.get(0)) {
            return null;
        }
        else {
            const b = p.get(0);
            const e = p.get(1);
            let cont = 1;
            while (CLib.CharPtr.lessThan((s = s.next()), ms.src_end)) {
                if (s.get(0) === e) {
                    if (--cont === 0) {
                        return CLib.CharPtr.plus(s, 1);
                    }
                }
                else if (s.get(0) === b) {
                    cont++;
                }
            }
        }
        return null; // string ends out of balance
    }
    function max_expand(ms, s, p, ep) {
        let i = 0; // counts maximum expand for item - ptrdiff_t - Int32
        while ((CLib.CharPtr.lessThan(CLib.CharPtr.plus(s, i), ms.src_end)) && (singlematch(Conv.toUByte(s.get(i)), p, ep) !== 0)) {
            i++;
        }
        // keeps trying to match with the maximum repetitions
        while (i >= 0) {
            const res = match(ms, CLib.CharPtr.plus(s, i), CLib.CharPtr.plus(ep, 1));
            if (CLib.CharPtr.isNotEqual(res, null)) {
                return res;
            }
            i--; // else didn't match; reduce 1 repetition to try again
        }
        return null;
    }
    function min_expand(ms, s, p, ep) {
        for (;;) {
            const res = match(ms, s, CLib.CharPtr.plus(ep, 1));
            if (CLib.CharPtr.isNotEqual(res, null)) {
                return res;
            }
            else if ((CLib.CharPtr.lessThan(s, ms.src_end)) && (singlematch(Conv.toUByte(s.get(0)), p, ep) !== 0)) {
                s = s.next(); // try with one more repetition
            }
            else {
                return null;
            }
        }
    }
    function start_capture(ms, s, p, what) {
        let res;
        const level = ms.level;
        if (level >= LuaConf.LUA_MAXCAPTURES) {
            LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("too many captures"));
        }
        ms.capture[level].init = s;
        ms.capture[level].len = what;
        ms.level = level + 1;
        if (CLib.CharPtr.isEqual((res = match(ms, s, p)), null)) { // match failed?
            ms.level--; // undo capture
        }
        return res;
    }
    function end_capture(ms, s, p) {
        const l = capture_to_close(ms);
        let res;
        ms.capture[l].len = CLib.CharPtr.minus(s, ms.capture[l].init); // close capture
        if (CLib.CharPtr.isEqual((res = match(ms, s, p)), null)) { // match failed?
            ms.capture[l].len = LuaStrLib.CAP_UNFINISHED; // undo capture
        }
        return res;
    }
    function match_capture(ms, s, l) {
        let len; //uint
        l = check_capture(ms, l);
        len = ms.capture[l].len; //(uint)
        if (Conv.toInt(CLib.CharPtr.minus(ms.src_end, s)) >= len && CLib.memcmp(ms.capture[l].init, s, len) === 0) { //uint
            return CLib.CharPtr.plus(s, len);
        }
        else {
            return null;
        }
    }
    function match(ms, s, p) {
        s = new CLib.CharPtr(s);
        p = new CLib.CharPtr(p);
        //init: /* using goto's to optimize tail recursion */
        while (true) {
            let init = false;
            switch (p.get(0)) {
                case 40: { // '('
                    // start capture
                    if (p.get(1) === 41) { // ')', position capture?
                        return start_capture(ms, s, CLib.CharPtr.plus(p, 2), LuaStrLib.CAP_POSITION);
                    }
                    else {
                        return start_capture(ms, s, CLib.CharPtr.plus(p, 1), LuaStrLib.CAP_UNFINISHED);
                    }
                }
                case 41: { // ')'
                    // end capture
                    return end_capture(ms, s, CLib.CharPtr.plus(p, 1));
                }
                case LuaStrLib.L_ESC: {
                    let init2 = false;
                    switch (p.get(1)) {
                        case 98: { // 'b'
                            // balanced string?
                            s = matchbalance(ms, s, CLib.CharPtr.plus(p, 2));
                            if (CLib.CharPtr.isEqual(s, null)) {
                                return null;
                            }
                            p = CLib.CharPtr.plus(p, 4);
                            //goto init;  /* else return match(ms, s, p+4); */
                            init2 = true;
                            break;
                        }
                        case 102: { // 'f'
                            // frontier?
                            let ep;
                            let previous;
                            p = CLib.CharPtr.plus(p, 2);
                            if (p.get(0) !== 91) { // '['
                                LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("missing " + LuaConf.LUA_QL("[") + " after " + LuaConf.LUA_QL("%%f") + " in pattern"));
                            }
                            ep = classend(ms, p); // points to what is next
                            previous = (CLib.CharPtr.isEqual(s, ms.src_init)) ? 0 : s.get(-1);
                            if ((matchbracketclass(Conv.toUByte(previous), p, CLib.CharPtr.minus(ep, 1)) !== 0) || (matchbracketclass(Conv.toUByte(s.get(0)), p, CLib.CharPtr.minus(ep, 1)) === 0)) {
                                return null;
                            }
                            p = ep;
                            //goto init;  /* else return match(ms, s, ep); */
                            init2 = true;
                            break;
                        }
                        default: {
                            if (CLib.isdigit(Conv.toUByte(p.get(1)))) {
                                // capture results (%0-%9)?
                                s = match_capture(ms, s, Conv.toUByte(p.get(1)));
                                if (CLib.CharPtr.isEqual(s, null)) {
                                    return null;
                                }
                                p = CLib.CharPtr.plus(p, 2);
                                //goto init;
                                // else return match(ms, s, p+2)
                                init2 = true;
                                break;
                            }
                            //goto dflt;
                            // case default
                            if (true) {
                                //------------------dflt start--------------
                                // it is a pattern item
                                const ep = classend(ms, p); // points to what is next
                                const m = (CLib.CharPtr.lessThan(s, ms.src_end)) && (singlematch(Conv.toUByte(s.get(0)), p, ep) !== 0) ? 1 : 0;
                                let init3 = false;
                                switch (ep.get(0)) {
                                    case 63: { // '?'
                                        // optional
                                        let res;
                                        if ((m !== 0) && CLib.CharPtr.isNotEqual((res = match(ms, CLib.CharPtr.plus(s, 1), CLib.CharPtr.plus(ep, 1))), null)) {
                                            return res;
                                        }
                                        p = CLib.CharPtr.plus(ep, 1);
                                        //goto init;  /* else return match(ms, s, ep+1); */
                                        init3 = true;
                                        break;
                                    }
                                    case 42: { // '*'
                                        // 0 or more repetitions
                                        return max_expand(ms, s, p, ep);
                                    }
                                    case 43: { // '+'
                                        // 1 or more repetitions
                                        return ((m !== 0) ? max_expand(ms, CLib.CharPtr.plus(s, 1), p, ep) : null);
                                    }
                                    case 45: { // '-'
                                        // 0 or more repetitions (minimum)
                                        return min_expand(ms, s, p, ep);
                                    }
                                    default: {
                                        if (m === 0) {
                                            return null;
                                        }
                                        s = s.next();
                                        p = ep;
                                        //goto init;  /* else return match(ms, s+1, ep); */
                                        init3 = true;
                                        break;
                                    }
                                }
                                if (init3 === true) {
                                    init2 = true;
                                    break;
                                }
                                else {
                                    break;
                                }
                                //------------------dflt end--------------
                            }
                        }
                    }
                    if (init2 === true) {
                        init = true;
                        break;
                    }
                    else {
                        break;
                    }
                }
                case 0: { // '\0'
                    // end of pattern
                    return s; // match succeeded
                }
                case 36: { // '$'
                    if (p.get(1) === 0) { // is the `$' the last char in pattern?
                        return (CLib.CharPtr.isEqual(s, ms.src_end)) ? s : null; // check end of string
                    }
                    else {
                        //goto dflt;
                        //------------------dflt start--------------
                        // it is a pattern item
                        const ep = classend(ms, p); // points to what is next
                        const m = (CLib.CharPtr.lessThan(s, ms.src_end)) && (singlematch(Conv.toUByte(s.get(0)), p, ep) !== 0) ? 1 : 0;
                        let init2 = false;
                        switch (ep.get(0)) {
                            case 63: { // '?'
                                // optional
                                let res;
                                if ((m !== 0) && CLib.CharPtr.isNotEqual((res = match(ms, CLib.CharPtr.plus(s, 1), CLib.CharPtr.plus(ep, 1))), null)) {
                                    return res;
                                }
                                p = CLib.CharPtr.plus(ep, 1);
                                //goto init;  /* else return match(ms, s, ep+1); */
                                init2 = true;
                                break;
                            }
                            case 42: { // '*'
                                // 0 or more repetitions
                                return max_expand(ms, s, p, ep);
                            }
                            case 43: { // '+'
                                // 1 or more repetitions
                                return ((m !== 0) ? max_expand(ms, CLib.CharPtr.plus(s, 1), p, ep) : null);
                            }
                            case 45: { // '-'
                                // 0 or more repetitions (minimum)
                                return min_expand(ms, s, p, ep);
                            }
                            default: {
                                if (m === 0) {
                                    return null;
                                }
                                s = s.next();
                                p = ep;
                                //goto init;
                                // else return match(ms, s+1, ep);
                                init2 = true;
                                break;
                            }
                        }
                        if (init2 === true) {
                            init = true;
                            break;
                        }
                        else {
                            break;
                        }
                        //------------------dflt end--------------
                    }
                }
                default: {
                    //dflt:
                    // it is a pattern item
                    const ep = classend(ms, p); // points to what is next
                    const m = (CLib.CharPtr.lessThan(s, ms.src_end)) && (singlematch(Conv.toUByte(s.get(0)), p, ep) !== 0) ? 1 : 0;
                    let init2 = false;
                    switch (ep.get(0)) {
                        case 63: { // '?'
                            // optional
                            let res;
                            if ((m !== 0) && CLib.CharPtr.isNotEqual((res = match(ms, CLib.CharPtr.plus(s, 1), CLib.CharPtr.plus(ep, 1))), null)) {
                                return res;
                            }
                            p = CLib.CharPtr.plus(ep, 1);
                            //goto init;  /* else return match(ms, s, ep+1); */
                            init2 = true;
                            break;
                        }
                        case 42: { // '*'
                            // 0 or more repetitions
                            return max_expand(ms, s, p, ep);
                        }
                        case 43: { // '+'
                            // 1 or more repetitions
                            return ((m !== 0) ? max_expand(ms, CLib.CharPtr.plus(s, 1), p, ep) : null);
                        }
                        case 45: { // '-'
                            // 0 or more repetitions (minimum)
                            return min_expand(ms, s, p, ep);
                        }
                        default: {
                            if (m === 0) {
                                return null;
                            }
                            s = s.next();
                            p = ep;
                            //goto init;  /* else return match(ms, s+1, ep); */
                            init2 = true;
                            break;
                        }
                    }
                    if (init2 === true) {
                        init = true;
                        break;
                    }
                    else {
                        break;
                    }
                }
            }
            if (init === true) {
                continue;
            }
            else {
                break;
            }
        }
        return null; //FIXME:unreachable
    }
    function lmemfind(s1, l1, s2, l2) {
        if (l2 === 0) {
            return s1; // empty strings are everywhere
        }
        else if (l2 > l1) {
            return null; // avoids a negative `l1'
        }
        else {
            let init; // to search for a `*s2' inside `s1'
            l2--; // 1st char will be checked by `memchr'
            l1 = l1 - l2; // `s2' cannot be found after that
            while (l1 > 0 && CLib.CharPtr.isNotEqual((init = CLib.memchr(s1, s2.get(0), l1)), null)) {
                init = init.next(); // 1st char is already checked
                if (CLib.memcmp(init, CLib.CharPtr.plus(s2, 1), l2) === 0) {
                    return CLib.CharPtr.minus(init, 1);
                }
                else {
                    // correct `l1' and `s1' to try again
                    l1 -= Conv.toInt(CLib.CharPtr.minus(init, s1)); //uint
                    s1 = init;
                }
            }
            return null; // not found
        }
    }
    function push_onecapture(ms, i, s, e) {
        if (i >= ms.level) {
            if (i === 0) { // ms.level == 0, too
                LuaAPI.lua_pushlstring(ms.L, s, CLib.CharPtr.minus(e, s)); // add whole match - (uint)
            }
            else {
                LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("invalid capture index"));
            }
        }
        else {
            const l = ms.capture[i].len; //ptrdiff_t - Int32
            if (l === LuaStrLib.CAP_UNFINISHED) {
                LuaAuxLib.luaL_error(ms.L, CLib.CharPtr.toCharPtr("unfinished capture"));
            }
            if (l === LuaStrLib.CAP_POSITION) {
                LuaAPI.lua_pushinteger(ms.L, CLib.CharPtr.minus(ms.capture[i].init, ms.src_init) + 1);
            }
            else {
                LuaAPI.lua_pushlstring(ms.L, ms.capture[i].init, l); //(uint)
            }
        }
    }
    function push_captures(ms, s, e) {
        let i;
        const nlevels = ((ms.level === 0) && (CLib.CharPtr.isNotEqual(s, null))) ? 1 : ms.level;
        LuaAuxLib.luaL_checkstack(ms.L, nlevels, CLib.CharPtr.toCharPtr("too many captures"));
        for (i = 0; i < nlevels; i++) {
            push_onecapture(ms, i, s, e);
        }
        return nlevels; // number of strings pushed
    }
    function str_find_aux(L, find) {
        const l1 = Conv.newInts(1); //uint
        const l2 = Conv.newInts(1); //uint
        const s = LuaAuxLib.luaL_checklstring(L, 1, l1); //out
        let p = LuaAuxLib.luaL_checklstring(L, 2, l2); //out
        let init = posrelat(LuaAuxLib.luaL_optinteger(L, 3, 1), l1[0]) - 1; //ptrdiff_t - Int32
        if (init < 0) {
            init = 0;
        }
        else if (Conv.toInt(init) > l1[0]) { //uint
            init = Conv.toInt(l1[0]); //ptrdiff_t - Int32
        }
        if ((find !== 0) && ((LuaAPI.lua_toboolean(L, 4) !== 0) || CLib.CharPtr.isEqual(CLib.strpbrk(p, CLib.CharPtr.toCharPtr(LuaStrLib.SPECIALS)), null))) { // explicit request?
            // or no special characters?
            // do a plain search
            const s2 = lmemfind(CLib.CharPtr.plus(s, init), Conv.toInt(l1[0] - init), p, Conv.toInt(l2[0])); //uint - uint
            if (CLib.CharPtr.isNotEqual(s2, null)) {
                LuaAPI.lua_pushinteger(L, CLib.CharPtr.minus(s2, s) + 1);
                LuaAPI.lua_pushinteger(L, Conv.toInt(CLib.CharPtr.minus(s2, s) + l2[0]));
                return 2;
            }
        }
        else {
            const ms = new MatchState();
            let anchor = 0;
            if (p.get(0) === 94) { // '^'
                p = p.next();
                anchor = 1;
            }
            let s1 = CLib.CharPtr.plus(s, init);
            ms.L = L;
            ms.src_init = s;
            ms.src_end = CLib.CharPtr.plus(s, l1[0]);
            do {
                let res;
                ms.level = 0;
                if (CLib.CharPtr.isNotEqual((res = match(ms, s1, p)), null)) {
                    if (find !== 0) {
                        LuaAPI.lua_pushinteger(L, CLib.CharPtr.minus(s1, s) + 1); // start
                        LuaAPI.lua_pushinteger(L, CLib.CharPtr.minus(res, s)); // end
                        return push_captures(ms, null, null) + 2;
                    }
                    else {
                        return push_captures(ms, s1, res);
                    }
                }
            } while ((CLib.CharPtr.lessEqual((s1 = s1.next()), ms.src_end)) && (anchor === 0));
        }
        LuaAPI.lua_pushnil(L); // not found
        return 1;
    }
    function str_find(L) {
        return str_find_aux(L, 1);
    }
    LuaStrLib.str_find = str_find;
    function str_match(L) {
        return str_find_aux(L, 0);
    }
    LuaStrLib.str_match = str_match;
    function gmatch_aux(L) {
        const ms = new MatchState();
        const ls = Conv.newInts(1); //uint
        const s = LuaAPI.lua_tolstring(L, Lua.lua_upvalueindex(1), ls); //out
        const p = Lua.lua_tostring(L, Lua.lua_upvalueindex(2));
        let src;
        ms.L = L;
        ms.src_init = s;
        ms.src_end = CLib.CharPtr.plus(s, ls[0]);
        for (src = CLib.CharPtr.plus(s, LuaAPI.lua_tointeger(L, Lua.lua_upvalueindex(3))); CLib.CharPtr.lessEqual(src, ms.src_end); src = src.next()) { //(uint)
            let e;
            ms.level = 0;
            if (CLib.CharPtr.isNotEqual((e = match(ms, src, p)), null)) {
                let newstart = CLib.CharPtr.minus(e, s); //lua_Integer - Int32
                if (CLib.CharPtr.isEqual(e, src)) {
                    newstart++; // empty match? go at least one position
                }
                LuaAPI.lua_pushinteger(L, newstart);
                LuaAPI.lua_replace(L, Lua.lua_upvalueindex(3));
                return push_captures(ms, src, e);
            }
        }
        return 0; // not found
    }
    LuaStrLib.gmatch_aux = gmatch_aux;
    function gmatch(L) {
        LuaAuxLib.luaL_checkstring(L, 1);
        LuaAuxLib.luaL_checkstring(L, 2);
        LuaAPI.lua_settop(L, 2);
        LuaAPI.lua_pushinteger(L, 0);
        LuaAPI.lua_pushcclosure(L, new LuaStrLib_delegate("gmatch_aux"), 3);
        return 1;
    }
    LuaStrLib.gmatch = gmatch;
    function gfind_nodef(L) {
        return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("string.gfind") + " was renamed to " + LuaConf.LUA_QL("string.gmatch")));
    }
    LuaStrLib.gfind_nodef = gfind_nodef;
    function add_s(ms, b, s, e) {
        const l = Conv.newInts(1); //uint
        let i;
        const news = LuaAPI.lua_tolstring(ms.L, 3, l); //out
        for (i = 0; i < l[0]; i++) {
            if (news.get(i) !== LuaStrLib.L_ESC) {
                LuaAuxLib.luaL_addchar(b, news.get(i));
            }
            else {
                i++; // skip ESC
                if (!CLib.isdigit(Conv.toUByte(news.get(i)))) {
                    LuaAuxLib.luaL_addchar(b, news.get(i));
                }
                else if (news.get(i) === 48) { // '0'
                    LuaAuxLib.luaL_addlstring(b, s, CLib.CharPtr.minus(e, s)); //(uint)
                }
                else {
                    push_onecapture(ms, news.get(i) - 49, s, e); // '1'
                    LuaAuxLib.luaL_addvalue(b); // add capture to accumulated result
                }
            }
        }
    }
    function add_value(ms, b, s, e) {
        const L = ms.L;
        switch (LuaAPI.lua_type(L, 3)) {
            case Lua.LUA_TNUMBER:
            case Lua.LUA_TSTRING: {
                add_s(ms, b, s, e);
                return;
            }
            case Lua.LUA_TFUNCTION: {
                let n;
                LuaAPI.lua_pushvalue(L, 3);
                n = push_captures(ms, s, e);
                LuaAPI.lua_call(L, n, 1);
                break;
            }
            case Lua.LUA_TTABLE: {
                push_onecapture(ms, 0, s, e);
                LuaAPI.lua_gettable(L, 3);
                break;
            }
        }
        if (LuaAPI.lua_toboolean(L, -1) === 0) {
            // nil or false?
            Lua.lua_pop(L, 1);
            LuaAPI.lua_pushlstring(L, s, CLib.CharPtr.minus(e, s)); // keep original text - (uint)
        }
        else if (LuaAPI.lua_isstring(L, -1) === 0) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("invalid replacement value (a %s)"), LuaAuxLib.luaL_typename(L, -1));
        }
        LuaAuxLib.luaL_addvalue(b); // add result to accumulator
    }
    function str_gsub(L) {
        const srcl = Conv.newInts(1); //uint
        let src = LuaAuxLib.luaL_checklstring(L, 1, srcl); //out
        let p = LuaAuxLib.luaL_checkstring(L, 2);
        const tr = LuaAPI.lua_type(L, 3);
        const max_s = LuaAuxLib.luaL_optint(L, 4, Conv.toInt(srcl[0] + 1));
        let anchor = 0;
        if (p.get(0) === 94) { // '^'
            p = p.next();
            anchor = 1;
        }
        let n = 0;
        const ms = new MatchState();
        const b = new LuaAuxLib.luaL_Buffer();
        LuaAuxLib.luaL_argcheck(L, tr === Lua.LUA_TNUMBER || tr === Lua.LUA_TSTRING || tr === Lua.LUA_TFUNCTION || tr === Lua.LUA_TTABLE, 3, "string/function/table expected");
        LuaAuxLib.luaL_buffinit(L, b);
        ms.L = L;
        ms.src_init = src;
        ms.src_end = CLib.CharPtr.plus(src, srcl[0]);
        while (n < max_s) {
            let e;
            ms.level = 0;
            e = match(ms, src, p);
            if (CLib.CharPtr.isNotEqual(e, null)) {
                n++;
                add_value(ms, b, src, e);
            }
            if ((CLib.CharPtr.isNotEqual(e, null)) && CLib.CharPtr.greaterThan(e, src)) { // non empty match?
                src = e; // skip it
            }
            else if (CLib.CharPtr.lessThan(src, ms.src_end)) {
                const c = src.get(0);
                src = src.next();
                LuaAuxLib.luaL_addchar(b, c);
            }
            else {
                break;
            }
            if (anchor !== 0) {
                break;
            }
        }
        LuaAuxLib.luaL_addlstring(b, src, CLib.CharPtr.minus(ms.src_end, src)); //(uint)
        LuaAuxLib.luaL_pushresult(b);
        LuaAPI.lua_pushinteger(L, n); // number of substitutions
        return 2;
    }
    LuaStrLib.str_gsub = str_gsub;
    // }======================================================
    // maximum size of each formatted item (> len(format('%99.99f', -1e308)))
    LuaStrLib.MAX_ITEM = 512;
    // valid flags in a format specification
    LuaStrLib.FLAGS = "-+ #0";
    //
    //		 ** maximum size of each format specification (such as '%-099.99d')
    //		 ** (+10 accounts for %99.99x plus margin of error)
    //
    LuaStrLib.MAX_FORMAT = (LuaStrLib.FLAGS.length + 1) + (LuaConf.LUA_INTFRMLEN.length + 1) + 10;
    function addquoted(L, b, arg) {
        const l = Conv.newInts(1); //uint
        let s = LuaAuxLib.luaL_checklstring(L, arg, l); //out
        LuaAuxLib.luaL_addchar(b, 34); // '"'
        while ((l[0]--) !== 0) {
            switch (s.get(0)) {
                case 34: // '"'
                case 92: // '\\'
                case 10: { // '\n'
                    LuaAuxLib.luaL_addchar(b, 92); // '\\'
                    LuaAuxLib.luaL_addchar(b, s.get(0));
                    break;
                }
                case 13: { // '\r'
                    LuaAuxLib.luaL_addlstring(b, CLib.CharPtr.toCharPtr("\\r"), 2);
                    break;
                }
                case 0: {
                    LuaAuxLib.luaL_addlstring(b, CLib.CharPtr.toCharPtr("\\000"), 4);
                    break;
                }
                default: {
                    LuaAuxLib.luaL_addchar(b, s.get(0));
                    break;
                }
            }
            s = s.next();
        }
        LuaAuxLib.luaL_addchar(b, 34); // '"'
    }
    function scanformat(L, strfrmt, form) {
        let p = strfrmt;
        while (p.get(0) !== 0 && CLib.CharPtr.isNotEqual(CLib.strchr(CLib.CharPtr.toCharPtr(LuaStrLib.FLAGS), p.get(0)), null)) {
            p = p.next(); // skip flags
        }
        if (Conv.toInt(CLib.CharPtr.minus(p, strfrmt)) >= (LuaStrLib.FLAGS.length + 1)) { //uint
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("invalid format (repeated flags)"));
        }
        if (CLib.isdigit(Conv.toUByte(p.get(0)))) {
            p = p.next(); // skip width
        }
        if (CLib.isdigit(Conv.toUByte(p.get(0)))) {
            p = p.next(); // (2 digits at most)
        }
        if (p.get(0) === 46) { // '.'
            p = p.next();
            if (CLib.isdigit(Conv.toUByte(p.get(0)))) {
                p = p.next(); // skip precision
            }
            if (CLib.isdigit(Conv.toUByte(p.get(0)))) {
                p = p.next(); // (2 digits at most)
            }
        }
        if (CLib.isdigit(Conv.toUByte(p.get(0)))) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("invalid format (width or precision too long)"));
        }
        form.set(0, 37); // '%'
        form = form.next();
        CLib.strncpy(form, strfrmt, CLib.CharPtr.minus(p, strfrmt) + 1);
        form = CLib.CharPtr.plus(form, CLib.CharPtr.minus(p, strfrmt) + 1);
        form.set(0, 0); // '\0'
        return p;
    }
    function addintlen(form) {
        const l = CLib.strlen(form); //(uint) - uint
        const spec = form.get(l - 1);
        CLib.strcpy(CLib.CharPtr.plus(form, l - 1), CLib.CharPtr.toCharPtr(LuaConf.LUA_INTFRMLEN));
        form.set(l + (LuaConf.LUA_INTFRMLEN.length + 1) - 2, spec);
        form.set(l + (LuaConf.LUA_INTFRMLEN.length + 1) - 1, 0);
    }
    function str_format(L) {
        let arg = 1;
        const sfl = Conv.newInts(1); //uint
        let strfrmt = LuaAuxLib.luaL_checklstring(L, arg, sfl); //out
        const strfrmt_end = CLib.CharPtr.plus(strfrmt, sfl[0]);
        const b = new LuaAuxLib.luaL_Buffer();
        LuaAuxLib.luaL_buffinit(L, b);
        while (CLib.CharPtr.lessThan(strfrmt, strfrmt_end)) {
            if (strfrmt.get(0) !== LuaStrLib.L_ESC) {
                LuaAuxLib.luaL_addchar(b, strfrmt.get(0));
                strfrmt = strfrmt.next();
            }
            else if (strfrmt.get(1) === LuaStrLib.L_ESC) {
                LuaAuxLib.luaL_addchar(b, strfrmt.get(0)); // %%
                strfrmt = CLib.CharPtr.plus(strfrmt, 2);
            }
            else {
                // format item
                strfrmt = strfrmt.next();
                const form = CLib.CharPtr.toCharPtr(Conv.newChars(LuaStrLib.MAX_FORMAT)); // to store the format (`%...')
                const buff = CLib.CharPtr.toCharPtr(Conv.newChars(LuaStrLib.MAX_ITEM)); // to store the formatted item
                arg++;
                strfrmt = scanformat(L, strfrmt, form);
                const ch = strfrmt.get(0);
                strfrmt = strfrmt.next();
                switch (ch) {
                    case 99: { // 'c'
                        CLib.sprintf(buff, form, Conv.toInt(LuaAuxLib.luaL_checknumber(L, arg)));
                        break;
                    }
                    case 100: // 'd'
                    case 105: { // 'i'
                        addintlen(form);
                        CLib.sprintf(buff, form, Conv.toLong(LuaAuxLib.luaL_checknumber(L, arg))); //LUA_INTFRM_T - Int64
                        break;
                    }
                    case 111: // 'o'
                    case 117: // 'u'
                    case 120: // 'x'
                    case 88: { // 'X'
                        addintlen(form);
                        CLib.sprintf(buff, form, Conv.toLong(LuaAuxLib.luaL_checknumber(L, arg))); //UNSIGNED_LUA_INTFRM_T - UInt64
                        break;
                    }
                    case 101: // 'e'
                    case 69: // 'E'
                    case 102: // 'f'
                    case 103: // 'g'
                    case 71: { // 'G'
                        CLib.sprintf(buff, form, LuaAuxLib.luaL_checknumber(L, arg));
                        break;
                    }
                    case 113: { // 'q'
                        addquoted(L, b, arg);
                        continue; // skip the 'addsize' at the end
                    }
                    case 115: { // 's'
                        const l = Conv.newInts(1); //uint
                        const s = LuaAuxLib.luaL_checklstring(L, arg, l); //out
                        if (CLib.CharPtr.isEqual(CLib.strchr(form, 46), null) && l[0] >= 100) {
                            //                                     no precision and string is too long to be formatted;
                            //									 keep original string
                            LuaAPI.lua_pushvalue(L, arg);
                            LuaAuxLib.luaL_addvalue(b);
                            continue; // skip the `addsize' at the end
                        }
                        else {
                            CLib.sprintf(buff, form, s);
                            break;
                        }
                    }
                    default: { // also treat cases `pnLlh'
                        return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("invalid option " + LuaConf.LUA_QL("%%%c") + " to " + LuaConf.LUA_QL("format")), strfrmt.get(-1));
                    }
                }
                LuaAuxLib.luaL_addlstring(b, buff, CLib.strlen(buff)); //(uint)
            }
        }
        LuaAuxLib.luaL_pushresult(b);
        return 1;
    }
    LuaStrLib.str_format = str_format;
    class LuaStrLib_delegate {
        constructor(name) {
            this.name = name;
        }
        exec(L) {
            if (this.name === "str_byte") {
                return LuaStrLib.str_byte(L);
            }
            else if (this.name === "str_char") {
                return LuaStrLib.str_char(L);
            }
            else if (this.name === "str_dump") {
                return LuaStrLib.str_dump(L);
            }
            else if (this.name === "str_find") {
                return LuaStrLib.str_find(L);
            }
            else if (this.name === "str_format") {
                return LuaStrLib.str_format(L);
            }
            else if (this.name === "gfind_nodef") {
                return LuaStrLib.gfind_nodef(L);
            }
            else if (this.name === "gmatch") {
                return LuaStrLib.gmatch(L);
            }
            else if (this.name === "str_gsub") {
                return LuaStrLib.str_gsub(L);
            }
            else if (this.name === "str_len") {
                return LuaStrLib.str_len(L);
            }
            else if (this.name === "str_lower") {
                return LuaStrLib.str_lower(L);
            }
            else if (this.name === "str_match") {
                return LuaStrLib.str_match(L);
            }
            else if (this.name === "str_rep") {
                return LuaStrLib.str_rep(L);
            }
            else if (this.name === "str_reverse") {
                return LuaStrLib.str_reverse(L);
            }
            else if (this.name === "str_sub") {
                return LuaStrLib.str_sub(L);
            }
            else if (this.name === "str_upper") {
                return LuaStrLib.str_upper(L);
            }
            else if (this.name === "gmatch_aux") {
                return LuaStrLib.gmatch_aux(L);
            }
            else {
                return 0;
            }
        }
    }
    LuaStrLib.LuaStrLib_delegate = LuaStrLib_delegate;
    const strlib = [
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("byte"), new LuaStrLib_delegate("str_byte")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("char"), new LuaStrLib_delegate("str_char")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("dump"), new LuaStrLib_delegate("str_dump")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("find"), new LuaStrLib_delegate("str_find")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("format"), new LuaStrLib_delegate("str_format")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("gfind"), new LuaStrLib_delegate("gfind_nodef")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("gmatch"), new LuaStrLib_delegate("gmatch")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("gsub"), new LuaStrLib_delegate("str_gsub")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("len"), new LuaStrLib_delegate("str_len")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("lower"), new LuaStrLib_delegate("str_lower")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("match"), new LuaStrLib_delegate("str_match")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("rep"), new LuaStrLib_delegate("str_rep")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("reverse"), new LuaStrLib_delegate("str_reverse")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("sub"), new LuaStrLib_delegate("str_sub")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("upper"), new LuaStrLib_delegate("str_upper")),
        new LuaAuxLib.luaL_Reg(null, null)
    ];
    function createmetatable(L) {
        LuaAPI.lua_createtable(L, 0, 1); // create metatable for strings
        Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("")); // dummy string
        LuaAPI.lua_pushvalue(L, -2);
        LuaAPI.lua_setmetatable(L, -2); // set string metatable
        Lua.lua_pop(L, 1); // pop dummy string
        LuaAPI.lua_pushvalue(L, -2); // string library...
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("__index")); //...is the __index metamethod
        Lua.lua_pop(L, 1); // pop metatable
    }
    //
    //		 ** Open string library
    //
    function luaopen_string(L) {
        LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_STRLIBNAME), strlib);
        ///#if LUA_COMPAT_GFIND
        LuaAPI.lua_getfield(L, -1, CLib.CharPtr.toCharPtr("gmatch"));
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("gfind"));
        ///#endif
        createmetatable(L);
        return 1;
    }
    LuaStrLib.luaopen_string = luaopen_string;
})(LuaStrLib || (LuaStrLib = {}));
// Java LuaTableLib.java
var LuaTableLib;
(function (LuaTableLib) {
    function aux_getn(L, n) {
        LuaAuxLib.luaL_checktype(L, n, Lua.LUA_TTABLE);
        return LuaAuxLib.luaL_getn(L, n);
    }
    function foreachi(L) {
        let i;
        const n = aux_getn(L, 1);
        LuaAuxLib.luaL_checktype(L, 2, Lua.LUA_TFUNCTION);
        for (i = 1; i <= n; i++) {
            LuaAPI.lua_pushvalue(L, 2); // function
            LuaAPI.lua_pushinteger(L, i); // 1st argument
            LuaAPI.lua_rawgeti(L, 1, i); // 2nd argument
            LuaAPI.lua_call(L, 2, 1);
            if (!Lua.lua_isnil(L, -1)) {
                return 1;
            }
            Lua.lua_pop(L, 1); // remove nil result
        }
        return 0;
    }
    function _foreach(L) {
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        LuaAuxLib.luaL_checktype(L, 2, Lua.LUA_TFUNCTION);
        LuaAPI.lua_pushnil(L); // first key
        while (LuaAPI.lua_next(L, 1) !== 0) {
            LuaAPI.lua_pushvalue(L, 2); // function
            LuaAPI.lua_pushvalue(L, -3); // key
            LuaAPI.lua_pushvalue(L, -3); // value
            LuaAPI.lua_call(L, 2, 1);
            if (!Lua.lua_isnil(L, -1)) {
                return 1;
            }
            Lua.lua_pop(L, 2); // remove value and result
        }
        return 0;
    }
    function maxn(L) {
        let max = 0;
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        LuaAPI.lua_pushnil(L); // first key
        while (LuaAPI.lua_next(L, 1) !== 0) {
            Lua.lua_pop(L, 1); // remove value
            if (LuaAPI.lua_type(L, -1) === Lua.LUA_TNUMBER) {
                const v = LuaAPI.lua_tonumber(L, -1);
                if (v > max) {
                    max = v;
                }
            }
        }
        LuaAPI.lua_pushnumber(L, max);
        return 1;
    }
    function getn(L) {
        LuaAPI.lua_pushinteger(L, aux_getn(L, 1));
        return 1;
    }
    function setn(L) {
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("setn").toString() + " is obsolete"));
        LuaAPI.lua_pushvalue(L, 1);
        return 1;
    }
    function tinsert(L) {
        let e = aux_getn(L, 1) + 1; // first empty element
        let pos; // where to insert new element
        switch (LuaAPI.lua_gettop(L)) {
            case 2: {
                pos = e; // insert new element at the end
                break;
            }
            case 3: {
                pos = LuaAuxLib.luaL_checkint(L, 2); // 2nd argument is the position
                if (pos > e) {
                    e = pos; // `grow' array if necessary
                }
                for (let i = e; i > pos; i--) {
                    // move up elements
                    LuaAPI.lua_rawgeti(L, 1, i - 1);
                    LuaAPI.lua_rawseti(L, 1, i); // t[i] = t[i-1]
                }
                break;
            }
            default: {
                return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("wrong number of arguments to " + LuaConf.LUA_QL("insert").toString()));
            }
        }
        LuaAuxLib.luaL_setn(L, 1, e); // new size
        LuaAPI.lua_rawseti(L, 1, pos); // t[pos] = v
        return 0;
    }
    function tremove(L) {
        const e = aux_getn(L, 1);
        let pos = LuaAuxLib.luaL_optint(L, 2, e);
        if (!(1 <= pos && pos <= e)) { // position is outside bounds?
            return 0; // nothing to remove
        }
        LuaAuxLib.luaL_setn(L, 1, e - 1); // t.n = n-1
        LuaAPI.lua_rawgeti(L, 1, pos); // result = t[pos]
        for (; pos < e; pos++) {
            LuaAPI.lua_rawgeti(L, 1, pos + 1);
            LuaAPI.lua_rawseti(L, 1, pos); // t[pos] = t[pos+1]
        }
        LuaAPI.lua_pushnil(L);
        LuaAPI.lua_rawseti(L, 1, e); // t[e] = nil
        return 1;
    }
    function addfield(L, b, i) {
        LuaAPI.lua_rawgeti(L, 1, i);
        if (LuaAPI.lua_isstring(L, -1) === 0) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("invalid value (%s) at index %d in table for " + LuaConf.LUA_QL("concat").toString()), LuaAuxLib.luaL_typename(L, -1), i);
        }
        LuaAuxLib.luaL_addvalue(b);
    }
    function tconcat(L) {
        const b = new LuaAuxLib.luaL_Buffer();
        const lsep = [0]; //uint
        const sep = LuaAuxLib.luaL_optlstring(L, 2, CLib.CharPtr.toCharPtr(""), lsep); //out
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        let i = LuaAuxLib.luaL_optint(L, 3, 1);
        const last = LuaAuxLib.luaL_opt_integer(L, new LuaAuxLib.luaL_checkint_delegate(), 4, LuaAuxLib.luaL_getn(L, 1));
        LuaAuxLib.luaL_buffinit(L, b);
        for (; i < last; i++) {
            addfield(L, b, i);
            LuaAuxLib.luaL_addlstring(b, sep, lsep[0]);
        }
        if (i === last) { // add last value (if interval was not empty)
            addfield(L, b, i);
        }
        LuaAuxLib.luaL_pushresult(b);
        return 1;
    }
    // Quicksort
    function set2(L, i, j) {
        LuaAPI.lua_rawseti(L, 1, i);
        LuaAPI.lua_rawseti(L, 1, j);
    }
    function sort_comp(L, a, b) {
        if (!Lua.lua_isnil(L, 2)) {
            // function?
            LuaAPI.lua_pushvalue(L, 2);
            LuaAPI.lua_pushvalue(L, a - 1); // -1 to compensate function
            LuaAPI.lua_pushvalue(L, b - 2); // -2 to compensate function and `a'
            LuaAPI.lua_call(L, 2, 1);
            const res = LuaAPI.lua_toboolean(L, -1);
            Lua.lua_pop(L, 1);
            return res;
        }
        else { // a < b?
            return LuaAPI.lua_lessthan(L, a, b);
        }
    }
    function auxsort_loop1(L, i) {
        LuaAPI.lua_rawgeti(L, 1, ++i[0]);
        return sort_comp(L, -1, -2);
    }
    function auxsort_loop2(L, j) {
        LuaAPI.lua_rawgeti(L, 1, --j[0]);
        return sort_comp(L, -3, -1);
    }
    function auxsort(L, l, u) {
        while (l < u) {
            // for tail recursion
            let i, j;
            // sort elements a[l], a[(l+u)/2] and a[u]
            LuaAPI.lua_rawgeti(L, 1, l);
            LuaAPI.lua_rawgeti(L, 1, u);
            if (sort_comp(L, -1, -2) !== 0) { // a[u] < a[l]?
                set2(L, l, u); // swap a[l] - a[u]
            }
            else {
                Lua.lua_pop(L, 2);
            }
            if (u - l === 1) {
                break; // only 2 elements
            }
            i = Math.trunc((l + u) / 2);
            LuaAPI.lua_rawgeti(L, 1, i);
            LuaAPI.lua_rawgeti(L, 1, l);
            if (sort_comp(L, -2, -1) !== 0) { // a[i]<a[l]?
                set2(L, i, l);
            }
            else {
                Lua.lua_pop(L, 1); // remove a[l]
                LuaAPI.lua_rawgeti(L, 1, u);
                if (sort_comp(L, -1, -2) !== 0) { // a[u]<a[i]?
                    set2(L, i, u);
                }
                else {
                    Lua.lua_pop(L, 2);
                }
            }
            if (u - l === 2) {
                break; // only 3 elements
            }
            LuaAPI.lua_rawgeti(L, 1, i); // Pivot
            LuaAPI.lua_pushvalue(L, -1);
            LuaAPI.lua_rawgeti(L, 1, u - 1);
            set2(L, i, u - 1);
            // a[l] <= P == a[u-1] <= a[u], only need to sort from l+1 to u-2
            i = l;
            j = u - 1;
            for (;;) {
                // invariant: a[l..i] <= P <= a[j..u]
                // repeat ++i until a[i] >= P
                while (true) {
                    const i_ref = [i];
                    const ret_1 = auxsort_loop1(L, i_ref); //ref
                    i = i_ref[0];
                    if (!(ret_1 !== 0)) {
                        break;
                    }
                    if (i > u) {
                        LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("invalid order function for sorting"));
                    }
                    Lua.lua_pop(L, 1); // remove a[i]
                }
                // repeat --j until a[j] <= P
                while (true) {
                    const j_ref = [j];
                    const ret_2 = auxsort_loop2(L, j_ref); //ref
                    j = j_ref[0];
                    if (!(ret_2 !== 0)) {
                        break;
                    }
                    if (j < l) {
                        LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("invalid order function for sorting"));
                    }
                    Lua.lua_pop(L, 1); // remove a[j]
                }
                if (j < i) {
                    Lua.lua_pop(L, 3); // pop pivot, a[i], a[j]
                    break;
                }
                set2(L, i, j);
            }
            LuaAPI.lua_rawgeti(L, 1, u - 1);
            LuaAPI.lua_rawgeti(L, 1, i);
            set2(L, u - 1, i); // swap pivot (a[u-1]) with a[i]
            // a[l..i-1] <= a[i] == P <= a[i+1..u]
            // adjust so that smaller half is in [j..i] and larger one in [l..u]
            if (i - l < u - i) {
                j = l;
                i = i - 1;
                l = i + 2;
            }
            else {
                j = i + 1;
                i = u;
                u = j - 2;
            }
            auxsort(L, j, i); // call recursively the smaller one
        } // repeat the routine for the larger one
    }
    function sort(L) {
        const n = aux_getn(L, 1);
        LuaAuxLib.luaL_checkstack(L, 40, CLib.CharPtr.toCharPtr("")); // assume array is smaller than 2^40
        if (!Lua.lua_isnoneornil(L, 2)) { // is there a 2nd argument?
            LuaAuxLib.luaL_checktype(L, 2, Lua.LUA_TFUNCTION);
        }
        LuaAPI.lua_settop(L, 2); // make sure there is two arguments
        auxsort(L, 1, n);
        return 0;
    }
    class LuaTableLib_delegate {
        constructor(name) {
            this.name = name;
        }
        exec(L) {
            if (this.name === "tconcat") {
                return tconcat(L);
            }
            else if (this.name === "_foreach") {
                return _foreach(L);
            }
            else if (this.name === "foreachi") {
                return foreachi(L);
            }
            else if (this.name === "getn") {
                return getn(L);
            }
            else if (this.name === "maxn") {
                return maxn(L);
            }
            else if (this.name === "tinsert") {
                return tinsert(L);
            }
            else if (this.name === "tremove") {
                return tremove(L);
            }
            else if (this.name === "setn") {
                return setn(L);
            }
            else if (this.name === "sort") {
                return sort(L);
            }
            else {
                return 0;
            }
        }
    }
    LuaTableLib.LuaTableLib_delegate = LuaTableLib_delegate;
    const tab_funcs = [
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("concat"), new LuaTableLib_delegate("tconcat")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("foreach"), new LuaTableLib_delegate("_foreach")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("foreachi"), new LuaTableLib_delegate("foreachi")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("getn"), new LuaTableLib_delegate("getn")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("maxn"), new LuaTableLib_delegate("maxn")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("insert"), new LuaTableLib_delegate("tinsert")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("remove"), new LuaTableLib_delegate("tremove")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("setn"), new LuaTableLib_delegate("setn")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("sort"), new LuaTableLib_delegate("sort")),
        new LuaAuxLib.luaL_Reg(null, null)
    ];
    function luaopen_table(L) {
        LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_TABLIBNAME), tab_funcs);
        return 1;
    }
    LuaTableLib.luaopen_table = luaopen_table;
})(LuaTableLib || (LuaTableLib = {}));
// Java LuaMathLib.java
var LuaMathLib;
(function (LuaMathLib) {
    LuaMathLib.PI = 3.14159265358979323846;
    LuaMathLib.RADIANS_PER_DEGREE = LuaMathLib.PI / 180.0;
    class JavaRandom {
        constructor(seed) {
            if (seed === undefined)
                seed = Date.now();
            this.seed = (BigInt(seed) ^ BigInt(0x5DEECE66D)) & ((BigInt(1) << BigInt(48)) - BigInt(1));
        }
        next(bits) {
            this.seed = (this.seed * BigInt(0x5DEECE66D) + BigInt(0xB)) & ((BigInt(1) << BigInt(48)) - BigInt(1));
            return Number(this.seed >> BigInt(48 - bits));
        }
        nextDouble() {
            return (this.next(26) * 134217728 + this.next(27)) / 9007199254740992;
        }
    }
    function math_abs(L) {
        LuaAPI.lua_pushnumber(L, Math.abs(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_sin(L) {
        LuaAPI.lua_pushnumber(L, Math.sin(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_sinh(L) {
        LuaAPI.lua_pushnumber(L, Math.sinh(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_cos(L) {
        LuaAPI.lua_pushnumber(L, Math.cos(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_cosh(L) {
        LuaAPI.lua_pushnumber(L, Math.cosh(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_tan(L) {
        LuaAPI.lua_pushnumber(L, Math.tan(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_tanh(L) {
        LuaAPI.lua_pushnumber(L, Math.tanh(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_asin(L) {
        LuaAPI.lua_pushnumber(L, Math.asin(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_acos(L) {
        LuaAPI.lua_pushnumber(L, Math.acos(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_atan(L) {
        LuaAPI.lua_pushnumber(L, Math.atan(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_atan2(L) {
        LuaAPI.lua_pushnumber(L, Math.atan2(LuaAuxLib.luaL_checknumber(L, 1), LuaAuxLib.luaL_checknumber(L, 2)));
        return 1;
    }
    function math_ceil(L) {
        LuaAPI.lua_pushnumber(L, Math.ceil(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_floor(L) {
        LuaAPI.lua_pushnumber(L, Math.floor(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_fmod(L) {
        LuaAPI.lua_pushnumber(L, CLib.fmod(LuaAuxLib.luaL_checknumber(L, 1), LuaAuxLib.luaL_checknumber(L, 2)));
        return 1;
    }
    function math_modf(L) {
        const ip = [0.0];
        const fp = CLib.modf(LuaAuxLib.luaL_checknumber(L, 1), ip); //out
        LuaAPI.lua_pushnumber(L, ip[0]);
        LuaAPI.lua_pushnumber(L, fp);
        return 2;
    }
    function math_sqrt(L) {
        LuaAPI.lua_pushnumber(L, Math.sqrt(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_pow(L) {
        LuaAPI.lua_pushnumber(L, Math.pow(LuaAuxLib.luaL_checknumber(L, 1), LuaAuxLib.luaL_checknumber(L, 2)));
        return 1;
    }
    function math_log(L) {
        LuaAPI.lua_pushnumber(L, Math.log(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_log10(L) {
        LuaAPI.lua_pushnumber(L, Math.log10(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_exp(L) {
        LuaAPI.lua_pushnumber(L, Math.exp(LuaAuxLib.luaL_checknumber(L, 1)));
        return 1;
    }
    function math_deg(L) {
        LuaAPI.lua_pushnumber(L, LuaAuxLib.luaL_checknumber(L, 1) / LuaMathLib.RADIANS_PER_DEGREE);
        return 1;
    }
    function math_rad(L) {
        LuaAPI.lua_pushnumber(L, LuaAuxLib.luaL_checknumber(L, 1) * LuaMathLib.RADIANS_PER_DEGREE);
        return 1;
    }
    function math_frexp(L) {
        const e = [0];
        LuaAPI.lua_pushnumber(L, CLib.frexp(LuaAuxLib.luaL_checknumber(L, 1), e)); //out
        LuaAPI.lua_pushinteger(L, e[0]);
        return 2;
    }
    function math_ldexp(L) {
        LuaAPI.lua_pushnumber(L, CLib.ldexp(LuaAuxLib.luaL_checknumber(L, 1), LuaAuxLib.luaL_checkint(L, 2)));
        return 1;
    }
    function math_min(L) {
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
    function math_max(L) {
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
    function math_random(L) {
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
    function math_randomseed(L) {
        rng = new JavaRandom(LuaAuxLib.luaL_checkint(L, 1));
        return 0;
    }
    class LuaMathLib_delegate {
        constructor(name) {
            this.name = name;
        }
        exec(L) {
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
    LuaMathLib.LuaMathLib_delegate = LuaMathLib_delegate;
    const mathlib = [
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
    function luaopen_math(L) {
        LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_MATHLIBNAME), mathlib);
        LuaAPI.lua_pushnumber(L, LuaMathLib.PI);
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("pi"));
        LuaAPI.lua_pushnumber(L, CLib.HUGE_VAL);
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("huge"));
        LuaAPI.lua_getfield(L, -1, CLib.CharPtr.toCharPtr("fmod"));
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("mod"));
        return 1;
    }
    LuaMathLib.luaopen_math = luaopen_math;
})(LuaMathLib || (LuaMathLib = {}));
// Java LuaOSLib.java
var LuaOSLib;
(function (LuaOSLib) {
    function os_pushresult(L, i, filename) {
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
    function os_execute(L) {
        const strCmdLine = CLib.CharPtr.toCharPtr("" + LuaAuxLib.luaL_optstring(L, 1, null));
        LuaAPI.lua_pushinteger(L, ClassType.processExec(strCmdLine.toString()));
        return 1;
    }
    function os_remove(L) {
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
    function os_rename(L) {
        const fromname = LuaAuxLib.luaL_checkstring(L, 1);
        const toname = LuaAuxLib.luaL_checkstring(L, 2);
        let result;
        try {
            StreamProxy.Move(fromname.toString(), toname.toString());
            result = 1; // os_pushresult treats non-zero as success
        }
        catch (e) {
            result = 0; // todo: this should be a proper error code
        }
        return os_pushresult(L, result, fromname);
    }
    function os_tmpname(L) {
        LuaAPI.lua_pushstring(L, CLib.CharPtr.toCharPtr(StreamProxy.GetTempFileName()));
        return 1;
    }
    function os_getenv(L) {
        LuaAPI.lua_pushstring(L, CLib.getenv(LuaAuxLib.luaL_checkstring(L, 1))); // if null push nil
        return 1;
    }
    function os_clock(L) {
        LuaAPI.lua_pushnumber(L, DateTimeProxy.getClock());
        return 1;
    }
    // Time/Date operations
    function setfield(L, key, value) {
        LuaAPI.lua_pushinteger(L, value);
        LuaAPI.lua_setfield(L, -2, key);
    }
    function setboolfield(L, key, value) {
        if (value < 0) { // undefined?
            return; // does not set field
        }
        LuaAPI.lua_pushboolean(L, value);
        LuaAPI.lua_setfield(L, -2, key);
    }
    function getboolfield(L, key) {
        LuaAPI.lua_getfield(L, -1, key);
        const res = Lua.lua_isnil(L, -1) ? -1 : LuaAPI.lua_toboolean(L, -1);
        Lua.lua_pop(L, 1);
        return res;
    }
    function getfield(L, key, d) {
        let res;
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
    function padNum(n, width, fill = "0") {
        let s = String(Math.abs(n));
        while (s.length < width)
            s = fill + s;
        return s;
    }
    /** A small C-locale strftime implementation (UTC, matching DateTimeProxy). */
    function strftime(format, d) {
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
                case "a":
                    out += WEEKDAY_NAMES[wday].substring(0, 3);
                    break;
                case "A":
                    out += WEEKDAY_NAMES[wday];
                    break;
                case "b":
                case "h":
                    out += MONTH_NAMES[month].substring(0, 3);
                    break;
                case "B":
                    out += MONTH_NAMES[month];
                    break;
                case "c":
                    out += strftime("%a %b %e %H:%M:%S %Y", d);
                    break;
                case "C":
                    out += padNum(Math.floor(year / 100), 2);
                    break;
                case "d":
                    out += padNum(day, 2);
                    break;
                case "D":
                    out += padNum(month + 1, 2) + "/" + padNum(day, 2) + "/" + padNum(((year % 100) + 100) % 100, 2);
                    break;
                case "e":
                    out += padNum(day, 2, " ");
                    break;
                case "F":
                    out += padNum(year, 4) + "-" + padNum(month + 1, 2) + "-" + padNum(day, 2);
                    break;
                case "H":
                    out += padNum(hour, 2);
                    break;
                case "I":
                    out += padNum(h12, 2);
                    break;
                case "j":
                    out += padNum(yday + 1, 3);
                    break;
                case "m":
                    out += padNum(month + 1, 2);
                    break;
                case "M":
                    out += padNum(min, 2);
                    break;
                case "n":
                    out += "\n";
                    break;
                case "p":
                    out += (hour < 12) ? "AM" : "PM";
                    break;
                case "r":
                    out += strftime("%I:%M:%S %p", d);
                    break;
                case "R":
                    out += strftime("%H:%M", d);
                    break;
                case "s":
                    out += String(Math.floor(d.getTime() / 1000));
                    break;
                case "S":
                    out += padNum(sec, 2);
                    break;
                case "t":
                    out += "\t";
                    break;
                case "T":
                    out += strftime("%H:%M:%S", d);
                    break;
                case "u":
                    out += String(wday === 0 ? 7 : wday);
                    break;
                case "U":
                    out += padNum(Math.floor((yday + 7 - wday) / 7), 2);
                    break;
                case "w":
                    out += String(wday);
                    break;
                case "W":
                    out += padNum(Math.floor((yday + 7 - wdayMon) / 7), 2);
                    break;
                case "x":
                    out += strftime("%m/%d/%y", d);
                    break;
                case "X":
                    out += strftime("%H:%M:%S", d);
                    break;
                case "y":
                    out += padNum(((year % 100) + 100) % 100, 2);
                    break;
                case "Y":
                    out += padNum(year, 4);
                    break;
                case "z":
                    out += "+0000";
                    break;
                case "Z":
                    out += "GMT";
                    break;
                case "%":
                    out += "%";
                    break;
                default:
                    out += "%" + spec;
                    break;
            }
        }
        return out;
    }
    function os_date(L) {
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
    function os_time(L) {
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
    function os_difftime(L) {
        const ticks = Conv.toLong(LuaAuxLib.luaL_checknumber(L, 1)) - Conv.toLong(LuaAuxLib.luaL_optnumber(L, 2, 0));
        LuaAPI.lua_pushnumber(L, ticks); // arguments are already seconds
        return 1;
    }
    // locale not supported yet
    function os_setlocale(L) {
        const l = LuaAuxLib.luaL_optstring(L, 1, null);
        LuaAPI.lua_pushstring(L, CLib.CharPtr.toCharPtr("C"));
        return (l == null || l.toString() === "C") ? 1 : 0;
    }
    function os_exit(L) {
        process.exit(CLib.EXIT_SUCCESS);
        return 0;
    }
    class LuaOSLib_delegate {
        constructor(name) {
            this.name = name;
        }
        exec(L) {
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
    LuaOSLib.LuaOSLib_delegate = LuaOSLib_delegate;
    const syslib = [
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
    function luaopen_os(L) {
        LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_OSLIBNAME), syslib);
        return 1;
    }
    LuaOSLib.luaopen_os = luaopen_os;
})(LuaOSLib || (LuaOSLib = {}));
// Java LuaIOLib.java
//
// ** $Id: liolib.c,v 2.73.1.3 2008/01/18 17:47:43 roberto Exp $
// ** Standard I/O (and system) library
// ** See Copyright Notice in lua.h
//
var LuaIOLib;
(function (LuaIOLib) {
    class FilePtr {
    }
    LuaIOLib.FilePtr = FilePtr;
    LuaIOLib.IO_INPUT = 1;
    LuaIOLib.IO_OUTPUT = 2;
    const fnames = ["input", "output"];
    function pushresult(L, i, filename) {
        const en = CLib.errno(); // calls to Lua API may change this value
        if (i !== 0) {
            LuaAPI.lua_pushboolean(L, 1);
            return 1;
        }
        else {
            LuaAPI.lua_pushnil(L);
            if (CLib.CharPtr.isNotEqual(filename, null)) {
                LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s: %s"), filename, CLib.strerror(en));
            }
            else {
                LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s"), CLib.strerror(en));
            }
            LuaAPI.lua_pushinteger(L, en);
            return 3;
        }
    }
    function fileerror(L, arg, filename) {
        LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s: %s"), filename, CLib.strerror(CLib.errno()));
        LuaAuxLib.luaL_argerror(L, arg, Lua.lua_tostring(L, -1));
    }
    function tofilep(L) {
        return LuaAuxLib.luaL_checkudata(L, 1, CLib.CharPtr.toCharPtr(LuaLib.LUA_FILEHANDLE));
    }
    LuaIOLib.tofilep = tofilep;
    function io_type(L) {
        let ud;
        LuaAuxLib.luaL_checkany(L, 1);
        ud = LuaAPI.lua_touserdata(L, 1);
        LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, CLib.CharPtr.toCharPtr(LuaLib.LUA_FILEHANDLE));
        if (ud === null || (LuaAPI.lua_getmetatable(L, 1) === 0) || (LuaAPI.lua_rawequal(L, -2, -1) === 0)) {
            LuaAPI.lua_pushnil(L); // not a file
        }
        else if ((ud instanceof FilePtr ? ud : null).file === null) {
            Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("closed file"));
        }
        else {
            Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("file"));
        }
        return 1;
    }
    function tofile(L) {
        const f = tofilep(L);
        if (f.file === null) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("attempt to use a closed file"));
        }
        return f.file;
    }
    //
    // ** When creating file files, always creates a `closed' file file
    // ** before opening the actual file; so, if there is a memory error, the
    // ** file is not left opened.
    //
    function newfile(L) {
        const pf = LuaAPI.lua_newuserdata(L, new ClassType(ClassType.TYPE_FILEPTR)); //FilePtr
        pf.file = null; // file file is currently `closed'
        LuaAuxLib.luaL_getmetatable(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_FILEHANDLE));
        LuaAPI.lua_setmetatable(L, -2);
        return pf;
    }
    //
    // ** function to (not) close the standard files stdin, stdout, and stderr
    //
    function io_noclose(L) {
        LuaAPI.lua_pushnil(L);
        Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("cannot close standard file"));
        return 2;
    }
    //
    // ** function to close 'popen' files
    //
    function io_pclose(L) {
        const p = tofilep(L);
        const ok = (LuaConf.lua_pclose(L, p.file) === 0) ? 1 : 0;
        p.file = null;
        return pushresult(L, ok, null);
    }
    //
    // ** function to close regular files
    //
    function io_fclose(L) {
        const p = tofilep(L);
        const ok = (CLib.fclose(p.file) === 0) ? 1 : 0;
        p.file = null;
        return pushresult(L, ok, null);
    }
    function aux_close(L) {
        LuaAPI.lua_getfenv(L, 1);
        LuaAPI.lua_getfield(L, -1, CLib.CharPtr.toCharPtr("__close"));
        return (LuaAPI.lua_tocfunction(L, -1)).exec(L);
    }
    function io_close(L) {
        if (Lua.lua_isnone(L, 1)) {
            LuaAPI.lua_rawgeti(L, Lua.LUA_ENVIRONINDEX, LuaIOLib.IO_OUTPUT);
        }
        tofile(L); // make sure argument is a file
        return aux_close(L);
    }
    function io_gc(L) {
        const f = tofilep(L).file;
        // ignore closed files
        if (f !== null) {
            aux_close(L);
        }
        return 0;
    }
    function io_tostring(L) {
        const f = tofilep(L).file;
        if (f === null) {
            Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("file (closed)"));
        }
        else {
            LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("file (%p)"), f);
        }
        return 1;
    }
    function io_open(L) {
        const filename = LuaAuxLib.luaL_checkstring(L, 1);
        const mode = LuaAuxLib.luaL_optstring(L, 2, CLib.CharPtr.toCharPtr("r"));
        const pf = newfile(L);
        pf.file = CLib.fopen(filename, mode);
        return (pf.file === null) ? pushresult(L, 0, filename) : 1;
    }
    //
    // ** this function has a separated environment, which defines the
    // ** correct __close for 'popen' files
    //
    function io_popen(L) {
        const filename = LuaAuxLib.luaL_checkstring(L, 1);
        const mode = LuaAuxLib.luaL_optstring(L, 2, CLib.CharPtr.toCharPtr("r"));
        const pf = newfile(L);
        pf.file = LuaConf.lua_popen(L, filename, mode);
        return (pf.file === null) ? pushresult(L, 0, filename) : 1;
    }
    function io_tmpfile(L) {
        const pf = newfile(L);
        pf.file = CLib.tmpfile();
        return (pf.file === null) ? pushresult(L, 0, null) : 1;
    }
    function getiofile(L, findex) {
        let f;
        LuaAPI.lua_rawgeti(L, Lua.LUA_ENVIRONINDEX, findex);
        const tempVar = LuaAPI.lua_touserdata(L, -1);
        f = (tempVar instanceof FilePtr ? tempVar : null).file;
        if (f === null) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("standard %s file is closed"), fnames[findex - 1]);
        }
        return f;
    }
    function g_iofile(L, f, mode) {
        if (!Lua.lua_isnoneornil(L, 1)) {
            const filename = Lua.lua_tostring(L, 1);
            if (CLib.CharPtr.isNotEqual(filename, null)) {
                const pf = newfile(L);
                pf.file = CLib.fopen(filename, mode);
                if (pf.file === null) {
                    fileerror(L, 1, filename);
                }
            }
            else {
                tofile(L); // check that it's a valid file file
                LuaAPI.lua_pushvalue(L, 1);
            }
            LuaAPI.lua_rawseti(L, Lua.LUA_ENVIRONINDEX, f);
        }
        // return current value
        LuaAPI.lua_rawgeti(L, Lua.LUA_ENVIRONINDEX, f);
        return 1;
    }
    function io_input(L) {
        return g_iofile(L, LuaIOLib.IO_INPUT, CLib.CharPtr.toCharPtr("r"));
    }
    function io_output(L) {
        return g_iofile(L, LuaIOLib.IO_OUTPUT, CLib.CharPtr.toCharPtr("w"));
    }
    function aux_lines(L, idx, toclose) {
        LuaAPI.lua_pushvalue(L, idx);
        LuaAPI.lua_pushboolean(L, toclose); // close/not close file when finished
        LuaAPI.lua_pushcclosure(L, new LuaIOLib_delegate("io_readline"), 2);
    }
    function f_lines(L) {
        tofile(L); // check that it's a valid file file
        aux_lines(L, 1, 0);
        return 1;
    }
    function io_lines(L) {
        if (Lua.lua_isnoneornil(L, 1)) {
            // no arguments?
            // will iterate over default input
            LuaAPI.lua_rawgeti(L, Lua.LUA_ENVIRONINDEX, LuaIOLib.IO_INPUT);
            return f_lines(L);
        }
        else {
            const filename = LuaAuxLib.luaL_checkstring(L, 1);
            const pf = newfile(L);
            pf.file = CLib.fopen(filename, CLib.CharPtr.toCharPtr("r"));
            if (pf.file === null) {
                fileerror(L, 1, filename);
            }
            aux_lines(L, LuaAPI.lua_gettop(L), 1);
            return 1;
        }
    }
    //
    // ** {======================================================
    // ** READ
    // ** =======================================================
    //
    function read_number(L, f) {
        //lua_Number d;
        const parms = [0.0];
        if (CLib.fscanf(f, CLib.CharPtr.toCharPtr(LuaConf.LUA_NUMBER_SCAN), parms) === 1) {
            LuaAPI.lua_pushnumber(L, Number(parms[0]));
            return 1;
        }
        else {
            return 0; // read fails
        }
    }
    function test_eof(L, f) {
        const c = CLib.getc(f);
        CLib.ungetc(c, f);
        LuaAPI.lua_pushlstring(L, null, 0);
        return (c !== CLib.EOF) ? 1 : 0;
    }
    function read_line(L, f) {
        const b = new LuaAuxLib.luaL_Buffer();
        LuaAuxLib.luaL_buffinit(L, b);
        for (;;) {
            let l; //uint
            const p = LuaAuxLib.luaL_prepbuffer(b);
            if (CLib.CharPtr.isEqual(CLib.fgets(p, f), null)) {
                // eof?
                LuaAuxLib.luaL_pushresult(b); // close buffer
                return (LuaAPI.lua_objlen(L, -1) > 0) ? 1 : 0; // check whether read something
            }
            l = Conv.toInt(CLib.strlen(p)); //uint
            if (l === 0 || p.get(l - 1) !== 10) {
                LuaAuxLib.luaL_addsize(b, Conv.toInt(l));
            }
            else {
                LuaAuxLib.luaL_addsize(b, Conv.toInt(l - 1)); // do not include `eol'
                LuaAuxLib.luaL_pushresult(b); // close buffer
                return 1; // read at least an `eol'
            }
        }
    }
    function read_chars(L, f, n) {
        let rlen; // how much to read  - uint
        let nr; // number of chars actually read  - uint
        const b = new LuaAuxLib.luaL_Buffer();
        LuaAuxLib.luaL_buffinit(L, b);
        rlen = LuaConf.LUAL_BUFFERSIZE; // try to read that much each time
        do {
            const p = LuaAuxLib.luaL_prepbuffer(b);
            if (rlen > n) {
                rlen = n; // cannot read more than asked
            }
            nr = Conv.toInt(CLib.fread(p, CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CHAR)), Conv.toInt(rlen), f)); //typeof(char) - uint
            LuaAuxLib.luaL_addsize(b, Conv.toInt(nr));
            n -= nr; // still have to read `n' chars
        } while (n > 0 && nr === rlen); // until end of count or eof
        LuaAuxLib.luaL_pushresult(b); // close buffer
        return (n === 0 || LuaAPI.lua_objlen(L, -1) > 0) ? 1 : 0;
    }
    function g_read(L, f, first) {
        let nargs = LuaAPI.lua_gettop(L) - 1;
        let success;
        let n;
        CLib.clearerr(f);
        if (nargs === 0) {
            // no arguments?
            success = read_line(L, f);
            n = first + 1; // to return 1 result
        }
        else {
            // ensure stack space for all results and for auxlib's buffer
            LuaAuxLib.luaL_checkstack(L, nargs + Lua.LUA_MINSTACK, CLib.CharPtr.toCharPtr("too many arguments"));
            success = 1;
            for (n = first; (nargs-- !== 0) && (success !== 0); n++) {
                if (LuaAPI.lua_type(L, n) === Lua.LUA_TNUMBER) {
                    const l = Conv.toInt(LuaAPI.lua_tointeger(L, n)); //uint - uint
                    success = (l === 0) ? test_eof(L, f) : read_chars(L, f, l);
                }
                else {
                    const p = Lua.lua_tostring(L, n);
                    LuaAuxLib.luaL_argcheck(L, CLib.CharPtr.isNotEqual(p, null) && (p.get(0) === 42), n, "invalid option");
                    switch (p.get(1)) {
                        case 110: { // number
                            success = read_number(L, f);
                            break;
                        }
                        case 108: { // line
                            success = read_line(L, f);
                            break;
                        }
                        case 97: { // file
                            read_chars(L, f, 0xffffffff); // read MAX_uint chars (C: ~((uint)0))
                            success = 1; // always success
                            break;
                        }
                        default: {
                            return LuaAuxLib.luaL_argerror(L, n, CLib.CharPtr.toCharPtr("invalid format"));
                        }
                    }
                }
            }
        }
        if (CLib.ferror(f) !== 0) {
            return pushresult(L, 0, null);
        }
        if (success === 0) {
            Lua.lua_pop(L, 1); // remove last result
            LuaAPI.lua_pushnil(L); // push nil instead
        }
        return n - first;
    }
    function io_read(L) {
        return g_read(L, getiofile(L, LuaIOLib.IO_INPUT), 1);
    }
    function f_read(L) {
        return g_read(L, tofile(L), 2);
    }
    function io_readline(L) {
        const tempVar = LuaAPI.lua_touserdata(L, Lua.lua_upvalueindex(1));
        const f = (tempVar instanceof FilePtr ? tempVar : null).file;
        let sucess;
        if (f === null) { // file is already closed?
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("file is already closed"));
        }
        sucess = read_line(L, f);
        if (CLib.ferror(f) !== 0) {
            return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("%s"), CLib.strerror(CLib.errno()));
        }
        if (sucess !== 0) {
            return 1;
        }
        else {
            // EOF
            if (LuaAPI.lua_toboolean(L, Lua.lua_upvalueindex(2)) !== 0) {
                // generator created file?
                LuaAPI.lua_settop(L, 0);
                LuaAPI.lua_pushvalue(L, Lua.lua_upvalueindex(1));
                aux_close(L); // close it
            }
            return 0;
        }
    }
    // }======================================================
    function g_write(L, f, arg) {
        let nargs = LuaAPI.lua_gettop(L) - 1;
        let status = 1;
        for (; (nargs--) !== 0; arg++) {
            if (LuaAPI.lua_type(L, arg) === Lua.LUA_TNUMBER) {
                // optimization: could be done exactly as for strings
                status = ((status !== 0) && (CLib.fprintf(f, CLib.CharPtr.toCharPtr(LuaConf.LUA_NUMBER_FMT), LuaAPI.lua_tonumber(L, arg)) > 0)) ? 1 : 0;
            }
            else {
                const l = Conv.newInts(1); //uint
                const s = LuaAuxLib.luaL_checklstring(L, arg, l); //out
                status = ((status !== 0) && (CLib.fwrite(s, CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_CHAR)), Conv.toInt(l[0]), f) === l[0])) ? 1 : 0; //typeof(char)
            }
        }
        return pushresult(L, status, null);
    }
    function io_write(L) {
        return g_write(L, getiofile(L, LuaIOLib.IO_OUTPUT), 1);
    }
    function f_write(L) {
        return g_write(L, tofile(L), 2);
    }
    function f_seek(L) {
        const mode = [
            CLib.SEEK_SET,
            CLib.SEEK_CUR,
            CLib.SEEK_END
        ];
        const modenames = [
            CLib.CharPtr.toCharPtr("set"),
            CLib.CharPtr.toCharPtr("cur"),
            CLib.CharPtr.toCharPtr("end"),
            null
        ];
        const f = tofile(L);
        let op = LuaAuxLib.luaL_checkoption(L, 2, CLib.CharPtr.toCharPtr("cur"), modenames);
        const offset = LuaAuxLib.luaL_optlong(L, 3, 0);
        op = CLib.fseek(f, offset, mode[op]);
        if (op !== 0) {
            return pushresult(L, 0, null); // error
        }
        else {
            LuaAPI.lua_pushinteger(L, CLib.ftell(f));
            return 1;
        }
    }
    function f_setvbuf(L) {
        const modenames = [
            CLib.CharPtr.toCharPtr("no"),
            CLib.CharPtr.toCharPtr("full"),
            CLib.CharPtr.toCharPtr("line"),
            null
        ];
        const mode = [CLib._IONBF, CLib._IOFBF, CLib._IOLBF];
        const f = tofile(L);
        const op = LuaAuxLib.luaL_checkoption(L, 2, null, modenames);
        const sz = LuaAuxLib.luaL_optinteger(L, 3, LuaConf.LUAL_BUFFERSIZE); //lua_Integer - Int32
        const res = CLib.setvbuf(f, null, mode[op], Conv.toInt(sz)); //uint
        return pushresult(L, (res === 0) ? 1 : 0, null);
    }
    function io_flush(L) {
        let result = 1;
        try {
            getiofile(L, LuaIOLib.IO_OUTPUT).Flush();
        }
        catch (e) {
            result = 0;
        }
        return pushresult(L, result, null);
    }
    function f_flush(L) {
        let result = 1;
        try {
            tofile(L).Flush();
        }
        catch (e) {
            result = 0;
        }
        return pushresult(L, result, null);
    }
    // The delegate class is declared before `iolib' / `flib' because those
    // static initializers construct it.
    class LuaIOLib_delegate {
        constructor(name) {
            this.name = name;
        }
        exec(L) {
            if (this.name === "io_close") {
                return io_close(L);
            }
            else if (this.name === "io_flush") {
                return io_flush(L);
            }
            else if (this.name === "io_input") {
                return io_input(L);
            }
            else if (this.name === "io_lines") {
                return io_lines(L);
            }
            else if (this.name === "io_open") {
                return io_open(L);
            }
            else if (this.name === "io_output") {
                return io_output(L);
            }
            else if (this.name === "io_popen") {
                return io_popen(L);
            }
            else if (this.name === "io_read") {
                return io_read(L);
            }
            else if (this.name === "io_tmpfile") {
                return io_tmpfile(L);
            }
            else if (this.name === "io_type") {
                return io_type(L);
            }
            else if (this.name === "io_write") {
                return io_write(L);
            }
            else if (this.name === "f_flush") {
                return f_flush(L);
            }
            else if (this.name === "f_lines") {
                return f_lines(L);
            }
            else if (this.name === "f_read") {
                return f_read(L);
            }
            else if (this.name === "f_seek") {
                return f_seek(L);
            }
            else if (this.name === "f_setvbuf") {
                return f_setvbuf(L);
            }
            else if (this.name === "f_write") {
                return f_write(L);
            }
            else if (this.name === "io_gc") {
                return io_gc(L);
            }
            else if (this.name === "io_tostring") {
                return io_tostring(L);
            }
            else if (this.name === "io_fclose") {
                return io_fclose(L);
            }
            else if (this.name === "io_noclose") {
                return io_noclose(L);
            }
            else if (this.name === "io_pclose") {
                return io_pclose(L);
            }
            else if (this.name === "io_readline") {
                return io_readline(L);
            }
            else {
                return 0;
            }
        }
    }
    LuaIOLib.LuaIOLib_delegate = LuaIOLib_delegate;
    const iolib = [
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("close"), new LuaIOLib_delegate("io_close")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("flush"), new LuaIOLib_delegate("io_flush")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("input"), new LuaIOLib_delegate("io_input")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("lines"), new LuaIOLib_delegate("io_lines")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("open"), new LuaIOLib_delegate("io_open")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("output"), new LuaIOLib_delegate("io_output")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("popen"), new LuaIOLib_delegate("io_popen")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("read"), new LuaIOLib_delegate("io_read")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("tmpfile"), new LuaIOLib_delegate("io_tmpfile")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("type"), new LuaIOLib_delegate("io_type")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("write"), new LuaIOLib_delegate("io_write")),
        new LuaAuxLib.luaL_Reg(null, null)
    ];
    const flib = [
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("close"), new LuaIOLib_delegate("io_close")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("flush"), new LuaIOLib_delegate("f_flush")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("lines"), new LuaIOLib_delegate("f_lines")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("read"), new LuaIOLib_delegate("f_read")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("seek"), new LuaIOLib_delegate("f_seek")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("setvbuf"), new LuaIOLib_delegate("f_setvbuf")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("write"), new LuaIOLib_delegate("f_write")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("__gc"), new LuaIOLib_delegate("io_gc")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("__tostring"), new LuaIOLib_delegate("io_tostring")),
        new LuaAuxLib.luaL_Reg(null, null)
    ];
    function createmeta(L) {
        LuaAuxLib.luaL_newmetatable(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_FILEHANDLE)); // create metatable for file files
        LuaAPI.lua_pushvalue(L, -1); // push metatable
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("__index")); // metatable.__index = metatable
        LuaAuxLib.luaL_register(L, null, flib); // file methods
    }
    function createstdfile(L, f, k, fname) {
        newfile(L).file = f;
        if (k > 0) {
            LuaAPI.lua_pushvalue(L, -1);
            LuaAPI.lua_rawseti(L, Lua.LUA_ENVIRONINDEX, k);
        }
        LuaAPI.lua_pushvalue(L, -2); // copy environment
        LuaAPI.lua_setfenv(L, -2); // set it
        LuaAPI.lua_setfield(L, -3, fname);
    }
    function newfenv(L, cls) {
        LuaAPI.lua_createtable(L, 0, 1);
        Lua.lua_pushcfunction(L, cls);
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("__close"));
    }
    function luaopen_io(L) {
        createmeta(L);
        // create (private) environment (with fields IO_INPUT, IO_OUTPUT, __close)
        newfenv(L, new LuaIOLib_delegate("io_fclose"));
        LuaAPI.lua_replace(L, Lua.LUA_ENVIRONINDEX);
        // open library
        LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_IOLIBNAME), iolib);
        // create (and set) default files
        newfenv(L, new LuaIOLib_delegate("io_noclose")); // close function for default files
        createstdfile(L, CLib.stdin, LuaIOLib.IO_INPUT, CLib.CharPtr.toCharPtr("stdin"));
        createstdfile(L, CLib.stdout, LuaIOLib.IO_OUTPUT, CLib.CharPtr.toCharPtr("stdout"));
        createstdfile(L, CLib.stderr, 0, CLib.CharPtr.toCharPtr("stderr"));
        Lua.lua_pop(L, 1); // pop environment for default files
        LuaAPI.lua_getfield(L, -1, CLib.CharPtr.toCharPtr("popen"));
        newfenv(L, new LuaIOLib_delegate("io_pclose")); // create environment for 'popen'
        LuaAPI.lua_setfenv(L, -2); // set fenv for 'popen'
        Lua.lua_pop(L, 1); // pop 'popen'
        return 1;
    }
    LuaIOLib.luaopen_io = luaopen_io;
})(LuaIOLib || (LuaIOLib = {}));
// Java LuaDebugLib.java
//
// ** $Id: ldblib.c,v 1.104.1.3 2008/01/21 13:11:21 roberto Exp $
// ** Interface from Lua to its debug API
// ** See Copyright Notice in lua.h
var LuaDebugLib;
(function (LuaDebugLib) {
    function db_getregistry(L) {
        LuaAPI.lua_pushvalue(L, Lua.LUA_REGISTRYINDEX);
        return 1;
    }
    function db_getmetatable(L) {
        LuaAuxLib.luaL_checkany(L, 1);
        if (LuaAPI.lua_getmetatable(L, 1) === 0) {
            LuaAPI.lua_pushnil(L); // no metatable 
        }
        return 1;
    }
    function db_setmetatable(L) {
        const t = LuaAPI.lua_type(L, 2);
        LuaAuxLib.luaL_argcheck(L, t === Lua.LUA_TNIL || t === Lua.LUA_TTABLE, 2, "nil or table expected");
        LuaAPI.lua_settop(L, 2);
        LuaAPI.lua_pushboolean(L, LuaAPI.lua_setmetatable(L, 1));
        return 1;
    }
    function db_getfenv(L) {
        LuaAPI.lua_getfenv(L, 1);
        return 1;
    }
    function db_setfenv(L) {
        LuaAuxLib.luaL_checktype(L, 2, Lua.LUA_TTABLE);
        LuaAPI.lua_settop(L, 2);
        if (LuaAPI.lua_setfenv(L, 1) === 0) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("setfenv") + " cannot change environment of given object"));
        }
        return 1;
    }
    function settabss(L, i, v) {
        LuaAPI.lua_pushstring(L, v);
        LuaAPI.lua_setfield(L, -2, i);
    }
    function settabsi(L, i, v) {
        LuaAPI.lua_pushinteger(L, v);
        LuaAPI.lua_setfield(L, -2, i);
    }
    function getthread(L, arg) {
        if (Lua.lua_isthread(L, 1)) {
            arg[0] = 1;
            return LuaAPI.lua_tothread(L, 1);
        }
        else {
            arg[0] = 0;
            return L;
        }
    }
    function treatstackoption(L, L1, fname) {
        if (L === L1) {
            LuaAPI.lua_pushvalue(L, -2);
            LuaAPI.lua_remove(L, -3);
        }
        else {
            LuaAPI.lua_xmove(L1, L, 1);
        }
        LuaAPI.lua_setfield(L, -2, fname);
    }
    function db_getinfo(L) {
        const ar = new Lua.lua_Debug();
        const arg = Conv.newInts(1);
        const L1 = getthread(L, arg); //out
        let options = LuaAuxLib.luaL_optstring(L, arg[0] + 2, CLib.CharPtr.toCharPtr("flnSu"));
        if (LuaAPI.lua_isnumber(L, arg[0] + 1) !== 0) {
            if (LuaDebug.lua_getstack(L1, Conv.toInt(LuaAPI.lua_tointeger(L, arg[0] + 1)), ar) === 0) {
                LuaAPI.lua_pushnil(L); // level out of range 
                return 1;
            }
        }
        else if (Lua.lua_isfunction(L, arg[0] + 1)) {
            LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr(">%s"), options);
            options = Lua.lua_tostring(L, -1);
            LuaAPI.lua_pushvalue(L, arg[0] + 1);
            LuaAPI.lua_xmove(L, L1, 1);
        }
        else {
            return LuaAuxLib.luaL_argerror(L, arg[0] + 1, CLib.CharPtr.toCharPtr("function or level expected"));
        }
        if (LuaDebug.lua_getinfo(L1, options, ar) === 0) {
            return LuaAuxLib.luaL_argerror(L, arg[0] + 2, CLib.CharPtr.toCharPtr("invalid option"));
        }
        LuaAPI.lua_createtable(L, 0, 2);
        if (CLib.CharPtr.isNotEqual(CLib.strchr(options, 83), null)) { // 'S'
            settabss(L, CLib.CharPtr.toCharPtr("source"), ar.source);
            settabss(L, CLib.CharPtr.toCharPtr("short_src"), ar.short_src);
            settabsi(L, CLib.CharPtr.toCharPtr("linedefined"), ar.linedefined);
            settabsi(L, CLib.CharPtr.toCharPtr("lastlinedefined"), ar.lastlinedefined);
            settabss(L, CLib.CharPtr.toCharPtr("what"), ar.what);
        }
        if (CLib.CharPtr.isNotEqual(CLib.strchr(options, 108), null)) { // 'l'
            settabsi(L, CLib.CharPtr.toCharPtr("currentline"), ar.currentline);
        }
        if (CLib.CharPtr.isNotEqual(CLib.strchr(options, 117), null)) { // 'u'
            settabsi(L, CLib.CharPtr.toCharPtr("nups"), ar.nups);
        }
        if (CLib.CharPtr.isNotEqual(CLib.strchr(options, 110), null)) { // 'n'
            settabss(L, CLib.CharPtr.toCharPtr("name"), ar.name);
            settabss(L, CLib.CharPtr.toCharPtr("namewhat"), ar.namewhat);
        }
        if (CLib.CharPtr.isNotEqual(CLib.strchr(options, 76), null)) { // 'L'
            treatstackoption(L, L1, CLib.CharPtr.toCharPtr("activelines"));
        }
        if (CLib.CharPtr.isNotEqual(CLib.strchr(options, 102), null)) { // 'f'
            treatstackoption(L, L1, CLib.CharPtr.toCharPtr("func"));
        }
        return 1; // return table 
    }
    function db_getlocal(L) {
        const arg = Conv.newInts(1);
        const L1 = getthread(L, arg); //out
        const ar = new Lua.lua_Debug();
        let name;
        if (LuaDebug.lua_getstack(L1, LuaAuxLib.luaL_checkint(L, arg[0] + 1), ar) === 0) { // out of range? 
            return LuaAuxLib.luaL_argerror(L, arg[0] + 1, CLib.CharPtr.toCharPtr("level out of range"));
        }
        name = LuaDebug.lua_getlocal(L1, ar, LuaAuxLib.luaL_checkint(L, arg[0] + 2));
        if (CLib.CharPtr.isNotEqual(name, null)) {
            LuaAPI.lua_xmove(L1, L, 1);
            LuaAPI.lua_pushstring(L, name);
            LuaAPI.lua_pushvalue(L, -2);
            return 2;
        }
        else {
            LuaAPI.lua_pushnil(L);
            return 1;
        }
    }
    function db_setlocal(L) {
        const arg = Conv.newInts(1);
        const L1 = getthread(L, arg); //out
        const ar = new Lua.lua_Debug();
        if (LuaDebug.lua_getstack(L1, LuaAuxLib.luaL_checkint(L, arg[0] + 1), ar) === 0) { // out of range? 
            return LuaAuxLib.luaL_argerror(L, arg[0] + 1, CLib.CharPtr.toCharPtr("level out of range"));
        }
        LuaAuxLib.luaL_checkany(L, arg[0] + 3);
        LuaAPI.lua_settop(L, arg[0] + 3);
        LuaAPI.lua_xmove(L, L1, 1);
        LuaAPI.lua_pushstring(L, LuaDebug.lua_setlocal(L1, ar, LuaAuxLib.luaL_checkint(L, arg[0] + 2)));
        return 1;
    }
    function auxupvalue(L, get) {
        let name;
        const n = LuaAuxLib.luaL_checkint(L, 2);
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TFUNCTION);
        if (LuaAPI.lua_iscfunction(L, 1)) { // cannot touch C upvalues from Lua 
            return 0;
        }
        {
            name = (get !== 0) ? LuaAPI.lua_getupvalue(L, 1, n) : LuaAPI.lua_setupvalue(L, 1, n);
        }
        if (CLib.CharPtr.isEqual(name, null)) {
            return 0;
        }
        LuaAPI.lua_pushstring(L, name);
        LuaAPI.lua_insert(L, -(get + 1));
        return get + 1;
    }
    function db_getupvalue(L) {
        return auxupvalue(L, 1);
    }
    function db_setupvalue(L) {
        LuaAuxLib.luaL_checkany(L, 3);
        return auxupvalue(L, 0);
    }
    const KEY_HOOK = "h";
    const hooknames = ["call", "return", "line", "count", "tail return"];
    function hookf(L, ar) {
        LuaAPI.lua_pushlightuserdata(L, KEY_HOOK);
        LuaAPI.lua_rawget(L, Lua.LUA_REGISTRYINDEX);
        LuaAPI.lua_pushlightuserdata(L, L);
        LuaAPI.lua_rawget(L, -2);
        if (Lua.lua_isfunction(L, -1)) {
            LuaAPI.lua_pushstring(L, CLib.CharPtr.toCharPtr(hooknames[Conv.toInt(ar.event_)]));
            if (ar.currentline >= 0) {
                LuaAPI.lua_pushinteger(L, ar.currentline);
            }
            else {
                LuaAPI.lua_pushnil(L);
            }
            LuaLimits.lua_assert(LuaDebug.lua_getinfo(L, CLib.CharPtr.toCharPtr("lS"), ar));
            LuaAPI.lua_call(L, 2, 0);
        }
    }
    class hookf_delegate {
        exec(L, ar) {
            hookf(L, ar);
        }
    }
    LuaDebugLib.hookf_delegate = hookf_delegate;
    function makemask(smask, count) {
        let mask = 0;
        if (CLib.CharPtr.isNotEqual(CLib.strchr(smask, 99), null)) { // 'c'
            mask |= Lua.LUA_MASKCALL;
        }
        if (CLib.CharPtr.isNotEqual(CLib.strchr(smask, 114), null)) { // 'r'
            mask |= Lua.LUA_MASKRET;
        }
        if (CLib.CharPtr.isNotEqual(CLib.strchr(smask, 108), null)) { // 'l'
            mask |= Lua.LUA_MASKLINE;
        }
        if (count > 0) {
            mask |= Lua.LUA_MASKCOUNT;
        }
        return mask;
    }
    function unmakemask(mask, smask) {
        let i = 0;
        if ((mask & Lua.LUA_MASKCALL) !== 0) {
            smask.set(i++, 99); // 'c'
        }
        if ((mask & Lua.LUA_MASKRET) !== 0) {
            smask.set(i++, 114); // 'r'
        }
        if ((mask & Lua.LUA_MASKLINE) !== 0) {
            smask.set(i++, 108); // 'l'
        }
        smask.set(i, 0); // '\0'
        return smask;
    }
    function gethooktable(L) {
        LuaAPI.lua_pushlightuserdata(L, KEY_HOOK);
        LuaAPI.lua_rawget(L, Lua.LUA_REGISTRYINDEX);
        if (!Lua.lua_istable(L, -1)) {
            Lua.lua_pop(L, 1);
            LuaAPI.lua_createtable(L, 0, 1);
            LuaAPI.lua_pushlightuserdata(L, KEY_HOOK);
            LuaAPI.lua_pushvalue(L, -2);
            LuaAPI.lua_rawset(L, Lua.LUA_REGISTRYINDEX);
        }
    }
    function db_sethook(L) {
        const arg = Conv.newInts(1);
        let mask, count;
        let func;
        const L1 = getthread(L, arg); //out
        if (Lua.lua_isnoneornil(L, arg[0] + 1)) {
            LuaAPI.lua_settop(L, arg[0] + 1);
            func = null;
            mask = 0;
            count = 0; // turn off hooks 
        }
        else {
            const smask = LuaAuxLib.luaL_checkstring(L, arg[0] + 2);
            LuaAuxLib.luaL_checktype(L, arg[0] + 1, Lua.LUA_TFUNCTION);
            count = LuaAuxLib.luaL_optint(L, arg[0] + 3, 0);
            func = new hookf_delegate();
            mask = makemask(smask, count);
        }
        gethooktable(L);
        LuaAPI.lua_pushlightuserdata(L, L1);
        LuaAPI.lua_pushvalue(L, arg[0] + 1);
        LuaAPI.lua_rawset(L, -3); // set new hook 
        Lua.lua_pop(L, 1); // remove hook table 
        LuaDebug.lua_sethook(L1, func, mask, count); // set hooks 
        return 0;
    }
    function db_gethook(L) {
        const arg = Conv.newInts(1);
        const L1 = getthread(L, arg); //out
        const buff = CLib.CharPtr.toCharPtr(Conv.newChars(5));
        const mask = LuaDebug.lua_gethookmask(L1);
        const hook = LuaDebug.lua_gethook(L1);
        if (hook === null) { // no hook?
            LuaAPI.lua_pushnil(L);
        }
        else if (!(hook instanceof hookf_delegate)) { // external hook?
            Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("external hook"));
        }
        else {
            gethooktable(L);
            LuaAPI.lua_pushlightuserdata(L, L1);
            LuaAPI.lua_rawget(L, -2); // get hook
            LuaAPI.lua_remove(L, -2); // remove hook table
        }
        LuaAPI.lua_pushstring(L, unmakemask(mask, buff));
        LuaAPI.lua_pushinteger(L, LuaDebug.lua_gethookcount(L1));
        return 3;
    }
    function db_debug(L) {
        for (;;) {
            const buffer = CLib.CharPtr.toCharPtr(Conv.newChars(250));
            CLib.fputs(CLib.CharPtr.toCharPtr("lua_debug> "), CLib.stderr);
            if (CLib.CharPtr.isEqual(CLib.fgets(buffer, CLib.stdin), null) || CLib.strcmp(buffer, CLib.CharPtr.toCharPtr("cont\n")) === 0) {
                return 0;
            }
            if (LuaAuxLib.luaL_loadbuffer(L, buffer, CLib.strlen(buffer), CLib.CharPtr.toCharPtr("=(debug command)")) !== 0 || LuaAPI.lua_pcall(L, 0, 0, 0) !== 0) { //(uint)
                CLib.fputs(Lua.lua_tostring(L, -1), CLib.stderr);
                CLib.fputs(CLib.CharPtr.toCharPtr("\n"), CLib.stderr);
            }
            LuaAPI.lua_settop(L, 0); // remove eventual returns 
        }
    }
    LuaDebugLib.LEVELS1 = 12; // size of the first part of the stack 
    LuaDebugLib.LEVELS2 = 10; // size of the second part of the stack 
    function db_errorfb(L) {
        let level;
        let firstpart = true; // still before eventual `...' 
        const arg = Conv.newInts(1);
        const L1 = getthread(L, arg); //out
        const ar = new Lua.lua_Debug();
        if (LuaAPI.lua_isnumber(L, arg[0] + 2) !== 0) {
            level = Conv.toInt(LuaAPI.lua_tointeger(L, arg[0] + 2));
            Lua.lua_pop(L, 1);
        }
        else {
            level = (L === L1) ? 1 : 0; // level 0 may be this own function 
        }
        if (LuaAPI.lua_gettop(L) === arg[0]) {
            Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr(""));
        }
        else if (LuaAPI.lua_isstring(L, arg[0] + 1) === 0) {
            return 1; // message is not a string 
        }
        else {
            Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("\n"));
        }
        Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("stack traceback:"));
        while (LuaDebug.lua_getstack(L1, level++, ar) !== 0) {
            if (level > LuaDebugLib.LEVELS1 && firstpart) {
                // no more than `LEVELS2' more levels? 
                if (LuaDebug.lua_getstack(L1, level + LuaDebugLib.LEVELS2, ar) === 0) {
                    level--; // keep going 
                }
                else {
                    Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("\n\t...")); // too many levels 
                    while (LuaDebug.lua_getstack(L1, level + LuaDebugLib.LEVELS2, ar) !== 0) { // find last levels 
                        level++;
                    }
                }
                firstpart = false;
                continue;
            }
            Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("\n\t"));
            LuaDebug.lua_getinfo(L1, CLib.CharPtr.toCharPtr("Snl"), ar);
            LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s:"), ar.short_src);
            if (ar.currentline > 0) {
                LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%d:"), ar.currentline);
            }
            if (CLib.CharPtr.isNotEqualChar(ar.namewhat, 0)) { // is there a name? 
                LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr(" in function " + LuaConf.getLUA_QS()), ar.name);
            }
            else {
                if (CLib.CharPtr.isEqualChar(ar.what, 109)) { // main? 'm'
                    LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr(" in main chunk"));
                }
                else if (CLib.CharPtr.isEqualChar(ar.what, 67) || CLib.CharPtr.isEqualChar(ar.what, 116)) { // 'C', 't'
                    Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr(" ?")); // C function or tail call 
                }
                else {
                    LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr(" in function <%s:%d>"), ar.short_src, ar.linedefined);
                }
            }
            LuaAPI.lua_concat(L, LuaAPI.lua_gettop(L) - arg[0]);
        }
        LuaAPI.lua_concat(L, LuaAPI.lua_gettop(L) - arg[0]);
        return 1;
    }
    // NOTE: this class is declared before `dblib` because the array's static
    // initializer constructs it (see CONVERSION_GUIDE section 9).
    class LuaDebugLib_delegate {
        constructor(name) {
            this.name = name;
        }
        exec(L) {
            if (("db_debug") === this.name) {
                return db_debug(L);
            }
            else if (("db_getfenv") === this.name) {
                return db_getfenv(L);
            }
            else if (("db_gethook") === this.name) {
                return db_gethook(L);
            }
            else if (("db_getinfo") === this.name) {
                return db_getinfo(L);
            }
            else if (("db_getlocal") === this.name) {
                return db_getlocal(L);
            }
            else if (("db_getregistry") === this.name) {
                return db_getregistry(L);
            }
            else if (("db_getmetatable") === this.name) {
                return db_getmetatable(L);
            }
            else if (("db_getupvalue") === this.name) {
                return db_getupvalue(L);
            }
            else if (("db_setfenv") === this.name) {
                return db_setfenv(L);
            }
            else if (("db_sethook") === this.name) {
                return db_sethook(L);
            }
            else if (("db_setlocal") === this.name) {
                return db_setlocal(L);
            }
            else if (("db_setmetatable") === this.name) {
                return db_setmetatable(L);
            }
            else if (("db_setupvalue") === this.name) {
                return db_setupvalue(L);
            }
            else if (("db_errorfb") === this.name) {
                return db_errorfb(L);
            }
            else {
                return 0;
            }
        }
    }
    LuaDebugLib.LuaDebugLib_delegate = LuaDebugLib_delegate;
    const dblib = [
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("debug"), new LuaDebugLib_delegate("db_debug")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("getfenv"), new LuaDebugLib_delegate("db_getfenv")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("gethook"), new LuaDebugLib_delegate("db_gethook")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("getinfo"), new LuaDebugLib_delegate("db_getinfo")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("getlocal"), new LuaDebugLib_delegate("db_getlocal")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("getregistry"), new LuaDebugLib_delegate("db_getregistry")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("getmetatable"), new LuaDebugLib_delegate("db_getmetatable")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("getupvalue"), new LuaDebugLib_delegate("db_getupvalue")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("setfenv"), new LuaDebugLib_delegate("db_setfenv")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("sethook"), new LuaDebugLib_delegate("db_sethook")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("setlocal"), new LuaDebugLib_delegate("db_setlocal")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("setmetatable"), new LuaDebugLib_delegate("db_setmetatable")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("setupvalue"), new LuaDebugLib_delegate("db_setupvalue")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("traceback"), new LuaDebugLib_delegate("db_errorfb")),
        new LuaAuxLib.luaL_Reg(null, null)
    ];
    function luaopen_debug(L) {
        LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_DBLIBNAME), dblib);
        return 1;
    }
    LuaDebugLib.luaopen_debug = luaopen_debug;
})(LuaDebugLib || (LuaDebugLib = {}));
// Java LuaLoadLib.java
//
// ** $Id: loadlib.c,v 1.52.1.3 2008/08/06 13:29:28 roberto Exp $
// ** Dynamic library loader for Lua
// ** See Copyright Notice in lua.h
// **
// ** This module contains an implementation of loadlib for Unix systems
// ** that have dlfcn, an implementation for Darwin (Mac OS X), an
// ** implementation for Windows, and a stub for other systems.
//
var LuaLoadLib;
(function (LuaLoadLib) {
    // prefix for open functions in C libraries
    LuaLoadLib.LUA_POF = "luaopen_";
    // separator for open functions in C libraries
    LuaLoadLib.LUA_OFSEP = "_";
    LuaLoadLib.LIBPREFIX = "LOADLIB: ";
    LuaLoadLib.POF = LuaLoadLib.LUA_POF;
    LuaLoadLib.LIB_FAIL = "open";
    // error codes for ll_loadfunc
    LuaLoadLib.ERRLIB = 1;
    LuaLoadLib.ERRFUNC = 2;
    function setprogdir(L) {
        const buff = CLib.CharPtr.toCharPtr(StreamProxy.GetCurrentDirectory());
        LuaAuxLib.luaL_gsub(L, Lua.lua_tostring(L, -1), CLib.CharPtr.toCharPtr(LuaConf.LUA_EXECDIR), buff);
        LuaAPI.lua_remove(L, -2); // remove original string
    }
    LuaLoadLib.setprogdir = setprogdir;
    ///#else
    //
    // ** {======================================================
    // ** Fallback for other systems
    // ** =======================================================
    ///#undef LIB_FAIL
    ///#define LIB_FAIL	"absent"
    LuaLoadLib.DLMSG = "dynamic libraries not enabled; check your Lua installation";
    function ll_unloadlib(lib) {
        //(void)lib;  /* to avoid warnings */
    }
    LuaLoadLib.ll_unloadlib = ll_unloadlib;
    function ll_load(L, path) {
        //(void)path;  /* to avoid warnings */
        Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr(LuaLoadLib.DLMSG));
        return null;
    }
    LuaLoadLib.ll_load = ll_load;
    function ll_sym(L, lib, sym) {
        //(void)lib; (void)sym;  /* to avoid warnings */
        Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr(LuaLoadLib.DLMSG));
        return null;
    }
    LuaLoadLib.ll_sym = ll_sym;
    // }======================================================
    ///#endif
    function ll_register(L, path) {
        // todo: the whole usage of plib here is wrong, fix it - mjf
        //void **plib;
        let plib = null;
        LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s%s"), LuaLoadLib.LIBPREFIX, path);
        LuaAPI.lua_gettable(L, Lua.LUA_REGISTRYINDEX); // check library in registry?
        if (!Lua.lua_isnil(L, -1)) { // is there an entry?
            plib = LuaAPI.lua_touserdata(L, -1);
        }
        else {
            // no entry yet; create one
            Lua.lua_pop(L, 1);
            //plib = lua_newuserdata(L, (uint)Marshal.SizeOf(plib));
            //plib[0] = null;
            LuaAuxLib.luaL_getmetatable(L, CLib.CharPtr.toCharPtr("_LOADLIB"));
            LuaAPI.lua_setmetatable(L, -2);
            LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("%s%s"), LuaLoadLib.LIBPREFIX, path);
            LuaAPI.lua_pushvalue(L, -2);
            LuaAPI.lua_settable(L, Lua.LUA_REGISTRYINDEX);
        }
        return plib;
    }
    //
    // ** __gc tag method: calls library's `ll_unloadlib' function with the lib
    // ** handle
    //
    function gctm(L) {
        let lib = LuaAuxLib.luaL_checkudata(L, 1, CLib.CharPtr.toCharPtr("_LOADLIB"));
        if (lib !== null) {
            ll_unloadlib(lib);
        }
        lib = null; // mark library as closed
        return 0;
    }
    function ll_loadfunc(L, path, sym) {
        let reg = ll_register(L, path);
        if (reg === null) {
            reg = ll_load(L, path);
        }
        if (reg === null) {
            return LuaLoadLib.ERRLIB; // unable to load library
        }
        else {
            const f = ll_sym(L, reg, sym);
            if (f === null) {
                return LuaLoadLib.ERRFUNC; // unable to find function
            }
            Lua.lua_pushcfunction(L, f);
            return 0; // return function
        }
    }
    function ll_loadlib(L) {
        const path = LuaAuxLib.luaL_checkstring(L, 1);
        const init = LuaAuxLib.luaL_checkstring(L, 2);
        const stat = ll_loadfunc(L, path, init);
        if (stat === 0) { // no errors?
            return 1; // return the loaded function
        }
        else { // error; error message is on stack top
            LuaAPI.lua_pushnil(L);
            LuaAPI.lua_insert(L, -2);
            LuaAPI.lua_pushstring(L, (stat === LuaLoadLib.ERRLIB) ? CLib.CharPtr.toCharPtr(LuaLoadLib.LIB_FAIL) : CLib.CharPtr.toCharPtr("init"));
            return 3; // return nil, error message, and where
        }
    }
    //
    // ** {======================================================
    // ** 'require' function
    // ** =======================================================
    function readable(filename) {
        const f = CLib.fopen(filename, CLib.CharPtr.toCharPtr("r")); // try to open file
        if (f === null) { // open failed
            return 0;
        }
        CLib.fclose(f);
        return 1;
    }
    function pushnexttemplate(L, path) {
        let l;
        while (path.get(0) === LuaConf.LUA_PATHSEP.charCodeAt(0)) {
            path = path.next(); // skip separators
        }
        if (path.get(0) === 0) {
            return null; // no more templates
        }
        l = CLib.strchr(path, LuaConf.LUA_PATHSEP.charCodeAt(0)); // find next separator
        if (CLib.CharPtr.isEqual(l, null)) {
            l = CLib.CharPtr.plus(path, CLib.strlen(path));
        }
        LuaAPI.lua_pushlstring(L, path, CLib.CharPtr.minus(l, path)); // template  - (uint)
        return l;
    }
    function findfile(L, name, pname) {
        let path;
        name = LuaAuxLib.luaL_gsub(L, name, CLib.CharPtr.toCharPtr("."), CLib.CharPtr.toCharPtr(LuaConf.LUA_DIRSEP));
        LuaAPI.lua_getfield(L, Lua.LUA_ENVIRONINDEX, pname);
        path = Lua.lua_tostring(L, -1);
        if (CLib.CharPtr.isEqual(path, null)) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("package.%s") + " must be a string"), pname);
        }
        Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("")); // error accumulator
        while (CLib.CharPtr.isNotEqual((path = pushnexttemplate(L, path)), null)) {
            let filename;
            filename = LuaAuxLib.luaL_gsub(L, Lua.lua_tostring(L, -1), CLib.CharPtr.toCharPtr(LuaConf.LUA_PATH_MARK), name);
            LuaAPI.lua_remove(L, -2); // remove path template
            if (readable(filename) !== 0) { // does file exist and is readable?
                return filename; // return that file name
            }
            LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("\n\tno file " + LuaConf.getLUA_QS()), filename);
            LuaAPI.lua_remove(L, -2); // remove file name
            LuaAPI.lua_concat(L, 2); // add entry to possible error message
        }
        return null; // not found
    }
    function loaderror(L, filename) {
        LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("error loading module " + LuaConf.getLUA_QS() + " from file " + LuaConf.getLUA_QS() + ":\n\t%s"), Lua.lua_tostring(L, 1), filename, Lua.lua_tostring(L, -1));
    }
    function loader_Lua(L) {
        let filename;
        const name = LuaAuxLib.luaL_checkstring(L, 1);
        filename = findfile(L, name, CLib.CharPtr.toCharPtr("path"));
        if (CLib.CharPtr.isEqual(filename, null)) {
            return 1; // library not found in this path
        }
        if (LuaAuxLib.luaL_loadfile(L, filename) !== 0) {
            loaderror(L, filename);
        }
        return 1; // library loaded successfully
    }
    function mkfuncname(L, modname) {
        let funcname;
        const mark = CLib.strchr(modname, LuaConf.LUA_IGMARK.charCodeAt(0));
        if (CLib.CharPtr.isNotEqual(mark, null)) {
            modname = CLib.CharPtr.plus(mark, 1);
        }
        funcname = LuaAuxLib.luaL_gsub(L, modname, CLib.CharPtr.toCharPtr("."), CLib.CharPtr.toCharPtr(LuaLoadLib.LUA_OFSEP));
        funcname = LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr(LuaLoadLib.POF + "%s"), funcname);
        LuaAPI.lua_remove(L, -2); // remove 'gsub' result
        return funcname;
    }
    function loader_C(L) {
        let funcname;
        const name = LuaAuxLib.luaL_checkstring(L, 1);
        const filename = findfile(L, name, CLib.CharPtr.toCharPtr("cpath"));
        if (CLib.CharPtr.isEqual(filename, null)) {
            return 1; // library not found in this path
        }
        funcname = mkfuncname(L, name);
        if (ll_loadfunc(L, filename, funcname) !== 0) {
            loaderror(L, filename);
        }
        return 1; // library loaded successfully
    }
    function loader_Croot(L) {
        let funcname;
        let filename;
        const name = LuaAuxLib.luaL_checkstring(L, 1);
        const p = CLib.strchr(name, 46); // '.'
        let stat;
        if (CLib.CharPtr.isEqual(p, null)) {
            return 0; // is root
        }
        LuaAPI.lua_pushlstring(L, name, CLib.CharPtr.minus(p, name)); //(uint)
        filename = findfile(L, Lua.lua_tostring(L, -1), CLib.CharPtr.toCharPtr("cpath"));
        if (CLib.CharPtr.isEqual(filename, null)) {
            return 1; // root not found
        }
        funcname = mkfuncname(L, name);
        if ((stat = ll_loadfunc(L, filename, funcname)) !== 0) {
            if (stat !== LuaLoadLib.ERRFUNC) {
                loaderror(L, filename); // real error
            }
            LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("\n\tno module " + LuaConf.getLUA_QS() + " in file " + LuaConf.getLUA_QS()), name, filename);
            return 1; // function not found
        }
        return 1;
    }
    function loader_preload(L) {
        const name = LuaAuxLib.luaL_checkstring(L, 1);
        LuaAPI.lua_getfield(L, Lua.LUA_ENVIRONINDEX, CLib.CharPtr.toCharPtr("preload"));
        if (!Lua.lua_istable(L, -1)) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("package.preload") + " must be a table"));
        }
        LuaAPI.lua_getfield(L, -1, name);
        if (Lua.lua_isnil(L, -1)) { // not found?
            LuaAPI.lua_pushfstring(L, CLib.CharPtr.toCharPtr("\n\tno field package.preload['%s']"), name);
        }
        return 1;
    }
    LuaLoadLib.sentinel = {};
    function ll_require(L) {
        const name = LuaAuxLib.luaL_checkstring(L, 1);
        let i;
        LuaAPI.lua_settop(L, 1); // _LOADED table will be at index 2
        LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, CLib.CharPtr.toCharPtr("_LOADED"));
        LuaAPI.lua_getfield(L, 2, name);
        if (LuaAPI.lua_toboolean(L, -1) !== 0) {
            // is it there?
            if (LuaAPI.lua_touserdata(L, -1) === LuaLoadLib.sentinel) { // check loops
                LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("loop or previous error loading module " + LuaConf.getLUA_QS()), name);
            }
            return 1; // package is already loaded
        }
        // else must load it; iterate over available loaders
        LuaAPI.lua_getfield(L, Lua.LUA_ENVIRONINDEX, CLib.CharPtr.toCharPtr("loaders"));
        if (!Lua.lua_istable(L, -1)) {
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("package.loaders") + " must be a table"));
        }
        Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr("")); // error message accumulator
        for (i = 1;; i++) {
            LuaAPI.lua_rawgeti(L, -2, i); // get a loader
            if (Lua.lua_isnil(L, -1)) {
                LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("module " + LuaConf.getLUA_QS() + " not found:%s"), name, Lua.lua_tostring(L, -2));
            }
            LuaAPI.lua_pushstring(L, name);
            LuaAPI.lua_call(L, 1, 1); // call it
            if (Lua.lua_isfunction(L, -1)) { // did it find module?
                break; // module loaded successfully
            }
            else if (LuaAPI.lua_isstring(L, -1) !== 0) { // loader returned error message?
                LuaAPI.lua_concat(L, 2); // accumulate it
            }
            else {
                Lua.lua_pop(L, 1);
            }
        }
        LuaAPI.lua_pushlightuserdata(L, LuaLoadLib.sentinel);
        LuaAPI.lua_setfield(L, 2, name); // _LOADED[name] = sentinel
        LuaAPI.lua_pushstring(L, name); // pass name as argument to module
        LuaAPI.lua_call(L, 1, 1); // run loaded module
        if (!Lua.lua_isnil(L, -1)) { // non-nil return?
            LuaAPI.lua_setfield(L, 2, name); // _LOADED[name] = returned value
        }
        LuaAPI.lua_getfield(L, 2, name);
        if (LuaAPI.lua_touserdata(L, -1) === LuaLoadLib.sentinel) {
            // module did not set a value?
            LuaAPI.lua_pushboolean(L, 1); // use true as result
            LuaAPI.lua_pushvalue(L, -1); // extra copy to be returned
            LuaAPI.lua_setfield(L, 2, name); // _LOADED[name] = true
        }
        return 1;
    }
    LuaLoadLib.ll_require = ll_require;
    // }======================================================
    //
    // ** {======================================================
    // ** 'module' function
    // ** =======================================================
    function setfenv(L) {
        const ar = new Lua.lua_Debug();
        if (LuaDebug.lua_getstack(L, 1, ar) === 0 || LuaDebug.lua_getinfo(L, CLib.CharPtr.toCharPtr("f"), ar) === 0 || LuaAPI.lua_iscfunction(L, -1)) { // get calling function
            LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("module") + " not called from a Lua function"));
        }
        LuaAPI.lua_pushvalue(L, -2);
        LuaAPI.lua_setfenv(L, -2);
        Lua.lua_pop(L, 1);
    }
    function dooptions(L, n) {
        let i;
        for (i = 2; i <= n; i++) {
            LuaAPI.lua_pushvalue(L, i); // get option (a function)
            LuaAPI.lua_pushvalue(L, -2); // module
            LuaAPI.lua_call(L, 1, 0);
        }
    }
    function modinit(L, modname) {
        let dot;
        LuaAPI.lua_pushvalue(L, -1);
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("_M")); // module._M = module
        LuaAPI.lua_pushstring(L, modname);
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("_NAME"));
        dot = CLib.strrchr(modname, 46); // look for last dot in module name
        if (CLib.CharPtr.isEqual(dot, null)) {
            dot = modname;
        }
        else {
            dot = dot.next();
        }
        // set _PACKAGE as package name (full module name minus last part)
        LuaAPI.lua_pushlstring(L, modname, CLib.CharPtr.minus(dot, modname)); //(uint)
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("_PACKAGE"));
    }
    function ll_module(L) {
        const modname = LuaAuxLib.luaL_checkstring(L, 1);
        const loaded = LuaAPI.lua_gettop(L) + 1; // index of _LOADED table
        LuaAPI.lua_getfield(L, Lua.LUA_REGISTRYINDEX, CLib.CharPtr.toCharPtr("_LOADED"));
        LuaAPI.lua_getfield(L, loaded, modname); // get _LOADED[modname]
        if (!Lua.lua_istable(L, -1)) {
            // not found?
            Lua.lua_pop(L, 1); // remove previous result
            // try global variable (and create one if it does not exist)
            if (CLib.CharPtr.isNotEqual(LuaAuxLib.luaL_findtable(L, Lua.LUA_GLOBALSINDEX, modname, 1), null)) {
                return LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("name conflict for module " + LuaConf.getLUA_QS()), modname);
            }
            LuaAPI.lua_pushvalue(L, -1);
            LuaAPI.lua_setfield(L, loaded, modname); // _LOADED[modname] = new table
        }
        // check whether table already has a _NAME field
        LuaAPI.lua_getfield(L, -1, CLib.CharPtr.toCharPtr("_NAME"));
        if (!Lua.lua_isnil(L, -1)) { // is table an initialized module?
            Lua.lua_pop(L, 1);
        }
        else {
            // no; initialize it
            Lua.lua_pop(L, 1);
            modinit(L, modname);
        }
        LuaAPI.lua_pushvalue(L, -1);
        setfenv(L);
        dooptions(L, loaded - 1);
        return 0;
    }
    function ll_seeall(L) {
        LuaAuxLib.luaL_checktype(L, 1, Lua.LUA_TTABLE);
        if (LuaAPI.lua_getmetatable(L, 1) === 0) {
            LuaAPI.lua_createtable(L, 0, 1); // create new metatable
            LuaAPI.lua_pushvalue(L, -1);
            LuaAPI.lua_setmetatable(L, 1);
        }
        LuaAPI.lua_pushvalue(L, Lua.LUA_GLOBALSINDEX);
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("__index")); // mt.__index = _G
        return 0;
    }
    // }======================================================
    // auxiliary mark (for internal use)
    LuaLoadLib.AUXMARK = String.fromCharCode(1);
    function setpath(L, fieldname, envname, def) {
        let path = CLib.getenv(envname);
        if (CLib.CharPtr.isEqual(path, null)) { // no environment variable?
            LuaAPI.lua_pushstring(L, def); // use default
        }
        else {
            // replace ";;" by ";AUXMARK;" and then AUXMARK by default path
            path = LuaAuxLib.luaL_gsub(L, path, CLib.CharPtr.toCharPtr(LuaConf.LUA_PATHSEP + LuaConf.LUA_PATHSEP), CLib.CharPtr.toCharPtr(LuaConf.LUA_PATHSEP + LuaLoadLib.AUXMARK + LuaConf.LUA_PATHSEP));
            LuaAuxLib.luaL_gsub(L, path, CLib.CharPtr.toCharPtr(LuaLoadLib.AUXMARK), def);
            LuaAPI.lua_remove(L, -2);
        }
        setprogdir(L);
        LuaAPI.lua_setfield(L, -2, fieldname);
    }
    //
    // The delegate class is declared before the static arrays (`pk_funcs`,
    // `ll_funcs`, `loaders`) because those arrays construct it at
    // namespace-initialisation time.  Its methods may call the functions
    // above; function declarations are hoisted inside the namespace.
    //
    class LuaLoadLib_delegate {
        constructor(name) {
            this.name = name;
        }
        exec(L) {
            if (("ll_loadlib") === this.name) {
                return ll_loadlib(L);
            }
            else if (("ll_seeall") === this.name) {
                return ll_seeall(L);
            }
            else if (("ll_module") === this.name) {
                return ll_module(L);
            }
            else if (("ll_require") === this.name) {
                return ll_require(L);
            }
            else if (("loader_preload") === this.name) {
                return loader_preload(L);
            }
            else if (("loader_Lua") === this.name) {
                return loader_Lua(L);
            }
            else if (("loader_C") === this.name) {
                return loader_C(L);
            }
            else if (("loader_Croot") === this.name) {
                return loader_Croot(L);
            }
            else if (("gctm") === this.name) {
                return gctm(L);
            }
            else {
                return 0;
            }
        }
    }
    LuaLoadLib.LuaLoadLib_delegate = LuaLoadLib_delegate;
    const pk_funcs = [
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("loadlib"), new LuaLoadLib_delegate("ll_loadlib")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("seeall"), new LuaLoadLib_delegate("ll_seeall")),
        new LuaAuxLib.luaL_Reg(null, null)
    ];
    const ll_funcs = [
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("module"), new LuaLoadLib_delegate("ll_module")),
        new LuaAuxLib.luaL_Reg(CLib.CharPtr.toCharPtr("require"), new LuaLoadLib_delegate("ll_require")),
        new LuaAuxLib.luaL_Reg(null, null)
    ];
    LuaLoadLib.loaders = [new LuaLoadLib_delegate("loader_preload"), new LuaLoadLib_delegate("loader_Lua"), new LuaLoadLib_delegate("loader_C"), new LuaLoadLib_delegate("loader_Croot"), null];
    function luaopen_package(L) {
        let i;
        // create new type _LOADLIB
        LuaAuxLib.luaL_newmetatable(L, CLib.CharPtr.toCharPtr("_LOADLIB"));
        Lua.lua_pushcfunction(L, new LuaLoadLib_delegate("gctm"));
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("__gc"));
        // create `package' table
        LuaAuxLib.luaL_register(L, CLib.CharPtr.toCharPtr(LuaLib.LUA_LOADLIBNAME), pk_funcs);
        ///#if LUA_COMPAT_LOADLIB
        //			lua_getfield(L, -1, "loadlib");
        //			lua_setfield(L, LUA_GLOBALSINDEX, "loadlib");
        ///#endif
        LuaAPI.lua_pushvalue(L, -1);
        LuaAPI.lua_replace(L, Lua.LUA_ENVIRONINDEX);
        // create `loaders' table
        LuaAPI.lua_createtable(L, 0, LuaLoadLib.loaders.length - 1);
        // fill it with pre-defined loaders
        for (i = 0; LuaLoadLib.loaders[i] !== null; i++) {
            Lua.lua_pushcfunction(L, LuaLoadLib.loaders[i]);
            LuaAPI.lua_rawseti(L, -2, i + 1);
        }
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("loaders")); // put it in field `loaders'
        setpath(L, CLib.CharPtr.toCharPtr("path"), CLib.CharPtr.toCharPtr(LuaConf.LUA_PATH), CLib.CharPtr.toCharPtr(LuaConf.LUA_PATH_DEFAULT)); // set field `path'
        setpath(L, CLib.CharPtr.toCharPtr("cpath"), CLib.CharPtr.toCharPtr(LuaConf.LUA_CPATH), CLib.CharPtr.toCharPtr(LuaConf.LUA_CPATH_DEFAULT)); // set field `cpath'
        // store config information
        Lua.lua_pushliteral(L, CLib.CharPtr.toCharPtr(LuaConf.LUA_DIRSEP + "\n" + LuaConf.LUA_PATHSEP + "\n" + LuaConf.LUA_PATH_MARK + "\n" + LuaConf.LUA_EXECDIR + "\n" + LuaConf.LUA_IGMARK));
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("config"));
        // set field `loaded'
        LuaAuxLib.luaL_findtable(L, Lua.LUA_REGISTRYINDEX, CLib.CharPtr.toCharPtr("_LOADED"), 2);
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("loaded"));
        // set field `preload'
        Lua.lua_newtable(L);
        LuaAPI.lua_setfield(L, -2, CLib.CharPtr.toCharPtr("preload"));
        LuaAPI.lua_pushvalue(L, Lua.LUA_GLOBALSINDEX);
        LuaAuxLib.luaL_register(L, null, ll_funcs); // open lib into global table
        Lua.lua_pop(L, 1);
        return 1; // return 'package' table
    }
    LuaLoadLib.luaopen_package = luaopen_package;
})(LuaLoadLib || (LuaLoadLib = {}));
// Java LuaInit.java
var LuaInit;
(function (LuaInit) {
    class LuaInit_delegate {
        constructor(name) {
            this.name = name;
        }
        exec(L) {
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
    LuaInit.LuaInit_delegate = LuaInit_delegate;
    const lualibs = [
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
    function luaL_openlibs(L) {
        for (let i = 0; i < lualibs.length - 1; i++) {
            const lib = lualibs[i];
            Lua.lua_pushcfunction(L, lib.func);
            LuaAPI.lua_pushstring(L, lib.name);
            LuaAPI.lua_call(L, 1, 0);
        }
    }
    LuaInit.luaL_openlibs = luaL_openlibs;
})(LuaInit || (LuaInit = {}));
// Java LuaDump.java
var LuaDump;
(function (LuaDump) {
    class DumpState {
        constructor() {
            this.L = null;
            this.writer = null;
            this.data = null;
            this.strip = 0;
            this.status = 0;
        }
    }
    LuaDump.DumpState = DumpState;
    function DumpMem(b, D, t) {
        const bytes = t.ObjToBytes(b);
        const ch = Conv.newChars(bytes.length);
        for (let i = 0; i < bytes.length; i++) {
            ch[i] = Conv.toChar(bytes[i]);
        }
        const str = CLib.CharPtr.toCharPtr(ch);
        DumpBlock(str, str.chars.length, D);
    }
    LuaDump.DumpMem = DumpMem;
    function DumpMem_int(b, n, D, t) {
        ClassType.Assert(b.length === n);
        for (let i = 0; i < n; i++) {
            DumpMem(b[i], D, t);
        }
    }
    LuaDump.DumpMem_int = DumpMem_int;
    function DumpMem_long(b, n, D, t) {
        ClassType.Assert(b.length === n);
        for (let i = 0; i < n; i++) {
            DumpMem(b[i], D, t);
        }
    }
    LuaDump.DumpMem_long = DumpMem_long;
    function DumpVar(x, D, t) {
        DumpMem(x, D, t);
    }
    LuaDump.DumpVar = DumpVar;
    function DumpBlock(b, size, D) {
        if (D.status === 0) {
            LuaLimits.lua_unlock(D.L);
            D.status = D.writer.exec(D.L, b, size, D.data);
            LuaLimits.lua_lock(D.L);
        }
    }
    function DumpChar(y, D) {
        const x = Conv.toChar(y);
        DumpVar(x, D, new ClassType(ClassType.TYPE_CHAR));
    }
    function DumpInt(x, D) {
        DumpVar(x, D, new ClassType(ClassType.TYPE_INT));
    }
    function DumpNumber(x, D) {
        DumpVar(x, D, new ClassType(ClassType.TYPE_DOUBLE));
    }
    function DumpVector_int(b, n, D, t) {
        DumpInt(n, D);
        DumpMem_int(b, n, D, t);
    }
    function DumpVector_long(b, n, D, t) {
        DumpInt(n, D);
        DumpMem_long(b, n, D, t);
    }
    function DumpString(s, D) {
        if (s == null || CLib.CharPtr.isEqual(LuaObject.getstr(s), null)) {
            const size = 0; //uint
            DumpVar(size, D, new ClassType(ClassType.TYPE_INT));
        }
        else {
            const size = s.getTsv().len + 1; // include trailing '\0'
            DumpVar(size, D, new ClassType(ClassType.TYPE_INT));
            DumpBlock(LuaObject.getstr(s), size, D);
        }
    }
    function DumpCode(f, D) {
        DumpVector_long(f.code, f.sizecode, D, new ClassType(ClassType.TYPE_LONG));
    }
    function DumpConstants(f, D) {
        let i;
        let n = f.sizek;
        DumpInt(n, D);
        for (i = 0; i < n; i++) {
            const o = f.k[i];
            DumpChar(LuaObject.ttype(o), D);
            switch (LuaObject.ttype(o)) {
                case Lua.LUA_TNIL: {
                    break;
                }
                case Lua.LUA_TBOOLEAN: {
                    DumpChar(LuaObject.bvalue(o), D);
                    break;
                }
                case Lua.LUA_TNUMBER: {
                    DumpNumber(LuaObject.nvalue(o), D);
                    break;
                }
                case Lua.LUA_TSTRING: {
                    DumpString(LuaObject.rawtsvalue(o), D);
                    break;
                }
                default: {
                    LuaLimits.lua_assert(0); // cannot happen
                    break;
                }
            }
        }
        n = f.sizep;
        DumpInt(n, D);
        for (i = 0; i < n; i++) {
            DumpFunction(f.p[i], f.source, D);
        }
    }
    function DumpDebug(f, D) {
        let i;
        let n = (D.strip !== 0) ? 0 : f.sizelineinfo;
        DumpVector_int(f.lineinfo, n, D, new ClassType(ClassType.TYPE_INT));
        n = (D.strip !== 0) ? 0 : f.sizelocvars;
        DumpInt(n, D);
        for (i = 0; i < n; i++) {
            DumpString(f.locvars[i].varname, D);
            DumpInt(f.locvars[i].startpc, D);
            DumpInt(f.locvars[i].endpc, D);
        }
        n = (D.strip !== 0) ? 0 : f.sizeupvalues;
        DumpInt(n, D);
        for (i = 0; i < n; i++) {
            DumpString(f.upvalues[i], D);
        }
    }
    function DumpFunction(f, p, D) {
        DumpString(((f.source === p) || (D.strip !== 0)) ? null : f.source, D);
        DumpInt(f.linedefined, D);
        DumpInt(f.lastlinedefined, D);
        DumpChar(f.nups, D);
        DumpChar(f.numparams, D);
        DumpChar(f.is_vararg, D);
        DumpChar(f.maxstacksize, D);
        DumpCode(f, D);
        DumpConstants(f, D);
        DumpDebug(f, D);
    }
    function DumpHeader(D) {
        const h = CLib.CharPtr.toCharPtr(Conv.newChars(LuaUndump.LUAC_HEADERSIZE));
        LuaUndump.luaU_header(h);
        DumpBlock(h, LuaUndump.LUAC_HEADERSIZE, D);
    }
    // dump Lua function as precompiled chunk
    function luaU_dump(L, f, w, data, strip) {
        const D = new DumpState();
        D.L = L;
        D.writer = w;
        D.data = data;
        D.strip = strip;
        D.status = 0;
        DumpHeader(D);
        DumpFunction(f, null, D);
        return D.status;
    }
    LuaDump.luaU_dump = luaU_dump;
})(LuaDump || (LuaDump = {}));
// Java LuaUndump.java
var LuaUndump;
(function (LuaUndump) {
    // for header of binary files -- this is Lua 5.1
    LuaUndump.LUAC_VERSION = 0x51;
    // for header of binary files -- this is the official format
    LuaUndump.LUAC_FORMAT = 0;
    // size of header of binary files
    LuaUndump.LUAC_HEADERSIZE = 12;
    class LoadState {
        constructor() {
            this.L = null;
            this.Z = null;
            this.b = null;
            this.name = null;
        }
    }
    LuaUndump.LoadState = LoadState;
    function IF(c, s) {
    }
    LuaUndump.IF = IF;
    function error(S, why) {
        LuaObject.luaO_pushfstring(S.L, CLib.CharPtr.toCharPtr("%s: %s in precompiled chunk"), S.name, why);
        LuaDo.luaD_throw(S.L, Lua.LUA_ERRSYNTAX);
    }
    function LoadMem(S, t, n) {
        if (n === undefined) {
            const size = t.GetMarshalSizeOf();
            const str = CLib.CharPtr.toCharPtr(Conv.newChars(size));
            LoadBlock(S, str, size);
            const bytes = Conv.newInts(str.chars.length);
            for (let i = 0; i < str.chars.length; i++) {
                bytes[i] = Conv.toByte(str.chars[i]);
            }
            const b = t.bytesToObj(bytes);
            return b;
        }
        const array = new Array(n).fill(null);
        for (let i = 0; i < n; i++) {
            array[i] = LoadMem(S, t);
        }
        return t.ToArray(array);
    }
    LuaUndump.LoadMem = LoadMem;
    function LoadByte(S) {
        return Conv.toByte(LoadChar(S));
    }
    LuaUndump.LoadByte = LoadByte;
    function LoadVar(S, t) {
        return LoadMem(S, t);
    }
    LuaUndump.LoadVar = LoadVar;
    function LoadVector(S, t, n) {
        return LoadMem(S, t, n);
    }
    LuaUndump.LoadVector = LoadVector;
    function LoadBlock(S, b, size) {
        const r = LuaZIO.luaZ_read(S.Z, b, size);
        IF(r !== 0, "unexpected end");
    }
    function LoadChar(S) {
        return Conv.toChar(LoadVar(S, new ClassType(ClassType.TYPE_CHAR)));
    }
    function LoadInt(S) {
        const x = Conv.toInt(LoadVar(S, new ClassType(ClassType.TYPE_INT)));
        IF(x < 0, "bad integer");
        return x;
    }
    function LoadNumber(S) {
        return Number(LoadVar(S, new ClassType(ClassType.TYPE_DOUBLE)));
    }
    function LoadString(S) {
        const size = Conv.toInt(LoadVar(S, new ClassType(ClassType.TYPE_INT)));
        if (size === 0) {
            return null;
        }
        else {
            const s = LuaZIO.luaZ_openspace(S.L, S.b, size);
            LoadBlock(S, s, Conv.toInt(size));
            return LuaString.luaS_newlstr(S.L, s, size - 1); // remove trailing '\0'
        }
    }
    function LoadCode(S, f) {
        const n = LoadInt(S);
        f.code = LuaMem.luaM_newvector_long(S.L, n, new ClassType(ClassType.TYPE_LONG));
        f.sizecode = n;
        f.code = LoadVector(S, new ClassType(ClassType.TYPE_LONG), n);
    }
    function LoadConstants(S, f) {
        let i;
        let n = LoadInt(S);
        f.k = LuaMem.luaM_newvector_TValue(S.L, n, new ClassType(ClassType.TYPE_TVALUE));
        f.sizek = n;
        for (i = 0; i < n; i++) {
            LuaObject.setnilvalue(f.k[i]);
        }
        for (i = 0; i < n; i++) {
            const o = f.k[i];
            const t = LoadChar(S);
            switch (t) {
                case Lua.LUA_TNIL: {
                    LuaObject.setnilvalue(o);
                    break;
                }
                case Lua.LUA_TBOOLEAN: {
                    LuaObject.setbvalue(o, LoadChar(S));
                    break;
                }
                case Lua.LUA_TNUMBER: {
                    LuaObject.setnvalue(o, LoadNumber(S));
                    break;
                }
                case Lua.LUA_TSTRING: {
                    LuaObject.setsvalue2n(S.L, o, LoadString(S));
                    break;
                }
                default: {
                    error(S, CLib.CharPtr.toCharPtr("bad constant"));
                    break;
                }
            }
        }
        n = LoadInt(S);
        f.p = LuaMem.luaM_newvector_Proto(S.L, n, new ClassType(ClassType.TYPE_PROTO));
        f.sizep = n;
        for (i = 0; i < n; i++) {
            f.p[i] = null;
        }
        for (i = 0; i < n; i++) {
            f.p[i] = LoadFunction(S, f.source);
        }
    }
    function LoadDebug(S, f) {
        let i;
        let n = LoadInt(S);
        f.lineinfo = LuaMem.luaM_newvector_int(S.L, n, new ClassType(ClassType.TYPE_INT));
        f.sizelineinfo = n;
        f.lineinfo = LoadVector(S, new ClassType(ClassType.TYPE_INT), n);
        n = LoadInt(S);
        f.locvars = LuaMem.luaM_newvector_LocVar(S.L, n, new ClassType(ClassType.TYPE_LOCVAR));
        f.sizelocvars = n;
        for (i = 0; i < n; i++) {
            f.locvars[i].varname = null;
        }
        for (i = 0; i < n; i++) {
            f.locvars[i].varname = LoadString(S);
            f.locvars[i].startpc = LoadInt(S);
            f.locvars[i].endpc = LoadInt(S);
        }
        n = LoadInt(S);
        f.upvalues = LuaMem.luaM_newvector_TString(S.L, n, new ClassType(ClassType.TYPE_TSTRING));
        f.sizeupvalues = n;
        for (i = 0; i < n; i++) {
            f.upvalues[i] = null;
        }
        for (i = 0; i < n; i++) {
            f.upvalues[i] = LoadString(S);
        }
    }
    function LoadFunction(S, p) {
        if (++S.L.nCcalls > LuaConf.LUAI_MAXCCALLS) {
            error(S, CLib.CharPtr.toCharPtr("code too deep"));
        }
        const f = LuaFunc.luaF_newproto(S.L);
        LuaObject.setptvalue2s(S.L, S.L.top, f);
        LuaDo.incr_top(S.L);
        f.source = LoadString(S);
        if (f.source == null) {
            f.source = p;
        }
        f.linedefined = LoadInt(S);
        f.lastlinedefined = LoadInt(S);
        f.nups = LoadByte(S);
        f.numparams = LoadByte(S);
        f.is_vararg = LoadByte(S);
        f.maxstacksize = LoadByte(S);
        LoadCode(S, f);
        LoadConstants(S, f);
        LoadDebug(S, f);
        IF(LuaDebug.luaG_checkcode(f) === 0 ? 1 : 0, "bad code");
        const top = [S.L.top];
        LuaObject.TValue.dec(top);
        S.L.top = top[0];
        S.L.nCcalls--;
        return f;
    }
    function LoadHeader(S) {
        const h = CLib.CharPtr.toCharPtr(Conv.newChars(LuaUndump.LUAC_HEADERSIZE));
        const s = CLib.CharPtr.toCharPtr(Conv.newChars(LuaUndump.LUAC_HEADERSIZE));
        luaU_header(h);
        LoadBlock(S, s, LuaUndump.LUAC_HEADERSIZE);
        IF(CLib.memcmp(h, s, LuaUndump.LUAC_HEADERSIZE) !== 0, "bad header");
    }
    // load precompiled chunk
    function luaU_undump(L, Z, buff, name) {
        const S = new LoadState();
        if (name.get(0) === 64 /* '@' */ || name.get(0) === 61 /* '=' */) {
            S.name = CLib.CharPtr.plus(name, 1);
        }
        else if (name.get(0) === Lua.LUA_SIGNATURE.charCodeAt(0)) {
            S.name = CLib.CharPtr.toCharPtr("binary string");
        }
        else {
            S.name = name;
        }
        S.L = L;
        S.Z = Z;
        S.b = buff;
        LoadHeader(S);
        return LoadFunction(S, LuaString.luaS_newliteral(L, CLib.CharPtr.toCharPtr("=?")));
    }
    LuaUndump.luaU_undump = luaU_undump;
    // make header
    function luaU_header(h) {
        h = new CLib.CharPtr(h);
        const x = 1;
        CLib.memcpy(h, CLib.CharPtr.toCharPtr(Lua.LUA_SIGNATURE), Lua.LUA_SIGNATURE.length);
        h = h.add(Lua.LUA_SIGNATURE.length);
        h.set(0, Conv.toChar(LuaUndump.LUAC_VERSION));
        h.inc();
        h.set(0, Conv.toChar(LuaUndump.LUAC_FORMAT));
        h.inc();
        h.set(0, Conv.toChar(x)); // endianness
        h.inc();
        h.set(0, Conv.toChar(ClassType.SizeOfInt()));
        h.inc();
        h.set(0, Conv.toChar(ClassType.SizeOfLong()));
        h.inc();
        h.set(0, Conv.toChar(ClassType.SizeOfLong()));
        h.inc();
        h.set(0, Conv.toChar(ClassType.SizeOfDouble()));
        h.inc();
        h.set(0, Conv.toChar(0)); // always 0 on this build
    }
    LuaUndump.luaU_header = luaU_header;
})(LuaUndump || (LuaUndump = {}));
// Java LuaParser.java
//
// ** $Id: lparser.c,v 2.42.1.3 2007/12/28 15:32:23 roberto Exp $
// ** Lua Parser
// ** See Copyright Notice in lua.h
var LuaParser;
(function (LuaParser) {
    /*
     ** Expression descriptor
     */
    let expkind;
    (function (expkind) {
        expkind[expkind["VVOID"] = 0] = "VVOID";
        expkind[expkind["VNIL"] = 1] = "VNIL";
        expkind[expkind["VTRUE"] = 2] = "VTRUE";
        expkind[expkind["VFALSE"] = 3] = "VFALSE";
        expkind[expkind["VK"] = 4] = "VK";
        expkind[expkind["VKNUM"] = 5] = "VKNUM";
        expkind[expkind["VLOCAL"] = 6] = "VLOCAL";
        expkind[expkind["VUPVAL"] = 7] = "VUPVAL";
        expkind[expkind["VGLOBAL"] = 8] = "VGLOBAL";
        expkind[expkind["VINDEXED"] = 9] = "VINDEXED";
        expkind[expkind["VJMP"] = 10] = "VJMP";
        expkind[expkind["VRELOCABLE"] = 11] = "VRELOCABLE";
        expkind[expkind["VNONRELOC"] = 12] = "VNONRELOC";
        expkind[expkind["VCALL"] = 13] = "VCALL";
        expkind[expkind["VVARARG"] = 14] = "VVARARG"; /* info = instruction pc */
    })(expkind = LuaParser.expkind || (LuaParser.expkind = {}));
    function expkindToInt(exp) {
        switch (exp) {
            case LuaParser.expkind.VVOID:
                return 0;
            case LuaParser.expkind.VNIL:
                return 1;
            case LuaParser.expkind.VTRUE:
                return 2;
            case LuaParser.expkind.VFALSE:
                return 3;
            case LuaParser.expkind.VK:
                return 4;
            case LuaParser.expkind.VKNUM:
                return 5;
            case LuaParser.expkind.VLOCAL:
                return 6;
            case LuaParser.expkind.VUPVAL:
                return 7;
            case LuaParser.expkind.VGLOBAL:
                return 8;
            case LuaParser.expkind.VINDEXED:
                return 9;
            case LuaParser.expkind.VJMP:
                return 10;
            case LuaParser.expkind.VRELOCABLE:
                return 11;
            case LuaParser.expkind.VNONRELOC:
                return 12;
            case LuaParser.expkind.VCALL:
                return 13;
            case LuaParser.expkind.VVARARG:
                return 14;
        }
        throw new Error("expkindToInt error");
    }
    LuaParser.expkindToInt = expkindToInt;
    class expdesc {
        constructor() {
            this.u = new expdesc._u();
            this.t = 0; /* patch list of `exit when true' */
            this.f = 0; /* patch list of `exit when false' */
            this.k = expkind.VVOID;
        }
        Copy(e) {
            this.k = e.k;
            this.u.Copy(e.u);
            this.t = e.t;
            this.f = e.f;
        }
    }
    LuaParser.expdesc = expdesc;
    (function (expdesc) {
        class _u {
            constructor() {
                this.s = new expdesc._u._s();
                this.nval = 0; /*Double*/ /*lua_Number*/
            }
            Copy(u) {
                this.s.Copy(u.s);
                this.nval = u.nval;
            }
        }
        expdesc._u = _u;
        (function (_u) {
            class _s {
                constructor() {
                    this.info = 0;
                    this.aux = 0;
                }
                Copy(s) {
                    this.info = s.info;
                    this.aux = s.aux;
                }
            }
            _u._s = _s;
        })(_u = expdesc._u || (expdesc._u = {}));
    })(expdesc = LuaParser.expdesc || (LuaParser.expdesc = {}));
    class upvaldesc {
        constructor() {
            this.k = 0; /*Byte*/ /*lu_byte*/
            this.info = 0; /*Byte*/ /*lu_byte*/
        }
    }
    LuaParser.upvaldesc = upvaldesc;
    /* state needed to generate code for a given function */
    class FuncState {
        constructor() {
            this.f = null; /* current function header */
            this.h = null; /* table to find (and reuse) elements in `k' */
            this.prev = null; /* enclosing function */
            this.ls = null; /* lexical state */
            this.L = null; /* copy of the Lua state */
            this.bl = null; /* chain of current blocks */
            this.pc = 0; /* next position to code (equivalent to `ncode') */
            this.lasttarget = 0; /* `pc' of last `jump target' */
            this.jpc = 0; /* list of pending jumps to `pc' */
            this.freereg = 0; /* first free register */
            this.nk = 0; /* number of elements in `k' */
            this.np = 0; /* number of elements in `p' */
            this.nlocvars = 0; /* number of elements in `locvars' */
            this.nactvar = 0; /*Byte*/ /*lu_byte*/ /* number of active local variables */
            this.upvalues = Conv.newArray(LuaConf.LUAI_MAXUPVALUES, null); /* upvalues */
            this.actvar = Conv.newInts(LuaConf.LUAI_MAXVARS); /* declared-variable stack */
            for (let i = 0; i < this.upvalues.length; i++) {
                this.upvalues[i] = new upvaldesc();
            }
        }
    }
    LuaParser.FuncState = FuncState;
    function hasmultret(k) {
        return ((k) === expkind.VCALL || (k) === expkind.VVARARG) ? 1 : 0;
    }
    LuaParser.hasmultret = hasmultret;
    function getlocvar(fs, i) {
        return fs.f.locvars[fs.actvar[i]];
    }
    LuaParser.getlocvar = getlocvar;
    function luaY_checklimit(fs, v, l, m) {
        if ((v) > (l)) {
            errorlimit(fs, l, m);
        }
    }
    LuaParser.luaY_checklimit = luaY_checklimit;
    /*
    ** nodes for block list (list of active blocks)
    */
    class BlockCnt {
        constructor() {
            this.previous = null; /* chain */
            this.breaklist = 0; /* list of jumps out of this loop */
            this.nactvar = 0; /*Byte lu_byte*/ /* # active locals outside the breakable structure */
            this.upval = 0; /*Byte lu_byte*/ /* true if some variable in the block is an upvalue */
            this.isbreakable = 0; /*Bytelu_byte*/ /* true if `block' is a loop */
        }
    }
    LuaParser.BlockCnt = BlockCnt;
    function anchor_token(ls) {
        if (ls.t.token === LuaLex.RESERVED.TK_NAME || ls.t.token === LuaLex.RESERVED.TK_STRING) {
            const ts = ls.t.seminfo.ts;
            LuaLex.luaX_newstring(ls, LuaObject.getstr(ts), ts.getTsv().len);
        }
    }
    function error_expected(ls, token) {
        LuaLex.luaX_syntaxerror(ls, LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr(LuaConf.getLUA_QS() + " expected"), LuaLex.luaX_token2str(ls, token)));
    }
    function errorlimit(fs, limit, what) {
        const msg = (fs.f.linedefined === 0) ? LuaObject.luaO_pushfstring(fs.L, CLib.CharPtr.toCharPtr("main function has more than %d %s"), limit, what) : LuaObject.luaO_pushfstring(fs.L, CLib.CharPtr.toCharPtr("function at line %d has more than %d %s"), fs.f.linedefined, limit, what);
        LuaLex.luaX_lexerror(fs.ls, msg, 0);
    }
    function testnext(ls, c) {
        if (ls.t.token === c) {
            LuaLex.luaX_next(ls);
            return 1;
        }
        else {
            return 0;
        }
    }
    function check(ls, c) {
        if (ls.t.token !== c) {
            error_expected(ls, c);
        }
    }
    function checknext(ls, c) {
        check(ls, c);
        LuaLex.luaX_next(ls);
    }
    function check_condition(ls, c, msg) {
        if (!(c)) {
            LuaLex.luaX_syntaxerror(ls, msg);
        }
    }
    LuaParser.check_condition = check_condition;
    function check_match(ls, what, who, where) {
        if (testnext(ls, what) === 0) {
            if (where === ls.linenumber) {
                error_expected(ls, what);
            }
            else {
                LuaLex.luaX_syntaxerror(ls, LuaObject.luaO_pushfstring(ls.L, CLib.CharPtr.toCharPtr(LuaConf.getLUA_QS() + " expected (to close " + LuaConf.getLUA_QS() + " at line %d)"), LuaLex.luaX_token2str(ls, what), LuaLex.luaX_token2str(ls, who), where));
            }
        }
    }
    function str_checkname(ls) {
        let ts;
        check(ls, LuaLex.RESERVED.TK_NAME);
        ts = ls.t.seminfo.ts;
        LuaLex.luaX_next(ls);
        return ts;
    }
    function init_exp(e, k, i) {
        e.f = e.t = LuaCode.NO_JUMP;
        e.k = k;
        e.u.s.info = i;
    }
    function codestring(ls, e, s) {
        init_exp(e, expkind.VK, LuaCode.luaK_stringK(ls.fs, s));
    }
    function checkname(ls, e) {
        codestring(ls, e, str_checkname(ls));
    }
    function registerlocalvar(ls, varname) {
        const fs = ls.fs;
        const f = fs.f;
        let oldsize = f.sizelocvars;
        const locvars_ref = [null];
        locvars_ref[0] = f.locvars;
        const sizelocvars_ref = Conv.newInts(1);
        sizelocvars_ref[0] = f.sizelocvars;
        LuaMem.luaM_growvector_LocVar(ls.L, locvars_ref, fs.nlocvars, sizelocvars_ref, CLib.SHRT_MAX, CLib.CharPtr.toCharPtr("too many local variables"), new ClassType(ClassType.TYPE_LOCVAR)); //ref - ref
        f.sizelocvars = sizelocvars_ref[0];
        f.locvars = locvars_ref[0];
        while (oldsize < f.sizelocvars) {
            f.locvars[oldsize++].varname = null;
        }
        f.locvars[fs.nlocvars].varname = varname;
        LuaGC.luaC_objbarrier(ls.L, f, varname);
        return fs.nlocvars++;
    }
    function new_localvarliteral(ls, v, n) {
        new_localvar(ls, LuaLex.luaX_newstring(ls, CLib.CharPtr.toCharPtr("" + v), (v.chars.length - 1)), n); //(uint)
    }
    LuaParser.new_localvarliteral = new_localvarliteral;
    function new_localvar(ls, name, n) {
        const fs = ls.fs;
        luaY_checklimit(fs, fs.nactvar + n + 1, LuaConf.LUAI_MAXVARS, CLib.CharPtr.toCharPtr("local variables"));
        fs.actvar[fs.nactvar + n] = registerlocalvar(ls, name); //ushort
    }
    function adjustlocalvars(ls, nvars) {
        const fs = ls.fs;
        fs.nactvar = LuaLimits.cast_byte(fs.nactvar + nvars);
        for (; nvars !== 0; nvars--) {
            getlocvar(fs, fs.nactvar - nvars).startpc = fs.pc;
        }
    }
    function removevars(ls, tolevel) {
        const fs = ls.fs;
        while (fs.nactvar > tolevel) {
            getlocvar(fs, --fs.nactvar).endpc = fs.pc;
        }
    }
    function indexupvalue(fs, name, v) {
        let i;
        const f = fs.f;
        let oldsize = f.sizeupvalues;
        for (i = 0; i < f.nups; i++) {
            if (fs.upvalues[i].k === expkindToInt(v.k) && fs.upvalues[i].info === v.u.s.info) {
                LuaLimits.lua_assert(f.upvalues[i] === name);
                return i;
            }
        }
        // new one 
        luaY_checklimit(fs, f.nups + 1, LuaConf.LUAI_MAXUPVALUES, CLib.CharPtr.toCharPtr("upvalues"));
        const upvalues_ref = [null];
        upvalues_ref[0] = f.upvalues;
        const sizeupvalues_ref = Conv.newInts(1);
        sizeupvalues_ref[0] = f.sizeupvalues;
        LuaMem.luaM_growvector_TString(fs.L, upvalues_ref, f.nups, sizeupvalues_ref, LuaLimits.MAX_INT, CLib.CharPtr.toCharPtr(""), new ClassType(ClassType.TYPE_TSTRING)); //ref - ref
        f.sizeupvalues = sizeupvalues_ref[0];
        f.upvalues = upvalues_ref[0];
        while (oldsize < f.sizeupvalues) {
            f.upvalues[oldsize++] = null;
        }
        f.upvalues[f.nups] = name;
        LuaGC.luaC_objbarrier(fs.L, f, name);
        LuaLimits.lua_assert(v.k === expkind.VLOCAL || v.k === expkind.VUPVAL);
        fs.upvalues[f.nups].k = LuaLimits.cast_byte(expkindToInt(v.k));
        fs.upvalues[f.nups].info = LuaLimits.cast_byte(v.u.s.info);
        return f.nups++;
    }
    function searchvar(fs, n) {
        let i;
        for (i = fs.nactvar - 1; i >= 0; i--) {
            if (n === getlocvar(fs, i).varname) {
                return i;
            }
        }
        return -1; // not found 
    }
    function markupval(fs, level) {
        let bl = fs.bl;
        while ((bl !== null) && bl.nactvar > level) {
            bl = bl.previous;
        }
        if (bl !== null) {
            bl.upval = 1;
        }
    }
    function singlevaraux(fs, n, var_, base_) {
        if (fs === null) {
            // no more levels? 
            init_exp(var_, expkind.VGLOBAL, LuaOpCodes.NO_REG); // default is global variable 
            return expkind.VGLOBAL;
        }
        else {
            const v = searchvar(fs, n); // look up at current level 
            if (v >= 0) {
                init_exp(var_, expkind.VLOCAL, v);
                if (base_ === 0) {
                    markupval(fs, v); // local will be used as an upval 
                }
                return expkind.VLOCAL;
            }
            else {
                // not found at current level; try upper one 
                if (singlevaraux(fs.prev, n, var_, 0) === expkind.VGLOBAL) {
                    return expkind.VGLOBAL;
                }
                var_.u.s.info = indexupvalue(fs, n, var_); // else was LOCAL or UPVAL 
                var_.k = expkind.VUPVAL; // upvalue in this level 
                return expkind.VUPVAL;
            }
        }
    }
    function singlevar(ls, var_) {
        const varname = str_checkname(ls);
        const fs = ls.fs;
        if (singlevaraux(fs, varname, var_, 1) === expkind.VGLOBAL) {
            var_.u.s.info = LuaCode.luaK_stringK(fs, varname); // info points to global name 
        }
    }
    function adjust_assign(ls, nvars, nexps, e) {
        const fs = ls.fs;
        let extra = nvars - nexps;
        if (hasmultret(e.k) !== 0) {
            extra++; // includes call itself 
            if (extra < 0) {
                extra = 0;
            }
            LuaCode.luaK_setreturns(fs, e, extra); // last exp. provides the difference 
            if (extra > 1) {
                LuaCode.luaK_reserveregs(fs, extra - 1);
            }
        }
        else {
            if (e.k !== expkind.VVOID) {
                LuaCode.luaK_exp2nextreg(fs, e); // close last expression 
            }
            if (extra > 0) {
                const reg = fs.freereg;
                LuaCode.luaK_reserveregs(fs, extra);
                LuaCode.luaK_nil(fs, reg, extra);
            }
        }
    }
    function enterlevel(ls) {
        if (++ls.L.nCcalls > LuaConf.LUAI_MAXCCALLS) {
            LuaLex.luaX_lexerror(ls, CLib.CharPtr.toCharPtr("chunk has too many syntax levels"), 0);
        }
    }
    function leavelevel(ls) {
        ls.L.nCcalls--;
    }
    function enterblock(fs, bl, isbreakable) {
        bl.breaklist = LuaCode.NO_JUMP;
        bl.isbreakable = isbreakable;
        bl.nactvar = fs.nactvar;
        bl.upval = 0;
        bl.previous = fs.bl;
        fs.bl = bl;
        LuaLimits.lua_assert(fs.freereg === fs.nactvar);
    }
    function leaveblock(fs) {
        const bl = fs.bl;
        fs.bl = bl.previous;
        removevars(fs.ls, bl.nactvar);
        if (bl.upval !== 0) {
            LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_CLOSE, bl.nactvar, 0, 0);
        }
        // a block either controls scope or breaks (never both) 
        LuaLimits.lua_assert((bl.isbreakable === 0) || (bl.upval === 0));
        LuaLimits.lua_assert(bl.nactvar === fs.nactvar);
        fs.freereg = fs.nactvar; // free registers 
        LuaCode.luaK_patchtohere(fs, bl.breaklist);
    }
    function pushclosure(ls, func, v) {
        const fs = ls.fs;
        const f = fs.f;
        let oldsize = f.sizep;
        let i;
        const p_ref = [null];
        p_ref[0] = f.p;
        const sizep_ref = Conv.newInts(1);
        sizep_ref[0] = f.sizep;
        LuaMem.luaM_growvector_Proto(ls.L, p_ref, fs.np, sizep_ref, LuaOpCodes.MAXARG_Bx, CLib.CharPtr.toCharPtr("constant table overflow"), new ClassType(ClassType.TYPE_PROTO)); //ref - ref
        f.sizep = sizep_ref[0];
        f.p = p_ref[0];
        while (oldsize < f.sizep) {
            f.p[oldsize++] = null;
        }
        f.p[fs.np++] = func.f;
        LuaGC.luaC_objbarrier(ls.L, f, func.f);
        init_exp(v, expkind.VRELOCABLE, LuaCode.luaK_codeABx(fs, LuaOpCodes.OpCode.OP_CLOSURE, 0, fs.np - 1));
        for (i = 0; i < func.f.nups; i++) {
            const o = (func.upvalues[i].k === expkind.VLOCAL) ? LuaOpCodes.OpCode.OP_MOVE : LuaOpCodes.OpCode.OP_GETUPVAL;
            LuaCode.luaK_codeABC(fs, o, 0, func.upvalues[i].info, 0);
        }
    }
    function open_func(ls, fs) {
        const L = ls.L;
        const f = LuaFunc.luaF_newproto(L);
        fs.f = f;
        fs.prev = ls.fs; // linked list of funcstates 
        fs.ls = ls;
        fs.L = L;
        ls.fs = fs;
        fs.pc = 0;
        fs.lasttarget = -1;
        fs.jpc = LuaCode.NO_JUMP;
        fs.freereg = 0;
        fs.nk = 0;
        fs.np = 0;
        fs.nlocvars = 0;
        fs.nactvar = 0;
        fs.bl = null;
        f.source = ls.source;
        f.maxstacksize = 2; // registers 0/1 are always valid 
        fs.h = LuaTable.luaH_new(L, 0, 0);
        // anchor table of constants and prototype (to avoid being collected) 
        LuaObject.sethvalue2s(L, L.top, fs.h);
        LuaDo.incr_top(L);
        LuaObject.setptvalue2s(L, L.top, f);
        LuaDo.incr_top(L);
    }
    let lastfunc = null;
    function close_func(ls) {
        const L = ls.L;
        const fs = ls.fs;
        const f = fs.f;
        lastfunc = f;
        removevars(ls, 0);
        LuaCode.luaK_ret(fs, 0, 0); // final return 
        const code_ref = [null];
        code_ref[0] = f.code;
        LuaMem.luaM_reallocvector_long(L, code_ref, f.sizecode, fs.pc, new ClassType(ClassType.TYPE_LONG)); //, typeof(Instruction) - ref
        f.code = code_ref[0];
        f.sizecode = fs.pc;
        const lineinfo_ref = [null];
        lineinfo_ref[0] = f.lineinfo;
        LuaMem.luaM_reallocvector_int(L, lineinfo_ref, f.sizelineinfo, fs.pc, new ClassType(ClassType.TYPE_INT)); //, typeof(int) - ref
        f.lineinfo = lineinfo_ref[0];
        f.sizelineinfo = fs.pc;
        const k_ref = [null];
        k_ref[0] = f.k;
        LuaMem.luaM_reallocvector_TValue(L, k_ref, f.sizek, fs.nk, new ClassType(ClassType.TYPE_TVALUE)); //, TValue - ref
        f.k = k_ref[0];
        f.sizek = fs.nk;
        const p_ref = [null];
        p_ref[0] = f.p;
        LuaMem.luaM_reallocvector_Proto(L, p_ref, f.sizep, fs.np, new ClassType(ClassType.TYPE_PROTO)); //, Proto - ref
        f.p = p_ref[0];
        f.sizep = fs.np;
        for (let i = 0; i < f.p.length; i++) {
            f.p[i].protos = f.p;
            f.p[i].index = i;
        }
        const locvars_ref = [null];
        locvars_ref[0] = f.locvars;
        LuaMem.luaM_reallocvector_LocVar(L, locvars_ref, f.sizelocvars, fs.nlocvars, new ClassType(ClassType.TYPE_LOCVAR)); //, LocVar - ref
        f.locvars = locvars_ref[0];
        f.sizelocvars = fs.nlocvars;
        const upvalues_ref = [null];
        upvalues_ref[0] = f.upvalues;
        LuaMem.luaM_reallocvector_TString(L, upvalues_ref, f.sizeupvalues, f.nups, new ClassType(ClassType.TYPE_TSTRING)); //, TString - ref
        f.upvalues = upvalues_ref[0];
        f.sizeupvalues = f.nups;
        LuaLimits.lua_assert(LuaDebug.luaG_checkcode(f));
        LuaLimits.lua_assert(fs.bl === null);
        ls.fs = fs.prev;
        L.top = LuaObject.TValue.minus(L.top, 2); // remove table and prototype from the stack 
        // last token read was anchored in defunct function; must reanchor it 
        if (fs !== null) {
            anchor_token(ls);
        }
    }
    function luaY_parser(L, z, buff, name) {
        const lexstate = new LuaLex.LexState();
        const funcstate = new FuncState();
        lexstate.buff = buff;
        LuaLex.luaX_setinput(L, lexstate, z, LuaString.luaS_new(L, name));
        open_func(lexstate, funcstate);
        funcstate.f.is_vararg = LuaObject.VARARG_ISVARARG; // main func. is always vararg 
        LuaLex.luaX_next(lexstate); // read first token 
        chunk(lexstate);
        check(lexstate, LuaLex.RESERVED.TK_EOS);
        close_func(lexstate);
        LuaLimits.lua_assert(funcstate.prev === null);
        LuaLimits.lua_assert(funcstate.f.nups === 0);
        LuaLimits.lua_assert(lexstate.fs === null);
        return funcstate.f;
    }
    LuaParser.luaY_parser = luaY_parser;
    //============================================================
    // GRAMMAR RULES 
    //============================================================
    function field(ls, v) {
        // field . ['.' | ':'] NAME 
        const fs = ls.fs;
        const key = new expdesc();
        LuaCode.luaK_exp2anyreg(fs, v);
        LuaLex.luaX_next(ls); // skip the dot or colon 
        checkname(ls, key);
        LuaCode.luaK_indexed(fs, v, key);
    }
    function yindex(ls, v) {
        // index . '[' expr ']' 
        LuaLex.luaX_next(ls); // skip the '[' 
        expr(ls, v);
        LuaCode.luaK_exp2val(ls.fs, v);
        checknext(ls, 93); // ']'
    }
    //        
    //		 ** {======================================================================
    //		 ** Rules for Constructors
    //		 ** =======================================================================
    //
    class ConsControl {
        constructor() {
            this.v = new expdesc(); /* last list item read */
            this.t = null; /* table descriptor */
            this.nh = 0; /* total number of `record' elements */
            this.na = 0; /* total number of array elements */
            this.tostore = 0; /* number of array elements pending to be stored */
        }
    }
    LuaParser.ConsControl = ConsControl;
    function recfield(ls, cc) {
        // recfield . (NAME | `['exp1`]') = exp1 
        const fs = ls.fs;
        const reg = ls.fs.freereg;
        const key = new expdesc(), val = new expdesc();
        let rkkey;
        if (ls.t.token === LuaLex.RESERVED.TK_NAME) {
            luaY_checklimit(fs, cc.nh, LuaLimits.MAX_INT, CLib.CharPtr.toCharPtr("items in a constructor"));
            checkname(ls, key);
        }
        else { // ls.t.token == '[' 
            yindex(ls, key);
        }
        cc.nh++;
        checknext(ls, 61); // '='
        rkkey = LuaCode.luaK_exp2RK(fs, key);
        expr(ls, val);
        LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_SETTABLE, cc.t.u.s.info, rkkey, LuaCode.luaK_exp2RK(fs, val));
        fs.freereg = reg; // free registers 
    }
    function closelistfield(fs, cc) {
        if (cc.v.k === expkind.VVOID) {
            return; // there is no list item 
        }
        LuaCode.luaK_exp2nextreg(fs, cc.v);
        cc.v.k = expkind.VVOID;
        if (cc.tostore === LuaOpCodes.LFIELDS_PER_FLUSH) {
            LuaCode.luaK_setlist(fs, cc.t.u.s.info, cc.na, cc.tostore); // flush 
            cc.tostore = 0; // no more items pending 
        }
    }
    function lastlistfield(fs, cc) {
        if (cc.tostore === 0) {
            return;
        }
        if (hasmultret(cc.v.k) !== 0) {
            LuaCode.luaK_setmultret(fs, cc.v);
            LuaCode.luaK_setlist(fs, cc.t.u.s.info, cc.na, Lua.LUA_MULTRET);
            cc.na--; // do not count last expression (unknown number of elements) 
        }
        else {
            if (cc.v.k !== expkind.VVOID) {
                LuaCode.luaK_exp2nextreg(fs, cc.v);
            }
            LuaCode.luaK_setlist(fs, cc.t.u.s.info, cc.na, cc.tostore);
        }
    }
    function listfield(ls, cc) {
        expr(ls, cc.v);
        luaY_checklimit(ls.fs, cc.na, LuaLimits.MAX_INT, CLib.CharPtr.toCharPtr("items in a constructor"));
        cc.na++;
        cc.tostore++;
    }
    function constructor(ls, t) {
        // constructor . ?? 
        const fs = ls.fs;
        const line = ls.linenumber;
        const pc = LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_NEWTABLE, 0, 0, 0);
        const cc = new ConsControl();
        cc.na = cc.nh = cc.tostore = 0;
        cc.t = t;
        init_exp(t, expkind.VRELOCABLE, pc);
        init_exp(cc.v, expkind.VVOID, 0); // no value (yet) 
        LuaCode.luaK_exp2nextreg(ls.fs, t); // fix it at stack top (for gc) 
        checknext(ls, 123); // '{'
        do {
            LuaLimits.lua_assert(cc.v.k === expkind.VVOID || cc.tostore > 0);
            if (ls.t.token === 125) { // '}'
                break;
            }
            closelistfield(fs, cc);
            switch (ls.t.token) {
                case LuaLex.RESERVED.TK_NAME: {
                    // may be listfields or recfields 
                    LuaLex.luaX_lookahead(ls);
                    if (ls.lookahead.token !== 61) { // expression? // '='
                        listfield(ls, cc);
                    }
                    else {
                        recfield(ls, cc);
                    }
                    break;
                }
                case 91: { // '['
                    // constructor_item . recfield 
                    recfield(ls, cc);
                    break;
                }
                default: {
                    // constructor_part . listfield 
                    listfield(ls, cc);
                    break;
                }
            }
        } while ((testnext(ls, 44) !== 0) || (testnext(ls, 59) !== 0)); // ',' ';'
        check_match(ls, 125, 123, line); // '}' '{'
        lastlistfield(fs, cc);
        LuaOpCodes.SETARG_B(new LuaCode.InstructionPtr(fs.f.code, pc), LuaObject.luaO_int2fb(Conv.toInt(cc.na))); // set initial array size  - uint
        LuaOpCodes.SETARG_C(new LuaCode.InstructionPtr(fs.f.code, pc), LuaObject.luaO_int2fb(Conv.toInt(cc.nh))); // set initial table size  - uint
    }
    // }====================================================================== 
    function parlist(ls) {
        // parlist . [ param { `,' param } ] 
        const fs = ls.fs;
        const f = fs.f;
        let nparams = 0;
        f.is_vararg = 0;
        if (ls.t.token !== 41) { // ')'
            // is `parlist' not empty? 
            do {
                switch (ls.t.token) {
                    case LuaLex.RESERVED.TK_NAME: {
                        // param . NAME 
                        new_localvar(ls, str_checkname(ls), nparams++);
                        break;
                    }
                    case LuaLex.RESERVED.TK_DOTS: {
                        // param . `...' 
                        LuaLex.luaX_next(ls);
                        ///#if LUA_COMPAT_VARARG
                        // use `arg' as default name 
                        new_localvarliteral(ls, CLib.CharPtr.toCharPtr("arg"), nparams++);
                        f.is_vararg = LuaObject.VARARG_HASARG | LuaObject.VARARG_NEEDSARG;
                        ///#endif
                        f.is_vararg |= LuaObject.VARARG_ISVARARG;
                        break;
                    }
                    default: {
                        LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("<name> or " + LuaConf.LUA_QL("...") + " expected"));
                        break;
                    }
                }
            } while ((f.is_vararg === 0) && (testnext(ls, 44) !== 0)); // ','
        }
        adjustlocalvars(ls, nparams);
        f.numparams = LuaLimits.cast_byte(fs.nactvar - (f.is_vararg & LuaObject.VARARG_HASARG));
        LuaCode.luaK_reserveregs(fs, fs.nactvar); // reserve register for parameters 
    }
    function body(ls, e, needself, line) {
        // body .  `(' parlist `)' chunk END 
        const new_fs = new FuncState();
        open_func(ls, new_fs);
        new_fs.f.linedefined = line;
        checknext(ls, 40); // '('
        if (needself !== 0) {
            new_localvarliteral(ls, CLib.CharPtr.toCharPtr("self"), 0);
            adjustlocalvars(ls, 1);
        }
        parlist(ls);
        checknext(ls, 41); // ')'
        chunk(ls);
        new_fs.f.lastlinedefined = ls.linenumber;
        check_match(ls, LuaLex.RESERVED.TK_END, LuaLex.RESERVED.TK_FUNCTION, line);
        close_func(ls);
        pushclosure(ls, new_fs, e);
    }
    function explist1(ls, v) {
        // explist1 . expr { `,' expr } 
        let n = 1; // at least one expression 
        expr(ls, v);
        while (testnext(ls, 44) !== 0) { // ','
            LuaCode.luaK_exp2nextreg(ls.fs, v);
            expr(ls, v);
            n++;
        }
        return n;
    }
    function funcargs(ls, f) {
        const fs = ls.fs;
        const args = new expdesc();
        let base_, nparams;
        const line = ls.linenumber;
        switch (ls.t.token) {
            case 40: { // '('
                // funcargs . `(' [ explist1 ] `)' 
                if (line !== ls.lastline) {
                    LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("ambiguous syntax (function call x new statement)"));
                }
                LuaLex.luaX_next(ls);
                if (ls.t.token === 41) { // arg list is empty? // ')'
                    args.k = expkind.VVOID;
                }
                else {
                    explist1(ls, args);
                    LuaCode.luaK_setmultret(fs, args);
                }
                check_match(ls, 41, 40, line); // ')' '('
                break;
            }
            case 123: { // '{'
                // funcargs . constructor 
                constructor(ls, args);
                break;
            }
            case LuaLex.RESERVED.TK_STRING: {
                // funcargs . STRING 
                codestring(ls, args, ls.t.seminfo.ts);
                LuaLex.luaX_next(ls); // must use `seminfo' before `next' 
                break;
            }
            default: {
                LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("function arguments expected"));
                return;
            }
        }
        LuaLimits.lua_assert(f.k === expkind.VNONRELOC);
        base_ = f.u.s.info; // base_ register for call 
        if (hasmultret(args.k) !== 0) {
            nparams = Lua.LUA_MULTRET; // open call 
        }
        else {
            if (args.k !== expkind.VVOID) {
                LuaCode.luaK_exp2nextreg(fs, args); // close last argument 
            }
            nparams = fs.freereg - (base_ + 1);
        }
        init_exp(f, expkind.VCALL, LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_CALL, base_, nparams + 1, 2));
        LuaCode.luaK_fixline(fs, line);
        fs.freereg = base_ + 1; // call remove function and arguments and leaves
        //									(unless changed) one result 
    }
    //        
    //		 ** {======================================================================
    //		 ** Expression parsing
    //		 ** =======================================================================
    //		 
    function prefixexp(ls, v) {
        // prefixexp . NAME | '(' expr ')' 
        switch (ls.t.token) {
            case 40: { // '('
                const line = ls.linenumber;
                LuaLex.luaX_next(ls);
                expr(ls, v);
                check_match(ls, 41, 40, line);
                LuaCode.luaK_dischargevars(ls.fs, v);
                return;
            }
            case LuaLex.RESERVED.TK_NAME: {
                singlevar(ls, v);
                return;
            }
            default: {
                LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("unexpected symbol"));
                return;
            }
        }
    }
    function primaryexp(ls, v) {
        //             primaryexp .
        //				prefixexp { `.' NAME | `[' exp `]' | `:' NAME funcargs | funcargs } 
        const fs = ls.fs;
        prefixexp(ls, v);
        for (;;) {
            switch (ls.t.token) {
                case 46: { // '.'
                    // field 
                    field(ls, v);
                    break;
                }
                case 91: { // '['
                    // `[' exp1 `]' 
                    const key = new expdesc();
                    LuaCode.luaK_exp2anyreg(fs, v);
                    yindex(ls, key);
                    LuaCode.luaK_indexed(fs, v, key);
                    break;
                }
                case 58: { // ':'
                    // `:' NAME funcargs 
                    const key = new expdesc();
                    LuaLex.luaX_next(ls);
                    checkname(ls, key);
                    LuaCode.luaK_self(fs, v, key);
                    funcargs(ls, v);
                    break;
                }
                case 40: // '('
                case LuaLex.RESERVED.TK_STRING:
                case 123: { // '{'
                    // funcargs 
                    LuaCode.luaK_exp2nextreg(fs, v);
                    funcargs(ls, v);
                    break;
                }
                default: {
                    return;
                }
            }
        }
    }
    function simpleexp(ls, v) {
        //             simpleexp . NUMBER | STRING | NIL | true | false | ... |
        //						  constructor | FUNCTION body | primaryexp 
        switch (ls.t.token) {
            case LuaLex.RESERVED.TK_NUMBER: {
                init_exp(v, expkind.VKNUM, 0);
                v.u.nval = ls.t.seminfo.r;
                break;
            }
            case LuaLex.RESERVED.TK_STRING: {
                codestring(ls, v, ls.t.seminfo.ts);
                break;
            }
            case LuaLex.RESERVED.TK_NIL: {
                init_exp(v, expkind.VNIL, 0);
                break;
            }
            case LuaLex.RESERVED.TK_TRUE: {
                init_exp(v, expkind.VTRUE, 0);
                break;
            }
            case LuaLex.RESERVED.TK_FALSE: {
                init_exp(v, expkind.VFALSE, 0);
                break;
            }
            case LuaLex.RESERVED.TK_DOTS: {
                // vararg 
                const fs = ls.fs;
                check_condition(ls, fs.f.is_vararg !== 0, CLib.CharPtr.toCharPtr("cannot use " + LuaConf.LUA_QL("...") + " outside a vararg function"));
                fs.f.is_vararg &= Conv.toByte((~LuaObject.VARARG_NEEDSARG) & 0xff); // don't need 'arg'  - lu_byte - unchecked
                init_exp(v, expkind.VVARARG, LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_VARARG, 0, 1, 0));
                break;
            }
            case 123: { // '{'
                // constructor 
                constructor(ls, v);
                return;
            }
            case LuaLex.RESERVED.TK_FUNCTION: {
                LuaLex.luaX_next(ls);
                body(ls, v, 0, ls.linenumber);
                return;
            }
            default: {
                primaryexp(ls, v);
                return;
            }
        }
        LuaLex.luaX_next(ls);
    }
    function getunopr(op) {
        switch (op) {
            case LuaLex.RESERVED.TK_NOT: {
                return LuaCode.UnOpr.OPR_NOT;
            }
            case 45: { // '-'
                return LuaCode.UnOpr.OPR_MINUS;
            }
            case 35: { // '#'
                return LuaCode.UnOpr.OPR_LEN;
            }
            default: {
                return LuaCode.UnOpr.OPR_NOUNOPR;
            }
        }
    }
    function getbinopr(op) {
        switch (op) {
            case 43: { // '+'
                return LuaCode.BinOpr.OPR_ADD;
            }
            case 45: { // '-'
                return LuaCode.BinOpr.OPR_SUB;
            }
            case 42: { // '*'
                return LuaCode.BinOpr.OPR_MUL;
            }
            case 47: { // '/'
                return LuaCode.BinOpr.OPR_DIV;
            }
            case 37: { // '%'
                return LuaCode.BinOpr.OPR_MOD;
            }
            case 94: { // '^'
                return LuaCode.BinOpr.OPR_POW;
            }
            case LuaLex.RESERVED.TK_CONCAT: {
                return LuaCode.BinOpr.OPR_CONCAT;
            }
            case LuaLex.RESERVED.TK_NE: {
                return LuaCode.BinOpr.OPR_NE;
            }
            case LuaLex.RESERVED.TK_EQ: {
                return LuaCode.BinOpr.OPR_EQ;
            }
            case 60: { // '<'
                return LuaCode.BinOpr.OPR_LT;
            }
            case LuaLex.RESERVED.TK_LE: {
                return LuaCode.BinOpr.OPR_LE;
            }
            case 62: { // '>'
                return LuaCode.BinOpr.OPR_GT;
            }
            case LuaLex.RESERVED.TK_GE: {
                return LuaCode.BinOpr.OPR_GE;
            }
            case LuaLex.RESERVED.TK_AND: {
                return LuaCode.BinOpr.OPR_AND;
            }
            case LuaLex.RESERVED.TK_OR: {
                return LuaCode.BinOpr.OPR_OR;
            }
            default: {
                return LuaCode.BinOpr.OPR_NOBINOPR;
            }
        }
    }
    class priority_ {
        /*Byte*/ /*lu_byte*/
        constructor(left, right) {
            this.left = 0; /*Byte*/ /*lu_byte*/ /* left priority for each binary operator */
            this.right = 0; /*Byte*/ /*lu_byte*/ /* right priority */
            this.left = left;
            this.right = right;
        }
    }
    LuaParser.priority_ = priority_;
    // ORDER OPR 
    // `+' `-' `/' `%' 
    // power and concat (right associative) 
    // equality and inequality 
    // order 
    // logical (and/or) 
    const priority = [
        new priority_(6, 6),
        new priority_(6, 6),
        new priority_(7, 7),
        new priority_(7, 7),
        new priority_(7, 7),
        new priority_(10, 9),
        new priority_(5, 4),
        new priority_(3, 3),
        new priority_(3, 3),
        new priority_(3, 3),
        new priority_(3, 3),
        new priority_(3, 3),
        new priority_(3, 3),
        new priority_(2, 2),
        new priority_(1, 1)
    ];
    LuaParser.UNARY_PRIORITY = 8; // priority for unary operators 
    //        
    //		 ** subexpr . (simpleexp | unop subexpr) { binop subexpr }
    //		 ** where `binop' is any binary operator with a priority higher than `limit'
    //		 
    function subexpr(ls, v, limit) {
        let op; // = new BinOpr();
        let uop; // = new UnOpr();
        enterlevel(ls);
        uop = getunopr(ls.t.token);
        if (uop !== LuaCode.UnOpr.OPR_NOUNOPR) {
            LuaLex.luaX_next(ls);
            subexpr(ls, v, LuaParser.UNARY_PRIORITY);
            LuaCode.luaK_prefix(ls.fs, uop, v);
        }
        else {
            simpleexp(ls, v);
        }
        // expand while operators have priorities higher than `limit' 
        op = getbinopr(ls.t.token);
        while (op !== LuaCode.BinOpr.OPR_NOBINOPR && priority[op].left > limit) {
            const v2 = new expdesc();
            let nextop;
            LuaLex.luaX_next(ls);
            LuaCode.luaK_infix(ls.fs, op, v);
            // read sub-expression with higher priority 
            nextop = subexpr(ls, v2, priority[op].right);
            LuaCode.luaK_posfix(ls.fs, op, v, v2);
            op = nextop;
        }
        leavelevel(ls);
        return op; // return first untreated operator 
    }
    function expr(ls, v) {
        subexpr(ls, v, 0);
    }
    // }==================================================================== 
    //        
    //		 ** {======================================================================
    //		 ** Rules for Statements
    //		 ** =======================================================================
    //		 
    function block_follow(token) {
        switch (token) {
            case LuaLex.RESERVED.TK_ELSE:
            case LuaLex.RESERVED.TK_ELSEIF:
            case LuaLex.RESERVED.TK_END:
            case LuaLex.RESERVED.TK_UNTIL:
            case LuaLex.RESERVED.TK_EOS: {
                return 1;
            }
            default: {
                return 0;
            }
        }
    }
    function block(ls) {
        // block . chunk 
        const fs = ls.fs;
        const bl = new BlockCnt();
        enterblock(fs, bl, 0);
        chunk(ls);
        LuaLimits.lua_assert(bl.breaklist === LuaCode.NO_JUMP);
        leaveblock(fs);
    }
    /*
     ** structure to chain all variables in the left-hand side of an
     ** assignment
     */
    class LHS_assign {
        constructor() {
            this.prev = null;
            this.v = new LuaParser.expdesc(); /* variable (global, local, upvalue, or indexed) */
        }
    }
    LuaParser.LHS_assign = LHS_assign;
    //        
    //		 ** check whether, in an assignment to a local variable, the local variable
    //		 ** is needed in a previous assignment (to a table). If so, save original
    //		 ** local value in a safe place and use this safe copy in the previous
    //		 ** assignment.
    //		 
    function check_conflict(ls, lh, v) {
        const fs = ls.fs;
        const extra = fs.freereg; // eventual position to save local variable 
        let conflict = 0;
        for (; lh !== null; lh = lh.prev) {
            if (lh.v.k === expkind.VINDEXED) {
                if (lh.v.u.s.info === v.u.s.info) {
                    // conflict? 
                    conflict = 1;
                    lh.v.u.s.info = extra; // previous assignment will use safe copy 
                }
                if (lh.v.u.s.aux === v.u.s.info) {
                    // conflict? 
                    conflict = 1;
                    lh.v.u.s.aux = extra; // previous assignment will use safe copy 
                }
            }
        }
        if (conflict !== 0) {
            LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_MOVE, fs.freereg, v.u.s.info, 0); // make copy 
            LuaCode.luaK_reserveregs(fs, 1);
        }
    }
    function assignment(ls, lh, nvars) {
        const e = new expdesc();
        check_condition(ls, expkind.VLOCAL <= lh.v.k && lh.v.k <= expkind.VINDEXED, CLib.CharPtr.toCharPtr("syntax error"));
        if (testnext(ls, 44) !== 0) { // ','
            // assignment . `,' primaryexp assignment 
            const nv = new LHS_assign();
            nv.prev = lh;
            primaryexp(ls, nv.v);
            if (nv.v.k === expkind.VLOCAL) {
                check_conflict(ls, lh, nv.v);
            }
            luaY_checklimit(ls.fs, nvars, LuaConf.LUAI_MAXCCALLS - ls.L.nCcalls, CLib.CharPtr.toCharPtr("variables in assignment"));
            assignment(ls, nv, nvars + 1);
        }
        else {
            // assignment . `=' explist1 
            let nexps;
            checknext(ls, 61); // '='
            nexps = explist1(ls, e);
            if (nexps !== nvars) {
                adjust_assign(ls, nvars, nexps, e);
                if (nexps > nvars) {
                    ls.fs.freereg -= nexps - nvars; // remove extra values 
                }
            }
            else {
                LuaCode.luaK_setoneret(ls.fs, e); // close last expression 
                LuaCode.luaK_storevar(ls.fs, lh.v, e);
                return; // avoid default 
            }
        }
        init_exp(e, expkind.VNONRELOC, ls.fs.freereg - 1); // default assignment 
        LuaCode.luaK_storevar(ls.fs, lh.v, e);
    }
    function cond(ls) {
        // cond . exp 
        const v = new expdesc();
        expr(ls, v); // read condition 
        if (v.k === expkind.VNIL) { // `falses' are all equal here 
            v.k = expkind.VFALSE;
        }
        LuaCode.luaK_goiftrue(ls.fs, v);
        return v.f;
    }
    function breakstat(ls) {
        const fs = ls.fs;
        let bl = fs.bl;
        let upval = 0;
        while ((bl !== null) && (bl.isbreakable === 0)) {
            upval |= bl.upval;
            bl = bl.previous;
        }
        if (bl === null) {
            LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr("no loop to break"));
        }
        if (upval !== 0) {
            LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_CLOSE, bl.nactvar, 0, 0);
        }
        const breaklist_ref = Conv.newInts(1);
        breaklist_ref[0] = bl.breaklist;
        LuaCode.luaK_concat(fs, breaklist_ref, LuaCode.luaK_jump(fs)); //ref
        bl.breaklist = breaklist_ref[0];
    }
    function whilestat(ls, line) {
        // whilestat . WHILE cond DO block END 
        const fs = ls.fs;
        let whileinit;
        let condexit;
        const bl = new BlockCnt();
        LuaLex.luaX_next(ls); // skip WHILE 
        whileinit = LuaCode.luaK_getlabel(fs);
        condexit = cond(ls);
        enterblock(fs, bl, 1);
        checknext(ls, LuaLex.RESERVED.TK_DO);
        block(ls);
        LuaCode.luaK_patchlist(fs, LuaCode.luaK_jump(fs), whileinit);
        check_match(ls, LuaLex.RESERVED.TK_END, LuaLex.RESERVED.TK_WHILE, line);
        leaveblock(fs);
        LuaCode.luaK_patchtohere(fs, condexit); // false conditions finish the loop 
    }
    function repeatstat(ls, line) {
        // repeatstat . REPEAT block UNTIL cond 
        let condexit;
        const fs = ls.fs;
        const repeat_init = LuaCode.luaK_getlabel(fs);
        const bl1 = new BlockCnt(), bl2 = new BlockCnt();
        enterblock(fs, bl1, 1); // loop block 
        enterblock(fs, bl2, 0); // scope block 
        LuaLex.luaX_next(ls); // skip REPEAT 
        chunk(ls);
        check_match(ls, LuaLex.RESERVED.TK_UNTIL, LuaLex.RESERVED.TK_REPEAT, line);
        condexit = cond(ls); // read condition (inside scope block) 
        if (bl2.upval === 0) {
            // no upvalues? 
            leaveblock(fs); // finish scope 
            LuaCode.luaK_patchlist(ls.fs, condexit, repeat_init); // close the loop 
        }
        else {
            // complete semantics when there are upvalues 
            breakstat(ls); // if condition then break 
            LuaCode.luaK_patchtohere(ls.fs, condexit); // else... 
            leaveblock(fs); // finish scope... 
            LuaCode.luaK_patchlist(ls.fs, LuaCode.luaK_jump(fs), repeat_init); // and repeat 
        }
        leaveblock(fs); // finish loop 
    }
    function exp1(ls) {
        const e = new expdesc();
        let k;
        expr(ls, e);
        k = expkindToInt(e.k);
        LuaCode.luaK_exp2nextreg(ls.fs, e);
        return k;
    }
    function forbody(ls, base_, line, nvars, isnum) {
        // forbody . DO block 
        const bl = new BlockCnt();
        const fs = ls.fs;
        let prep, endfor;
        adjustlocalvars(ls, 3); // control variables 
        checknext(ls, LuaLex.RESERVED.TK_DO);
        prep = (isnum !== 0) ? LuaCode.luaK_codeAsBx(fs, LuaOpCodes.OpCode.OP_FORPREP, base_, LuaCode.NO_JUMP) : LuaCode.luaK_jump(fs);
        enterblock(fs, bl, 0); // scope for declared variables 
        adjustlocalvars(ls, nvars);
        LuaCode.luaK_reserveregs(fs, nvars);
        block(ls);
        leaveblock(fs); // end of scope for declared variables 
        LuaCode.luaK_patchtohere(fs, prep);
        endfor = (isnum !== 0) ? LuaCode.luaK_codeAsBx(fs, LuaOpCodes.OpCode.OP_FORLOOP, base_, LuaCode.NO_JUMP) : LuaCode.luaK_codeABC(fs, LuaOpCodes.OpCode.OP_TFORLOOP, base_, 0, nvars);
        LuaCode.luaK_fixline(fs, line); // pretend that `OP_FOR' starts the loop 
        LuaCode.luaK_patchlist(fs, ((isnum !== 0) ? endfor : LuaCode.luaK_jump(fs)), prep + 1);
    }
    function fornum(ls, varname, line) {
        // fornum . NAME = exp1,exp1[,exp1] forbody 
        const fs = ls.fs;
        const base_ = fs.freereg;
        new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for index)"), 0);
        new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for limit)"), 1);
        new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for step)"), 2);
        new_localvar(ls, varname, 3);
        checknext(ls, 61); // '='
        exp1(ls); // initial value 
        checknext(ls, 44); // ','
        exp1(ls); // limit 
        if (testnext(ls, 44) !== 0) { // ','
            exp1(ls); // optional step 
        }
        else {
            // default step = 1 
            LuaCode.luaK_codeABx(fs, LuaOpCodes.OpCode.OP_LOADK, fs.freereg, LuaCode.luaK_numberK(fs, 1));
            LuaCode.luaK_reserveregs(fs, 1);
        }
        forbody(ls, base_, line, 1, 1);
    }
    function forlist(ls, indexname) {
        // forlist . NAME {,NAME} IN explist1 forbody 
        const fs = ls.fs;
        const e = new expdesc();
        let nvars = 0;
        let line;
        const base_ = fs.freereg;
        // create control variables 
        new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for generator)"), nvars++);
        new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for state)"), nvars++);
        new_localvarliteral(ls, CLib.CharPtr.toCharPtr("(for control)"), nvars++);
        // create declared variables 
        new_localvar(ls, indexname, nvars++);
        while (testnext(ls, 44) !== 0) { // ','
            new_localvar(ls, str_checkname(ls), nvars++);
        }
        checknext(ls, LuaLex.RESERVED.TK_IN);
        line = ls.linenumber;
        adjust_assign(ls, 3, explist1(ls, e), e);
        LuaCode.luaK_checkstack(fs, 3); // extra space to call generator 
        forbody(ls, base_, line, nvars - 3, 0);
    }
    function forstat(ls, line) {
        // forstat . FOR (fornum | forlist) END 
        const fs = ls.fs;
        let varname;
        const bl = new BlockCnt();
        enterblock(fs, bl, 1); // scope for loop and control variables 
        LuaLex.luaX_next(ls); // skip `for' 
        varname = str_checkname(ls); // first variable name 
        switch (ls.t.token) {
            case 61: { // '='
                fornum(ls, varname, line);
                break;
            }
            case 44: // ','
            case LuaLex.RESERVED.TK_IN: {
                forlist(ls, varname);
                break;
            }
            default: {
                LuaLex.luaX_syntaxerror(ls, CLib.CharPtr.toCharPtr(LuaConf.LUA_QL("=") + " or " + LuaConf.LUA_QL("in") + " expected"));
                break;
            }
        }
        check_match(ls, LuaLex.RESERVED.TK_END, LuaLex.RESERVED.TK_FOR, line);
        leaveblock(fs); // loop scope (`break' jumps to this point) 
    }
    function test_then_block(ls) {
        // test_then_block . [IF | ELSEIF] cond THEN block 
        let condexit;
        LuaLex.luaX_next(ls); // skip IF or ELSEIF 
        condexit = cond(ls);
        checknext(ls, LuaLex.RESERVED.TK_THEN);
        block(ls); // `then' part 
        return condexit;
    }
    function ifstat(ls, line) {
        // ifstat . IF cond THEN block {ELSEIF cond THEN block} [ELSE block] END 
        const fs = ls.fs;
        let flist;
        const escapelist = Conv.newInts(1);
        escapelist[0] = LuaCode.NO_JUMP;
        flist = test_then_block(ls); // IF cond THEN block 
        while (ls.t.token === LuaLex.RESERVED.TK_ELSEIF) {
            LuaCode.luaK_concat(fs, escapelist, LuaCode.luaK_jump(fs)); //ref
            LuaCode.luaK_patchtohere(fs, flist);
            flist = test_then_block(ls); // ELSEIF cond THEN block 
        }
        if (ls.t.token === LuaLex.RESERVED.TK_ELSE) {
            LuaCode.luaK_concat(fs, escapelist, LuaCode.luaK_jump(fs)); //ref
            LuaCode.luaK_patchtohere(fs, flist);
            LuaLex.luaX_next(ls); // skip ELSE (after patch, for correct line info) 
            block(ls); // `else' part 
        }
        else {
            LuaCode.luaK_concat(fs, escapelist, flist); //ref
        }
        LuaCode.luaK_patchtohere(fs, escapelist[0]);
        check_match(ls, LuaLex.RESERVED.TK_END, LuaLex.RESERVED.TK_IF, line);
    }
    function localfunc(ls) {
        const v = new expdesc(), b = new expdesc();
        const fs = ls.fs;
        new_localvar(ls, str_checkname(ls), 0);
        init_exp(v, expkind.VLOCAL, fs.freereg);
        LuaCode.luaK_reserveregs(fs, 1);
        adjustlocalvars(ls, 1);
        body(ls, b, 0, ls.linenumber);
        LuaCode.luaK_storevar(fs, v, b);
        // debug information will only see the variable after this point! 
        getlocvar(fs, fs.nactvar - 1).startpc = fs.pc;
    }
    function localstat(ls) {
        // stat . LOCAL NAME {`,' NAME} [`=' explist1] 
        let nvars = 0;
        let nexps;
        const e = new expdesc();
        do {
            new_localvar(ls, str_checkname(ls), nvars++);
        } while (testnext(ls, 44) !== 0); // ','
        if (testnext(ls, 61) !== 0) { // '='
            nexps = explist1(ls, e);
        }
        else {
            e.k = expkind.VVOID;
            nexps = 0;
        }
        adjust_assign(ls, nvars, nexps, e);
        adjustlocalvars(ls, nvars);
    }
    function funcname(ls, v) {
        // funcname . NAME {field} [`:' NAME] 
        let needself = 0;
        singlevar(ls, v);
        while (ls.t.token === 46) { // '.'
            field(ls, v);
        }
        if (ls.t.token === 58) { // ':'
            needself = 1;
            field(ls, v);
        }
        return needself;
    }
    function funcstat(ls, line) {
        // funcstat . FUNCTION funcname body 
        let needself;
        const v = new expdesc(), b = new expdesc();
        LuaLex.luaX_next(ls); // skip FUNCTION 
        needself = funcname(ls, v);
        body(ls, b, needself, line);
        LuaCode.luaK_storevar(ls.fs, v, b);
        LuaCode.luaK_fixline(ls.fs, line); // definition `happens' in the first line 
    }
    function exprstat(ls) {
        // stat . func | assignment 
        const fs = ls.fs;
        const v = new LHS_assign();
        primaryexp(ls, v.v);
        if (v.v.k === expkind.VCALL) { // stat. func 
            LuaOpCodes.SETARG_C(LuaCode.getcode(fs, v.v), 1); // call statement uses no results 
        }
        else {
            // stat . assignment 
            v.prev = null;
            assignment(ls, v, 1);
        }
    }
    function retstat(ls) {
        // stat . RETURN explist 
        const fs = ls.fs;
        const e = new expdesc();
        let first, nret; // registers with returned values 
        LuaLex.luaX_next(ls); // skip RETURN 
        if ((block_follow(ls.t.token) !== 0) || ls.t.token === 59) { // ';'
            first = nret = 0; // return no values 
        }
        else {
            nret = explist1(ls, e); // optional return values 
            if (hasmultret(e.k) !== 0) {
                LuaCode.luaK_setmultret(fs, e);
                if (e.k === expkind.VCALL && nret === 1) {
                    // tail call? 
                    LuaOpCodes.SET_OPCODE(LuaCode.getcode(fs, e), LuaOpCodes.OpCode.OP_TAILCALL);
                    LuaLimits.lua_assert(LuaOpCodes.GETARG_A(LuaCode.getcode(fs, e)) === fs.nactvar);
                }
                first = fs.nactvar;
                nret = Lua.LUA_MULTRET; // return all values 
            }
            else {
                if (nret === 1) { // only one single value? 
                    first = LuaCode.luaK_exp2anyreg(fs, e);
                }
                else {
                    LuaCode.luaK_exp2nextreg(fs, e); // values must go to the `stack' 
                    first = fs.nactvar; // return all `active' values 
                    LuaLimits.lua_assert(nret === fs.freereg - first);
                }
            }
        }
        LuaCode.luaK_ret(fs, first, nret);
    }
    function statement(ls) {
        const line = ls.linenumber; // may be needed for error messages 
        switch (ls.t.token) {
            case LuaLex.RESERVED.TK_IF: {
                // stat . ifstat 
                ifstat(ls, line);
                return 0;
            }
            case LuaLex.RESERVED.TK_WHILE: {
                // stat . whilestat 
                whilestat(ls, line);
                return 0;
            }
            case LuaLex.RESERVED.TK_DO: {
                // stat . DO block END 
                LuaLex.luaX_next(ls); // skip DO 
                block(ls);
                check_match(ls, LuaLex.RESERVED.TK_END, LuaLex.RESERVED.TK_DO, line);
                return 0;
            }
            case LuaLex.RESERVED.TK_FOR: {
                // stat . forstat 
                forstat(ls, line);
                return 0;
            }
            case LuaLex.RESERVED.TK_REPEAT: {
                // stat . repeatstat 
                repeatstat(ls, line);
                return 0;
            }
            case LuaLex.RESERVED.TK_FUNCTION: {
                funcstat(ls, line); // stat. funcstat 
                return 0;
            }
            case LuaLex.RESERVED.TK_LOCAL: {
                // stat . localstat 
                LuaLex.luaX_next(ls); // skip LOCAL 
                if (testnext(ls, LuaLex.RESERVED.TK_FUNCTION) !== 0) { // local function? 
                    localfunc(ls);
                }
                else {
                    localstat(ls);
                }
                return 0;
            }
            case LuaLex.RESERVED.TK_RETURN: {
                // stat . retstat 
                retstat(ls);
                return 1; // must be last statement 
            }
            case LuaLex.RESERVED.TK_BREAK: {
                // stat . breakstat 
                LuaLex.luaX_next(ls); // skip BREAK 
                breakstat(ls);
                return 1; // must be last statement 
            }
            default: {
                exprstat(ls);
                return 0; // to avoid warnings 
            }
        }
    }
    function chunk(ls) {
        // chunk . { stat [`;'] } 
        let islast = 0;
        enterlevel(ls);
        while ((islast === 0) && (block_follow(ls.t.token) === 0)) {
            islast = statement(ls);
            testnext(ls, 59); // ';'
            LuaLimits.lua_assert(ls.fs.f.maxstacksize >= ls.fs.freereg && ls.fs.freereg >= ls.fs.nactvar);
            ls.fs.freereg = ls.fs.nactvar; // free registers 
        }
        leavelevel(ls);
    }
    // }====================================================================== 
})(LuaParser || (LuaParser = {}));
// Java LuaPrint.java
var LuaPrint;
(function (LuaPrint) {
    function luaU_print(f, full) {
        PrintFunction(f, full);
    }
    LuaPrint.luaU_print = luaU_print;
    function PrintString(ts) {
        let s = LuaObject.getstr(ts);
        const n = ts.getTsv().len;
        CLib.putchar(34); // '"'
        for (let i = 0; i < n; i++) {
            const c = s.get(i);
            switch (c) {
                case 34: { // '"'
                    CLib.printf(CLib.CharPtr.toCharPtr("\\\""));
                    break;
                }
                case 92: { // '\\'
                    CLib.printf(CLib.CharPtr.toCharPtr("\\\\"));
                    break;
                }
                case 7: { // '\a'
                    CLib.printf(CLib.CharPtr.toCharPtr("\\a"));
                    break;
                }
                case 8: { // '\b'
                    CLib.printf(CLib.CharPtr.toCharPtr("\\b"));
                    break;
                }
                case 12: { // '\f'
                    CLib.printf(CLib.CharPtr.toCharPtr("\\f"));
                    break;
                }
                case 10: { // '\n'
                    CLib.printf(CLib.CharPtr.toCharPtr("\\n"));
                    break;
                }
                case 13: { // '\r'
                    CLib.printf(CLib.CharPtr.toCharPtr("\\r"));
                    break;
                }
                case 9: { // '\t'
                    CLib.printf(CLib.CharPtr.toCharPtr("\\t"));
                    break;
                }
                case 11: { // '\v'
                    CLib.printf(CLib.CharPtr.toCharPtr("\\v"));
                    break;
                }
                default: {
                    if (CLib.isprint(Conv.toByte(c))) {
                        CLib.putchar(c);
                    }
                    else {
                        CLib.printf(CLib.CharPtr.toCharPtr("\\%03u"), Conv.toByte(c));
                    }
                    break;
                }
            }
        }
        CLib.putchar(34); // '"'
    }
    LuaPrint.PrintString = PrintString;
    function PrintConstant(f, i) {
        const o = f.k[i];
        switch (LuaObject.ttype(o)) {
            case Lua.LUA_TNIL: {
                CLib.printf(CLib.CharPtr.toCharPtr("nil"));
                break;
            }
            case Lua.LUA_TBOOLEAN: {
                CLib.printf(LuaObject.bvalue(o) !== 0 ? CLib.CharPtr.toCharPtr("true") : CLib.CharPtr.toCharPtr("false"));
                break;
            }
            case Lua.LUA_TNUMBER: {
                CLib.printf(CLib.CharPtr.toCharPtr(LuaConf.LUA_NUMBER_FMT), LuaObject.nvalue(o));
                break;
            }
            case Lua.LUA_TSTRING: {
                PrintString(LuaObject.rawtsvalue(o));
                break;
            }
            default: {
                // cannot happen
                CLib.printf(CLib.CharPtr.toCharPtr("? type=%d"), LuaObject.ttype(o));
                break;
            }
        }
    }
    function PrintCode(f) {
        const code = f.code;
        const n = f.sizecode;
        for (let pc = 0; pc < n; pc++) {
            const i = f.code[pc];
            const o = LuaOpCodes.GET_OPCODE(i);
            const a = LuaOpCodes.GETARG_A(i);
            const b = LuaOpCodes.GETARG_B(i);
            const c = LuaOpCodes.GETARG_C(i);
            const bx = LuaOpCodes.GETARG_Bx(i);
            const sbx = LuaOpCodes.GETARG_sBx(i);
            const line = LuaDebug.getline(f, pc);
            CLib.printf(CLib.CharPtr.toCharPtr("\t%d\t"), pc + 1);
            if (line > 0) {
                CLib.printf(CLib.CharPtr.toCharPtr("[%d]\t"), line);
            }
            else {
                CLib.printf(CLib.CharPtr.toCharPtr("[-]\t"));
            }
            CLib.printf(CLib.CharPtr.toCharPtr("%-9s\t"), LuaOpCodes.luaP_opnames[o]);
            switch (LuaOpCodes.getOpMode(o)) {
                case LuaOpCodes.OpMode.iABC: {
                    CLib.printf(CLib.CharPtr.toCharPtr("%d"), a);
                    if (LuaOpCodes.getBMode(o) !== LuaOpCodes.OpArgMask.OpArgN) {
                        CLib.printf(CLib.CharPtr.toCharPtr(" %d"), (LuaOpCodes.ISK(b) !== 0) ? (-1 - LuaOpCodes.INDEXK(b)) : b);
                    }
                    if (LuaOpCodes.getCMode(o) !== LuaOpCodes.OpArgMask.OpArgN) {
                        CLib.printf(CLib.CharPtr.toCharPtr(" %d"), (LuaOpCodes.ISK(c) !== 0) ? (-1 - LuaOpCodes.INDEXK(c)) : c);
                    }
                    break;
                }
                case LuaOpCodes.OpMode.iABx: {
                    if (LuaOpCodes.getBMode(o) === LuaOpCodes.OpArgMask.OpArgK) {
                        CLib.printf(CLib.CharPtr.toCharPtr("%d %d"), a, -1 - bx);
                    }
                    else {
                        CLib.printf(CLib.CharPtr.toCharPtr("%d %d"), a, bx);
                    }
                    break;
                }
                case LuaOpCodes.OpMode.iAsBx:
                    if (o === LuaOpCodes.OpCode.OP_JMP) {
                        CLib.printf(CLib.CharPtr.toCharPtr("%d"), sbx);
                    }
                    else {
                        CLib.printf(CLib.CharPtr.toCharPtr("%d %d"), a, sbx);
                    }
                    break;
            }
            switch (o) {
                case LuaOpCodes.OpCode.OP_LOADK: {
                    CLib.printf(CLib.CharPtr.toCharPtr("\t; "));
                    PrintConstant(f, bx);
                    break;
                }
                case LuaOpCodes.OpCode.OP_GETUPVAL:
                case LuaOpCodes.OpCode.OP_SETUPVAL: {
                    CLib.printf(CLib.CharPtr.toCharPtr("\t; %s"), (f.sizeupvalues > 0) ? LuaObject.getstr(f.upvalues[b]) : CLib.CharPtr.toCharPtr("-"));
                    break;
                }
                case LuaOpCodes.OpCode.OP_GETGLOBAL:
                case LuaOpCodes.OpCode.OP_SETGLOBAL: {
                    CLib.printf(CLib.CharPtr.toCharPtr("\t; %s"), LuaObject.svalue(f.k[bx]));
                    break;
                }
                case LuaOpCodes.OpCode.OP_GETTABLE:
                case LuaOpCodes.OpCode.OP_SELF: {
                    if (LuaOpCodes.ISK(c) !== 0) {
                        CLib.printf(CLib.CharPtr.toCharPtr("\t; "));
                        PrintConstant(f, LuaOpCodes.INDEXK(c));
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_SETTABLE:
                case LuaOpCodes.OpCode.OP_ADD:
                case LuaOpCodes.OpCode.OP_SUB:
                case LuaOpCodes.OpCode.OP_MUL:
                case LuaOpCodes.OpCode.OP_DIV:
                case LuaOpCodes.OpCode.OP_POW:
                case LuaOpCodes.OpCode.OP_EQ:
                case LuaOpCodes.OpCode.OP_LT:
                case LuaOpCodes.OpCode.OP_LE: {
                    if (LuaOpCodes.ISK(b) !== 0 || LuaOpCodes.ISK(c) !== 0) {
                        CLib.printf(CLib.CharPtr.toCharPtr("\t; "));
                        if (LuaOpCodes.ISK(b) !== 0) {
                            PrintConstant(f, LuaOpCodes.INDEXK(b));
                        }
                        else {
                            CLib.printf(CLib.CharPtr.toCharPtr("-"));
                        }
                        CLib.printf(CLib.CharPtr.toCharPtr(" "));
                        if (LuaOpCodes.ISK(c) !== 0) {
                            PrintConstant(f, LuaOpCodes.INDEXK(c));
                        }
                        else {
                            CLib.printf(CLib.CharPtr.toCharPtr("-"));
                        }
                    }
                    break;
                }
                case LuaOpCodes.OpCode.OP_JMP:
                case LuaOpCodes.OpCode.OP_FORLOOP:
                case LuaOpCodes.OpCode.OP_FORPREP: {
                    CLib.printf(CLib.CharPtr.toCharPtr("\t; to %d"), sbx + pc + 2);
                    break;
                }
                case LuaOpCodes.OpCode.OP_CLOSURE: {
                    CLib.printf(CLib.CharPtr.toCharPtr("\t; %p"), CLib.VOID(f.p[bx]));
                    break;
                }
                case LuaOpCodes.OpCode.OP_SETLIST: {
                    if (c === 0) {
                        CLib.printf(CLib.CharPtr.toCharPtr("\t; %d"), Conv.toInt(code[++pc]));
                    }
                    else {
                        CLib.printf(CLib.CharPtr.toCharPtr("\t; %d"), c);
                    }
                    break;
                }
                default: {
                    break;
                }
            }
            CLib.printf(CLib.CharPtr.toCharPtr("\n"));
        }
    }
    function SS(x) {
        return (x === 1) ? "" : "s";
    }
    LuaPrint.SS = SS;
    function PrintHeader(f) {
        let s = LuaObject.getstr(f.source);
        if (s.get(0) === 64 /* '@' */ || s.get(0) === 61 /* '=' */) {
            s = s.next();
        }
        else if (s.get(0) === Lua.LUA_SIGNATURE.charCodeAt(0)) {
            s = CLib.CharPtr.toCharPtr("(bstring)");
        }
        else {
            s = CLib.CharPtr.toCharPtr("(string)");
        }
        CLib.printf(CLib.CharPtr.toCharPtr("\n%s <%s:%d,%d> (%d Instruction%s, %d bytes at %p)\n"), (f.linedefined === 0) ? "main" : "function", s, f.linedefined, f.lastlinedefined, f.sizecode, SS(f.sizecode), f.sizecode * CLib.GetUnmanagedSize(new ClassType(ClassType.TYPE_LONG)), CLib.VOID(f));
        CLib.printf(CLib.CharPtr.toCharPtr("%d%s param%s, %d slot%s, %d upvalue%s, "), f.numparams, (f.is_vararg !== 0) ? "+" : "", SS(f.numparams), f.maxstacksize, SS(f.maxstacksize), f.nups, SS(f.nups));
        CLib.printf(CLib.CharPtr.toCharPtr("%d local%s, %d constant%s, %d function%s\n"), f.sizelocvars, SS(f.sizelocvars), f.sizek, SS(f.sizek), f.sizep, SS(f.sizep));
    }
    function PrintConstants(f) {
        const n = f.sizek;
        CLib.printf(CLib.CharPtr.toCharPtr("constants (%d) for %p:\n"), n, CLib.VOID(f));
        for (let i = 0; i < n; i++) {
            CLib.printf(CLib.CharPtr.toCharPtr("\t%d\t"), i + 1);
            PrintConstant(f, i);
            CLib.printf(CLib.CharPtr.toCharPtr("\n"));
        }
    }
    function PrintLocals(f) {
        const n = f.sizelocvars;
        CLib.printf(CLib.CharPtr.toCharPtr("locals (%d) for %p:\n"), n, CLib.VOID(f));
        for (let i = 0; i < n; i++) {
            CLib.printf(CLib.CharPtr.toCharPtr("\t%d\t%s\t%d\t%d\n"), i, LuaObject.getstr(f.locvars[i].varname), f.locvars[i].startpc + 1, f.locvars[i].endpc + 1);
        }
    }
    function PrintUpvalues(f) {
        const n = f.sizeupvalues;
        CLib.printf(CLib.CharPtr.toCharPtr("upvalues (%d) for %p:\n"), n, CLib.VOID(f));
        if (f.upvalues == null) {
            return;
        }
        for (let i = 0; i < n; i++) {
            CLib.printf(CLib.CharPtr.toCharPtr("\t%d\t%s\n"), i, LuaObject.getstr(f.upvalues[i]));
        }
    }
    function PrintFunction(f, full) {
        const n = f.sizep;
        PrintHeader(f);
        PrintCode(f);
        if (full !== 0) {
            PrintConstants(f);
            PrintLocals(f);
            PrintUpvalues(f);
        }
        for (let i = 0; i < n; i++) {
            PrintFunction(f.p[i], full);
        }
    }
    LuaPrint.PrintFunction = PrintFunction;
})(LuaPrint || (LuaPrint = {}));
// Java LuaProgram.java
var LuaProgram;
(function (LuaProgram) {
    let globalL = null;
    let progname = CLib.CharPtr.toCharPtr(LuaConf.LUA_PROGNAME);
    function lstop(L, ar) {
        LuaDebug.lua_sethook(L, null, 0, 0);
        LuaAuxLib.luaL_error(L, CLib.CharPtr.toCharPtr("interrupted!"));
    }
    class lstop_delegate {
        exec(L, ar) {
            lstop(L, ar);
        }
    }
    LuaProgram.lstop_delegate = lstop_delegate;
    function laction(i) {
        LuaDebug.lua_sethook(globalL, new lstop_delegate(), Lua.LUA_MASKCALL | Lua.LUA_MASKRET | Lua.LUA_MASKCOUNT, 1);
    }
    function print_usage() {
        StreamProxy.ErrorWrite("usage: " + progname.toString() + " [options] [script [args]].\n" + "Available options are:\n" + "  -e stat  execute string " + LuaConf.LUA_QL("stat").toString() + "\n" + "  -l name  require library " + LuaConf.LUA_QL("name").toString() + "\n" + "  -i       enter interactive mode after executing " + LuaConf.LUA_QL("script").toString() + "\n" + "  -v       show version information\n" + "  --       stop handling options\n" + "  -        execute stdin and stop handling options\n");
    }
    function l_message(pname, msg) {
        if (CLib.CharPtr.isNotEqual(pname, null)) {
            CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s: "), pname);
        }
        CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s\n"), msg);
        CLib.fflush(CLib.stderr);
    }
    function report(L, status) {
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
    function traceback(L) {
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
    function docall(L, narg, clear) {
        let status;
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
    function print_version() {
        l_message(null, CLib.CharPtr.toCharPtr(Lua.LUA_RELEASE + "  " + Lua.LUA_COPYRIGHT));
    }
    function getargs(L, argv, n) {
        let i;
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
    function dofile(L, name) {
        const status = (LuaAuxLib.luaL_loadfile(L, name) !== 0) || (docall(L, 0, 1) !== 0) ? 1 : 0;
        return report(L, status);
    }
    function dostring(L, s, name) {
        const status = (LuaAuxLib.luaL_loadbuffer(L, s, CLib.strlen(s), name) !== 0) || (docall(L, 0, 1) !== 0) ? 1 : 0;
        return report(L, status);
    }
    function dolibrary(L, name) {
        Lua.lua_getglobal(L, CLib.CharPtr.toCharPtr("require"));
        LuaAPI.lua_pushstring(L, name);
        return report(L, docall(L, 1, 1));
    }
    function get_prompt(L, firstline) {
        let p;
        LuaAPI.lua_getfield(L, Lua.LUA_GLOBALSINDEX, (firstline !== 0) ? CLib.CharPtr.toCharPtr("_PROMPT") : CLib.CharPtr.toCharPtr("_PROMPT2"));
        p = Lua.lua_tostring(L, -1);
        if (CLib.CharPtr.isEqual(p, null)) {
            p = ((firstline !== 0) ? CLib.CharPtr.toCharPtr(LuaConf.LUA_PROMPT) : CLib.CharPtr.toCharPtr(LuaConf.LUA_PROMPT2));
        }
        Lua.lua_pop(L, 1); // remove global
        return p;
    }
    function incomplete(L, status) {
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
    function pushline(L, firstline) {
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
    function loadline(L) {
        let status;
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
    function dotty(L) {
        let status;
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
    function handle_script(L, argv, n) {
        let status;
        let fname;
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
    function collectargs(argv, pi, pv, pe) {
        let i;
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
    function runargs(L, argv, n) {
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
    function handle_luainit(L) {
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
    class SmainLua {
        constructor() {
            this.argc = 0;
            this.argv = null;
            this.status = 0;
        }
    }
    LuaProgram.SmainLua = SmainLua;
    function pmain(L) {
        const s = LuaAPI.lua_touserdata(L, 1);
        const argv = s.argv;
        let script;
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
    class pmain_delegate {
        exec(L) {
            return pmain(L);
        }
    }
    LuaProgram.pmain_delegate = pmain_delegate;
    class traceback_delegate {
        exec(L) {
            return traceback(L);
        }
    }
    LuaProgram.traceback_delegate = traceback_delegate;
    function MainLua(args) {
        // prepend the exe name to the arg list as it's done in C
        // so that we don't have to change any of the args indexing
        // code above
        const inargs = args || [];
        const newargs = new Array(inargs.length + 1).fill(null);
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
    LuaProgram.MainLua = MainLua;
})(LuaProgram || (LuaProgram = {}));
// Java LuacProgram.java
var LuacProgram;
(function (LuacProgram) {
    const PROGNAME = CLib.CharPtr.toCharPtr("luac"); // default program name
    const OUTPUT = CLib.CharPtr.toCharPtr(PROGNAME + ".out"); // default output file
    let listing = 0; // list bytecodes?
    let dumping = 1; // dump bytecodes?
    let stripping = 0; // strip debug information?
    const Output = OUTPUT; // default output file name
    let output = Output; // actual output file name
    let progname = PROGNAME; // actual program name
    function fatal(message) {
        CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s: %s\n"), progname, message);
        process.exit(CLib.EXIT_FAILURE);
    }
    function cannot(what) {
        CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s: cannot %s %s: %s\n"), progname, what, output, CLib.strerror(CLib.errno()));
        process.exit(CLib.EXIT_FAILURE);
    }
    function usage(message) {
        if (message.get(0) === 45 /* '-' */) {
            CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s: unrecognized option " + LuaConf.getLUA_QS().toString() + "\n"), progname, message);
        }
        else {
            CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("%s: %s\n"), progname, message);
        }
        CLib.fprintf(CLib.stderr, CLib.CharPtr.toCharPtr("usage: %s [options] [filenames].\n" + "Available options are:\n" + "  -        process stdin\n" + "  -l       list\n" + "  -o name  output to file " + LuaConf.LUA_QL("name").toString() + " (default is \"%s\")\n" + "  -p       parse only\n" + "  -s       strip debug information\n" + "  -v       show version information\n" + "  --       stop handling options\n"), progname, Output);
        process.exit(CLib.EXIT_FAILURE);
    }
    function doargs(argc, argv) {
        let i;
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
    function toproto(L, i) {
        return LuaObject.clvalue(LuaObject.TValue.plus(L.top, i)).l.p;
    }
    function combine(L, n) {
        if (n === 1) {
            return toproto(L, -1);
        }
        else {
            let pc;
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
    function writer(L, p, size, u) {
        return ((CLib.fwrite(p, Conv.toInt(size), 1, u) !== 1) && (size !== 0)) ? 1 : 0;
    }
    class writer_delegate {
        exec(L, p, sz, ud) {
            return writer(L, p, sz, ud);
        }
    }
    LuacProgram.writer_delegate = writer_delegate;
    class SmainLuac {
        constructor() {
            this.argc = 0;
            this.argv = null;
            this.status = 0;
        }
    }
    LuacProgram.SmainLuac = SmainLuac;
    function pmain(L) {
        const s = LuaAPI.lua_touserdata(L, 1);
        const argc = s.argc;
        const argv = s.argv;
        let f;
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
    function MainLuac(args) {
        // prepend the exe name to the arg list as it's done in C
        // so that we don't have to change any of the args indexing
        // code above
        const inargs = args || [];
        const newargs = new Array(inargs.length + 1).fill(null);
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
    LuacProgram.MainLuac = MainLuac;
    class pmain_delegate {
        exec(L) {
            return pmain(L);
        }
    }
    LuacProgram.pmain_delegate = pmain_delegate;
})(LuacProgram || (LuacProgram = {}));
// Java Program.java
var Program;
(function (Program) {
    function main(args) {
        if (false) {
            LuacProgram.MainLuac(args);
        }
        else {
            LuaProgram.MainLua(args);
        }
    }
    Program.main = main;
})(Program || (Program = {}));

if (typeof module !== "undefined") {
  module.exports = { GC, Conv, Lua, Tools, StreamProxy, DateTimeProxy, ClassType, LuaConf, LuaLimits, CLib, LuaZIO, LuaLex, LuaOpCodes, LuaTM, LuaObject, LuaTable, LuaState, LuaCode, LuaFunc, LuaString, LuaMem, LuaGC, LuaDo, LuaDebug, LuaAPI, LuaVM, LuaAuxLib, LuaLib, LuaBaseLib, LuaStrLib, LuaTableLib, LuaMathLib, LuaOSLib, LuaIOLib, LuaDebugLib, LuaLoadLib, LuaInit, LuaDump, LuaUndump, LuaParser, LuaPrint, LuaProgram, LuacProgram, Program };
}
