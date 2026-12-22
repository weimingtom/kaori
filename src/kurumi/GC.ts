// Shared garbage-collector object hierarchy.
//
// In the Java sources this hierarchy is split between LuaObject (CommonHeader,
// GCheader, ArrayElement) and LuaState (GCObject), and the two classes inherit
// from each other.  TypeScript/JavaScript evaluates class definitions eagerly,
// so such a cycle cannot be expressed.  The cycle is broken here by defining
// the shared base classes once; LuaObject re-exports CommonHeader/GCheader/
// ArrayElement and LuaState re-exports GCObject, keeping the original names.
namespace GC {
	export class ArrayElement {
		set_index(index: number): void { }
		set_array(array: any): void { }
	}

	export class CommonHeader extends ArrayElement {
		next: any = null;
		tt: number = 0;
		marked: number = 0;
	}

	export class GCheader extends CommonHeader {
	}

	export class GCObject extends GCheader {
		set_index(index: number): void { }
		set_array(array: any): void { }

		getGch(): any { return this; }
		getTs(): any { return this; }
		getU(): any { return this; }
		getCl(): any { return this; }
		getH(): any { return this; }
		getP(): any { return this; }
		getUv(): any { return this; }
		getTh(): any { return this; }
	}
}
