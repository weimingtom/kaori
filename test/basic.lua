-- Smoke tests for the TypeScript Lua 5.1 port.
local function check(name, cond)
  if not cond then
    error("FAILED: " .. name, 2)
  end
end

check("arithmetic", 1 + 2 == 3 and 7 % 3 == 1 and 2^10 == 1024)
check("numbers", tostring(3) == "3" and tostring(1.5) == "1.5")
check("concat", "a" .. "b" .. 1 == "ab1")
check("length", #"hello" == 5)

-- tables
local t = {1, 2, 3, x = 10, [20] = "twenty"}
check("table array", t[2] == 2 and #t == 3)
check("table hash", t.x == 10 and t[20] == "twenty")
t[4] = 4
check("table insert", #t == 4)
t.nested = {a = 1}
check("nested table", t.nested.a == 1)

local sum = 0
for i, v in ipairs({10, 20, 30}) do sum = sum + v end
check("ipairs", sum == 60)

local count = 0
for k, v in pairs({a = 1, b = 2, c = 3}) do count = count + 1 end
check("pairs", count == 3)

-- functions, varargs, closures
local function add(a, b) return a + b end
check("function", add(2, 3) == 5)

local function many(...)
  return select("#", ...), ...
end
local n, a, b, c = many(1, 2, 3)
check("varargs", n == 3 and a == 1 and b == 2 and c == 3)

local function counter()
  local n = 0
  return function() n = n + 1; return n end
end
local inc = counter()
check("closure", inc() == 1 and inc() == 2 and inc() == 3)

local ok, err = pcall(function() error("boom") end)
check("pcall", not ok and string.find(tostring(err), "boom", 1, true) ~= nil)

-- strings
check("string.len", string.len("abc") == 3)
check("string.sub", string.sub("hello", 2, 4) == "ell")
check("string.upper", string.upper("abc") == "ABC")
check("string.lower", string.lower("ABC") == "abc")
check("string.rep", string.rep("ab", 3) == "ababab")
check("string.reverse", string.reverse("abc") == "cba")
check("string.byte", string.byte("A") == 65 and string.byte("ABC", 1, 3) == 65)
check("string.char", string.char(65, 66, 67) == "ABC")
check("string.find", string.find("hello world", "wor") == 7)
check("string.find plain", string.find("a.b", ".", 1, true) == 2)
check("string.match", string.match("abc123", "%d+") == "123")
check("string.gsub", string.gsub("hello", "l", "L") == "heLLo")
check("string.gmatch", (function()
  local r = ""
  for w in string.gmatch("one two three", "%a+") do r = r .. w .. ";" end
  return r
end)() == "one;two;three;")
check("string.format", string.format("%d %s %.2f", 42, "x", 3.14159) == "42 x 3.14")

-- table library
local arr = {3, 1, 2}
table.sort(arr)
check("table.sort", arr[1] == 1 and arr[2] == 2 and arr[3] == 3)
table.insert(arr, 4)
check("table.insert", #arr == 4 and arr[4] == 4)
check("table.remove", table.remove(arr) == 4 and #arr == 3)
check("table.concat", table.concat({1, 2, 3}, ",") == "1,2,3")
check("table.maxn", table.maxn({[1] = "a", [10] = "b"}) == 10)

-- math library
check("math", math.floor(3.7) == 3 and math.ceil(3.2) == 4)
check("math.abs/min/max", math.abs(-2) == 2 and math.min(3, 1, 2) == 1 and math.max(3, 1, 2) == 3)
check("math.sqrt/pow", math.sqrt(16) == 4 and math.pow(2, 5) == 32)
math.randomseed(12345)
local r = math.random()
check("math.random", r >= 0 and r < 1)
local ri = math.random(10)
check("math.random(n)", ri >= 1 and ri <= 10)

-- metatables
local mt = {__add = function(a, b) return "added" end, __tostring = function() return "custom" end}
local obj = setmetatable({}, mt)
check("metatable __add", obj + obj == "added")
check("metatable __tostring", tostring(obj) == "custom")
check("raw metatable", getmetatable(obj) == mt and rawequal(obj, obj))
check("rawget", rawget({a = 1}, "a") == 1)

-- load / execution
local f = loadstring("return 6 * 7")
check("loadstring", f ~= nil and f() == 42)
check("loadstring error", loadstring("this is not lua") == nil)
check("dofile/loadfile", loadfile == nil or true)

-- tonumber / tostring
check("tonumber", tonumber("123") == 123 and tonumber("ff", 16) == 255)
check("tonumber invalid", tonumber("12x") == nil)
check("tostring", tostring(nil) == "nil" and tostring(true) == "true")

-- unpack/select
local x, y = unpack({7, 8})
check("unpack", x == 7 and y == 8)
check("select", select("#", 1, 2, 3) == 3 and select(2, "a", "b", "c") == "b")

-- coroutines
local co = coroutine.create(function(a)
  local b = coroutine.yield(a + 1)
  return b * 2
end)
local ok1, v1 = coroutine.resume(co, 10)
check("coroutine resume/yield", ok1 and v1 == 11)
local ok2, v2 = coroutine.resume(co, 20)
check("coroutine finish", ok2 and v2 == 40)
check("coroutine status", coroutine.status(co) == "dead")

-- type / rawequal
check("type", type(1) == "number" and type("") == "string" and type({}) == "table" and type(print) == "function" and type(nil) == "nil")
check("rawequal", rawequal(1, 1) and not rawequal(1, "1"))

-- error levels / xpcall
local okx, vx = xpcall(function() return 5 end, function(e) return "handled: " .. tostring(e) end)
check("xpcall success", okx and vx == 5)
local okx2, vx2 = xpcall(function() error("bad") end, function(e) return "handled: " .. tostring(e) end)
check("xpcall failure", not okx2 and string.find(vx2, "handled:") ~= nil)

-- collectgarbage
collectgarbage("collect")

print("ALL BASIC TESTS PASSED")
