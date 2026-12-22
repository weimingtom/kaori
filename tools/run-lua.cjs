#!/usr/bin/env node
// Stand-alone Lua 5.1 runner backed by the compiled TypeScript port.
// Usage: node tools/run-lua.cjs [options] [script [args]]
const kurumi = require("../dist/kurumi.js");
const status = kurumi.LuaProgram.MainLua(process.argv.slice(2));
if (status !== 0) process.exitCode = status;
