// Minimal ambient declarations for the Node.js globals used by the port.
// The project compiles to a single CommonJS bundle without @types/node, so
// these are intentionally loose.
declare const require: any;
declare const process: any;
declare const module: any;
declare const exports: any;
declare const Buffer: any;
declare const console: any;
declare const __dirname: string;
declare const __filename: string;
declare const setTimeout: any;
declare const clearTimeout: any;
declare const setInterval: any;
declare const clearInterval: any;
