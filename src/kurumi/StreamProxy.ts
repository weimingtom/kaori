// Java StreamProxy.java: synchronous RandomAccessFile / standard-stream adapter.
//
// The Java version is backed by java.io.RandomAccessFile and System.out/err/in.
// The TypeScript version uses Node's fs module with a file descriptor, a
// tracked file position, and an optional one-byte pushback slot (ungetc).
class StreamProxy {
	static readonly TYPE_FILE = 0;
	static readonly TYPE_STDOUT = 1;
	static readonly TYPE_STDIN = 2;
	static readonly TYPE_STDERR = 3;

	type: number = StreamProxy.TYPE_FILE;
	isOK: boolean = false;

	// Replaces Java's RandomAccessFile _file.
	_fd: number | null = null;
	// File offset of the next byte to read/write.
	_position: number = 0;
	// Byte pushed back by ungetc (consumed by Read/ReadByte).
	_pushback: number | null = null;
	// Whether ungetc also moved _position back while setting the pushback byte.
	private _pushbackAdjusted: boolean = false;
	// True for append modes ("a", "a+"): the OS writes at end-of-file.
	private _append: boolean = false;
	// Set when the most recent Write failed (closed file, write-only mode, ...).
	writeError: boolean = false;

	// Java had both a private no-argument constructor (used by the static
	// factories) and a (path, modeStr) constructor.  TS allows one
	// implementation, so the parameters are optional.
	constructor(path?: string, modeStr?: string) {
		this.isOK = false;
		this.type = StreamProxy.TYPE_FILE;
		if (path === undefined || modeStr === undefined) {
			return;
		}
		const fs = require("fs");
		let fd: number | null = null;
		try {
			// Lua/C modes: ignore the 'b' and 't' suffixes.
			let mode = String(modeStr).replace(/[bt]/g, "");
			// Also accept Java RandomAccessFile's "rw"/"rws"/"rwd" spellings.
			if (mode === "rw" || mode === "rws" || mode === "rwd") mode = "r+";

			let flags: string;
			switch (mode) {
				case "r": flags = "r"; break;
				case "r+": flags = "r+"; break;
				case "w": flags = "w"; break;
				case "w+": flags = "w+"; break;
				case "a": flags = "a"; this._append = true; break;
				case "a+": flags = "a+"; this._append = true; break;
				default:
					// Unsupported mode: fall through with isOK left false.
					return;
			}

			fd = fs.openSync(path, flags);
			this._fd = fd;
			this._position = this._append ? fs.fstatSync(fd).size : 0;
			this.isOK = true;
		} catch (e) {
			if (fd !== null) {
				try { fs.closeSync(fd); } catch (e2) { }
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

	Flush(): void {
		if (this.type === StreamProxy.TYPE_FILE) {
			const fd = this._fd;
			if (fd !== null) {
				try {
					const fs = require("fs");
					fs.fsyncSync(fd);
				} catch (e) { }
			}
		}
	}

	Close(): void {
		if (this.type === StreamProxy.TYPE_FILE) {
			const fd = this._fd;
			if (fd !== null) {
				try {
					const fs = require("fs");
					fs.closeSync(fd);
				} catch (e) { }
				this._fd = null;
			}
			this._pushback = null;
			this._pushbackAdjusted = false;
		}
	}

	/** Java: new String(buffer, offset, count) reproduced from byte values. */
	private static _bytesToString(bytes: number[], offset: number, count: number): string {
		const chars: number[] = new Array<number>(count);
		for (let i = 0; i < count; i++) {
			chars[i] = bytes[offset + i] & 0xff;
		}
		return Conv.charsToString(chars, 0, count);
	}

	Write(buffer: number[], offset: number, count: number): void {
		this.writeError = false;
		if (count <= 0) return;
		if (this.type === StreamProxy.TYPE_STDOUT) {
			// Lua strings are byte strings: write the bytes verbatim instead of
			// re-encoding them as UTF-8.  (Text output uses the String overload.)
			process.stdout.write(Buffer.from(buffer.slice(offset, offset + count).map(v => v & 0xff)));
		} else if (this.type === StreamProxy.TYPE_STDERR) {
			process.stderr.write(Buffer.from(buffer.slice(offset, offset + count).map(v => v & 0xff)));
		} else if (this.type === StreamProxy.TYPE_FILE) {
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
					} else {
						this._position = position + written;
					}
				} catch (e) {
					this.writeError = true;
				}
			} else {
				this.writeError = true;
			}
		} else {
			// TYPE_STDIN: no-op (as in the original).
			this.writeError = true;
		}
	}

