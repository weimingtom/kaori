// Java ClassType.java.
//
// ClassType is instantiated with `new ClassType(ClassType.TYPE_XXX)`, so it
// stays a real class (not a namespace).  Java's boxing has been removed:
// Alloc returns raw numbers (0) for the primitive numeric types.
class ClassType {
	//FIXME:remove typeof
	//TODO:need reimplementation->search for stub replacement
	//TODO:not implemented->search for empty stub
	//TODO:not sync
	private static readonly DONNOT_USE_REIMPLEMENT = false;

	//char //---
	public static readonly TYPE_CHAR = 1;
	//FIXME:TYPE_INT equal TYPE_INT32
	//int //typeof(int/*uint*/)
	public static readonly TYPE_INT = 2;
	//Double, Lua_Number
	public static readonly TYPE_DOUBLE = 3;
	// UInt32 Instruction //---
	public static readonly TYPE_LONG = 4;
	//LG
	public static readonly TYPE_LG = 5;
	//FilePtr
	public static readonly TYPE_FILEPTR = 6;
	//TValue; //---
	public static readonly TYPE_TVALUE = 7;
	//CClosure
	public static readonly TYPE_CCLOSURE = 8;
	//LClosure
	public static readonly TYPE_LCLOSURE = 9;
	//Table
	public static readonly TYPE_TABLE = 10;
	//GCObjectRef
	public static readonly TYPE_GCOBJECTREF = 11;
	//TString
	public static readonly TYPE_TSTRING = 12;
	//Node
	public static readonly TYPE_NODE = 13;
	//Udata
	public static readonly TYPE_UDATA = 14;
	//lua_State
	public static readonly TYPE_LUA_STATE = 15;
	//CallInfo //---
	public static readonly TYPE_CALLINFO = 16;
	//Proto //---
	public static readonly TYPE_PROTO = 17;
	//LocVar
	public static readonly TYPE_LOCVAR = 18;
	//---
	//Closure
	public static readonly TYPE_CLOSURE = 19;
	//UpVal
	public static readonly TYPE_UPVAL = 20;
	//Int32
	public static readonly TYPE_INT32 = 21;
	//GCObject
	public static readonly TYPE_GCOBJECT = 22;
	//---
	public static readonly TYPE_CHARPTR = 23;

	private type: number = 0;

	constructor(type: number) {
		this.type = type;
	}

	public GetTypeID(): number {
		return this.type;
	}

