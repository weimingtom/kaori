import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tsc = path.join(root, "node_modules", "typescript", "bin", "tsc");
execFileSync(process.execPath, [tsc, "-p", path.join(root, "tsconfig.json")], {
  cwd: root,
  stdio: "inherit",
});

const out = path.join(root, "dist", "kurumi.js");
const names = [
  "GC", "Conv", "Lua", "Tools", "StreamProxy", "DateTimeProxy", "ClassType",
  "LuaConf", "LuaLimits", "CLib", "LuaZIO", "LuaLex", "LuaOpCodes", "LuaTM",
  "LuaObject", "LuaTable", "LuaState", "LuaCode", "LuaFunc", "LuaString",
  "LuaMem", "LuaGC", "LuaDo", "LuaDebug", "LuaAPI", "LuaVM", "LuaAuxLib",
  "LuaLib", "LuaBaseLib", "LuaStrLib", "LuaTableLib", "LuaMathLib", "LuaOSLib",
  "LuaIOLib", "LuaDebugLib", "LuaLoadLib", "LuaInit", "LuaDump", "LuaUndump",
  "LuaParser", "LuaPrint", "LuaProgram", "LuacProgram", "Program"
];
let text = fs.readFileSync(out, "utf8");
text += "\nif (typeof module !== \"undefined\") {\n  module.exports = { " + names.join(", ") + " };\n}\n";
fs.writeFileSync(out, text);
console.log("built", out);
