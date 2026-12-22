// End-to-end smoke test: run test/basic.lua through the compiled TypeScript port.
const path = require("path");
const kurumi = require("../dist/kurumi.js");

// Prevent the host environment from injecting code at startup.
delete process.env.LUA_INIT;
process.env.__KURUMI_TS_TEST_ENV__ = "yes";

function run(file) {
  const status = kurumi.LuaProgram.MainLua([path.join(__dirname, file)]);
  if (status !== 0) {
    console.error("smoke test failed:", file, "status", status);
    process.exit(1);
  }
}

run("basic.lua");
run("extended.lua");
console.log("smoke tests OK");