	public GetTypeString(): string {
		if (ClassType.DONNOT_USE_REIMPLEMENT) {
			return this.GetTypeString_csharp();
		}
		else {
			//TODO:not sync
			let result: string = null;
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

	public Alloc(): any {
		if (ClassType.DONNOT_USE_REIMPLEMENT) {
			return this.Alloc_csharp();
		}
		else {
			let result: any = null;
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

	public CanIndex(): boolean {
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

	public GetUnmanagedSize(): number {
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
	public GetMarshalSizeOf(): number {
		if (ClassType.DONNOT_USE_REIMPLEMENT) {
			return this.GetMarshalSizeOf_csharp();
		}
		else {
			//new method
			return this.GetUnmanagedSize();
		}
	}

	//only byValue type
	public ObjToBytes(b: any): number[] {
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
					const out: number[] = [];
					for (let i = 0; i < 8; i++) {
						out.push(Number((big >> BigInt(8 * i)) & BigInt(0xff)));
					}
					return out;
				}
				case ClassType.TYPE_DOUBLE: {
					const dv = new DataView(new ArrayBuffer(8));
					dv.setFloat64(0, Number(b), true);
					const out: number[] = [];
					for (let i = 0; i < 8; i++) out.push(dv.getUint8(i));
					return out;
				}
				case ClassType.TYPE_CHARPTR: {
					if (b instanceof CLib.CharPtr) {
						const out: number[] = [];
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
	public ObjToBytes2(b: any): number[] {
		if (ClassType.DONNOT_USE_REIMPLEMENT) {
			return this.ObjToBytes2_csharp(b);
		}
		else {
			return this.ObjToBytes(b);
		}
	}

	//TODO:need reimplementation
	public bytesToObj(bytes: number[]): any {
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
					for (let i = 0; i < 4; i++) dv.setUint8(i, (bytes[i] || 0) & 0xff);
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
					for (let i = 0; i < 8; i++) dv.setUint8(i, (bytes[i] || 0) & 0xff);
					return dv.getFloat64(0, true);
				}
				case ClassType.TYPE_CHARPTR: {
					const chars: number[] = [];
					for (let i = 0; i < bytes.length; i++) chars.push(bytes[i] & 0xff);
					chars.push(0);
					return CLib.CharPtr.toCharPtr(chars);
				}
				default:
					return null;
			}
		}
	}

	//number of ints inside a lua_Number
	public static GetNumInts(): number {
		//return sizeof(Double/*lua_Number*/) / sizeof(int); //FIXME:
		return 8 / 4;
	}

	public static SizeOfInt(): number {
		//return sizeof(int); //FIXME:
		return 4;
	}

	public static SizeOfLong(): number {
		//sizeof(long/*uint*/)
		//sizeof(long/*UInt32*//*Instruction*/));
		//return sizeof(long); //FIXME:
		return 8;
	}

	public static SizeOfDouble(): number {
		//sizeof(Double/*lua_Number*/)
		//return sizeof(double);//FIXME:
		return 8;
	}

	public static ConvertToSingle(o: any): number {
		//return Convert.ToSingle(o); //FIXME:
		return parseFloat(String(o));
	}

	public static ConvertToChar(str: string): number {
		return str.length > 0 ? Conv.charAt(str, 0) : 0;
	}

	// Java had three overloads:
	//   int    ConvertToInt32(String str)
	//   int    ConvertToInt32(long i)
	//   double ConvertToInt32(Object obj)
	// They are merged here; TS returns number in all cases.
	public static ConvertToInt32(x: any): number {
		if (typeof x === "number") {
			return Conv.toInt(x);
		}
		return parseInt(String(x), 10);
	}

	public static ConvertToInt32_object(i: any): number {
		//return Convert.ToInt32(i);//FIXME:
		return parseInt(String(i), 10);
	}

	public static ConvertToDouble(str: string, isSuccess: boolean[]): number {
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

	public static isNaN(d: number): boolean {
		return isNaN(d);
	}

	public static log2(x: number): number {
		if (ClassType.DONNOT_USE_REIMPLEMENT) {
			return ClassType.log2_csharp(x);
		}
		else {
			return Conv.toInt(Math.log(x) / Math.log(2));
		}
	}

	public static IsPunctuation(c: number): boolean {
		if (c === 44 ||     // ','
			c === 46 ||     // '.'
			c === 59 ||     // ';'
			c === 58 ||     // ':'
			c === 33 ||     // '!'
			c === 63 ||     // '?'
			c === 47 ||     // '/'
			c === 92 ||     // '\\'
			c === 39 ||     // '\''
			c === 34) {     // '"'
			return true;
		}
		else {
			return false;
		}
	}

	public static IndexOfAny(str: string, anyOf: number[]): number {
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

	public static Assert(condition: boolean): void;
	public static Assert(condition: boolean, message: string): void;
	public static Assert(condition: boolean, message?: string): void {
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

	public static processExec(strCmdLine: string): number {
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
	public ToArray(arr: any[]): any {
		if (ClassType.DONNOT_USE_REIMPLEMENT) {
			return this.ToArray_csharp(arr);
		}
		else {
			// JavaScript arrays are untyped; LuaUndump only needs the elements.
			return arr;
		}
	}

	public static GetBytes(d: number): number[] {
		//FIXME:
		// Java used Double.doubleToRawLongBits(d) and extracted the bytes from
		// least significant to most significant: little-endian byte order.
		const buf = new ArrayBuffer(8);
		const dv = new DataView(buf);
		dv.setFloat64(0, d, true);
		const ret = new Array<number>(8);
		for (let i = 0; i < 8; i++) {
			ret[i] = dv.getUint8(i);
		}
		return ret;
	}

	//--------------------------------
	//csharp only implementations
	//--------------------------------

	//using System.Runtime.Serialization.Formatters.Binary;
	private ObjToBytes2_csharp(b: any): number[] {
		return null;
	}

	private GetMarshalSizeOf_csharp(): number {
		return 0;
	}

	private bytesToObj_csharp(bytes: number[]): any {
		return null;
	}

	private ObjToBytes_csharp(b: any): number[] {
		return null;
	}

	private static processExec_csharp(strCmdLine: string): number {
		return 0;
	}

	private Alloc_csharp(): any {
		return null;
	}

	private static Assert_csharp(condition: boolean, message?: string): void {
	}

	private GetOriginalType_csharp(): any {
		return null;
	}

	private ToArray_csharp(arr: any[]): any {
		return null;
	}

	private CanIndex_csharp(): boolean {
		return false;
	}

	private GetTypeString_csharp(): string {
		return null;
	}

	private GetUnmanagedSize_csharp(): number {
		return 0;
	}

	public static IndexOfAny_csharp(str: string, anyOf: number[]): number {
		return 0;
	}

	public static log2_csharp(x: number): number {
		return 0;
	}
}