	Read(bytes: number[], offset: number, count: number): number {
		if (this.type !== StreamProxy.TYPE_FILE || count <= 0) return 0;
		const fd = this._fd;
		if (fd === null) return 0;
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
				if (got >= count) return got;
			}

			const remaining = count - got;
			const buf = Buffer.alloc(remaining);
			const n = fs.readSync(fd, buf, 0, remaining, this._position);
			for (let i = 0; i < n; i++) {
				bytes[offset + got + i] = buf[i];
			}
			this._position += n;
			return got + n;
		} catch (e) {
			return 0;
		}
	}

	Seek(offset: number, origin: number): number {
		if (this.type === StreamProxy.TYPE_FILE) {
			const fd = this._fd;
			if (fd !== null) {
				try {
					const fs = require("fs");
					let pos: number;
					if (origin === CLib.SEEK_SET) {
						pos = offset;
					} else if (origin === CLib.SEEK_CUR) {
						pos = this._position + offset;
					} else if (origin === CLib.SEEK_END) {
						pos = fs.fstatSync(fd).size + offset;
					} else {
						return 0;
					}
					this._position = pos;
					this._pushback = null;
					this._pushbackAdjusted = false;
				} catch (e) { }
			}
		}
		return 0;
	}

	ReadByte(): number {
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
			} catch (e) {
				return -1;
			}
		} else if (this.type === StreamProxy.TYPE_FILE) {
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
				} catch (e) {
					return -1;
				}
			}
			return -1;
		} else {
			return -1;
		}
	}

	ungetc(c: number): void {
		if (c < 0) return; // ungetc(EOF) is a no-op
		if (this.type === StreamProxy.TYPE_FILE) {
			this._pushback = c & 0xff;
			if (this._position > 0) {
				this._position -= 1;
				this._pushbackAdjusted = true;
			} else {
				this._pushbackAdjusted = false;
			}
		} else if (this.type === StreamProxy.TYPE_STDIN) {
			this._pushback = c & 0xff;
			this._pushbackAdjusted = false;
		}
	}

	getPosition(): number {
		if (this.type === StreamProxy.TYPE_FILE && this._fd !== null) {
			return this._position;
		}
		return 0;
	}

	isEof(): boolean {
		if (this.type === StreamProxy.TYPE_FILE) {
			const fd = this._fd;
			if (fd !== null) {
				try {
					if (this._pushback !== null) return false;
					const fs = require("fs");
					return this._position >= fs.fstatSync(fd).size;
				} catch (e) { }
			}
		}
		return true;
	}

	//--------------------------------------

	static tmpfile(): StreamProxy {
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
		} catch (e) {
			result._fd = null;
			result.isOK = false;
		}
		return result;
	}

	static OpenStandardOutput(): StreamProxy {
		const result = new StreamProxy();
		result.type = StreamProxy.TYPE_STDOUT;
		result.isOK = true;
		return result;
	}

	static OpenStandardInput(): StreamProxy {
		const result = new StreamProxy();
		result.type = StreamProxy.TYPE_STDIN;
		result.isOK = true;
		return result;
	}

	static OpenStandardError(): StreamProxy {
		const result = new StreamProxy();
		result.type = StreamProxy.TYPE_STDERR;
		result.isOK = true;
		return result;
	}

	static GetCurrentDirectory(): string {
		return process.cwd();
	}

	static Delete(path: string): void {
		const fs = require("fs");
		fs.unlinkSync(path);
	}

	static Move(path1: string, path2: string): void {
		const fs = require("fs");
		fs.renameSync(path1, path2);
	}

	static GetTempFileName(): string | null {
		const fs = require("fs");
		const os = require("os");
		const path = require("path");
		try {
			const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kurumi-"));
			const file = path.join(dir, "tmpfile");
			const fd = fs.openSync(file, "w");
			fs.closeSync(fd);
			return file;
		} catch (e) {
			return null;
		}
	}

	static ReadLine(): string | null {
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
			} catch (e) {
				return hasRead ? line : null;
			}
		}
	}

	static Write(str: string): void {
		process.stdout.write(str);
	}

	static WriteLine(): void {
		process.stdout.write("\n");
	}

	static ErrorWrite(str: string): void {
		process.stderr.write(str);
	}
}
