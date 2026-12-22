-- Extended behavior checks. Each test is isolated so all failures are reported.
local tests = {}
local function test(name, fn) tests[#tests + 1] = {name, fn} end
local function eq(a, b, msg)
  if a ~= b then error((msg or "") .. " expected " .. tostring(b) .. ", got " .. tostring(a), 2) end
end

test("binary strings", function()
  local s = string.char(0, 65, 127, 128, 200, 255)
  eq(#s, 6)
  eq(string.byte(s, 1), 0)
  eq(string.byte(s, 2), 65)
  eq(string.byte(s, 3), 127)
  eq(string.byte(s, 4), 128)
  eq(string.byte(s, 5), 200)
  eq(string.byte(s, 6), 255)
  eq(string.byte(s, -1), 255)
  local b = {string.byte(s, 1, 6)}
  eq(#b, 6)
  eq(b[6], 255)
end)

test("string.char invalid values", function()
  local ok = pcall(string.char, -1)
  assert(not ok)
  local ok2 = pcall(string.char, 256)
  assert(not ok2)
  eq(string.char(0), "\0")
end)

test("long/bracket strings", function()
  local a = [[hello
world]]
  eq(a, "hello\nworld")
  local b = [==[a]]b]==]
  eq(b, "a]]b")
  local c = "a\0b\255c"
  eq(#c, 5)
  eq(string.byte(c, 2), 0)
  eq(string.byte(c, 4), 255)
  eq(string.byte(c, 5), 99)
end)

test("lexer escapes/numbers", function()
  eq("\65\066\067\068", "ABCD")
  eq(0xff, 255)
  eq(1e3, 1000)
  eq(1e-2, 0.01)
  eq(0.5, .5)
  eq(1., 1)
  eq((1 + 2) * 3, 9)
  eq(-2^2, -4)
  eq(3 % -2, -1)
  eq(-3 % 2, 1)
  eq(2^3^2, 512)
  eq("a" .. "b" .. "c", "abc")
  eq(1 .. 2, "12")
end)

test("table.sort larger/comparator", function()
  local a = {}
  for i = 1, 100 do a[i] = (i * 37) % 101 end
  table.sort(a)
  for i = 1, 99 do assert(a[i] <= a[i + 1], "not sorted at " .. i) end
  local b = {5, 2, 8, 1, 9, 3}
  table.sort(b, function(x, y) return x > y end)
  eq(table.concat(b, ","), "9,8,5,3,2,1")
end)

test("table ops", function()
  local t = {10, 20}
  table.insert(t, 1, 5)
  eq(table.concat(t, ","), "5,10,20")
  table.insert(t, 30)
  eq(table.concat(t, ","), "5,10,20,30")
  eq(table.remove(t, 2), 10)
  eq(table.concat(t, ","), "5,20,30")
  local acc = 0
  table.foreach({1, 2, 3}, function(k, v) acc = acc + v end)
  eq(acc, 6)
  local acc2 = 0
  table.foreachi({1, 2, 3}, function(i, v) acc2 = acc2 + i * v end)
  eq(acc2, 14)
  eq(table.getn({1, 2, 3}), 3)
end)

test("metatables", function()
  local base = {x = 1}
  local t = setmetatable({}, {__index = base})
  eq(t.x, 1)
  local log = {}
  local t2 = setmetatable({}, {__newindex = function(tb, k, v) rawset(tb, k, v * 2); log[#log + 1] = k end})
  t2.a = 5
  eq(t2.a, 10)
  eq(log[1], "a")
  local callable = setmetatable({}, {__call = function(self, a, b) return a + b end})
  eq(callable(2, 3), 5)
  local lt = function() return true end
  local a = setmetatable({}, {__lt = lt})
  local b = setmetatable({}, {__lt = lt})
  assert(a < b)
  local c = setmetatable({}, {__le = function() return true end})
  assert(c <= c)
  local d = setmetatable({}, {__concat = function(x, y) return "cat" end})
  eq(d .. "z", "cat")
  local e = setmetatable({}, {__unm = function() return 42 end})
  eq(-e, 42)
  -- Lua 5.1 does not invoke __len for tables, only for other types.
  local eqmt = function() return true end
  local g = setmetatable({}, {__eq = eqmt})
  local h = setmetatable({}, {__eq = eqmt})
  assert(g == h)
end)

test("metatable inheritance", function()
  local base = setmetatable({}, {__index = function() return "base" end})
  local t = setmetatable({}, {__index = base})
  eq(t.foo, "base")
end)

test("patterns", function()
  eq(string.match("  (a)  ", "%((.-)%)"), "a")
  eq(string.match("hello world", "(%w+) (%w+)", 1), "hello")
  local a, b = string.match("hello world", "(%w+) (%w+)")
  eq(a, "hello"); eq(b, "world")
  eq(string.find("abc", "b", 1, true), 2)
  eq(string.find("abc", "b", 3), nil)
  eq(string.match("abc", "()b()"), 2)
  local s, e = string.find("abc", "b")
  eq(s, 2); eq(e, 2)
  eq(string.gsub("hello world", "(%w+)", "%1 %1"), "hello hello world world")
  eq(string.gsub("abc", ".", {a = "A", b = "B"}), "ABc")
  eq(string.gsub("abc", ".", function(c) return string.upper(c) end), "ABC")
  eq(string.gsub("abc", "b", function() return nil end), "abc")
  eq(string.match("[x]", "%[(.)%]"), "x")
  eq(string.match("abc", "%b[]"), nil)
  eq(string.match("a(b)c", "%b()"), "(b)")
  eq(string.match("THE (quick) fox", "%f[%a]%a+"), "THE")
  eq(string.match("hello", "^hello$"), "hello")
  eq(string.gsub("hello", "l+", "L"), "heLo")
  eq(string.gsub("aaa", "a", "b", 2), "bba")
  eq(string.match("abc", "[a-c]+"), "abc")
  eq(string.match("abc", "[^a]+"), "bc")
  eq(string.match("A", "%u"), "A")
  eq(string.match("a", "%l"), "a")
  eq(string.match(" ", "%s"), " ")
  eq(string.match("9", "%w"), "9")
  eq(string.gsub("a\nb", "%s", ""), "ab")
  eq(string.gsub("abc", ".", "%%"), "%%%")
end)

test("string functions", function()
  eq(string.rep("ab", 3), "ababab")
  eq(string.sub("hello", -3), "llo")
  eq(string.sub("hello", 2, -2), "ell")
  eq(string.sub("hello", 10), "")
  eq(string.len(""), 0)
  eq(string.lower("ABC123"), "abc123")
  eq(string.upper("abc123"), "ABC123")
  eq(string.reverse(""), "")
  eq(string.find("", ""), 1)
  eq(string.match("", ""), "")
  eq(string.gsub("a.b", ".", "%."), "...")
  eq(string.format("%s|%d|%i|%u|%o|%x|%X", "s", -12, 12, 12, 12, 255, 255), "s|-12|12|12|14|ff|FF")
  eq(string.format("%5d|%-5d|%05d", 42, 42, 42), "   42|42   |00042")
  eq(string.format("%.3f|%10.2f|%-10.2f", 3.14159, 3.14159, 3.14159), "3.142|      3.14|3.14      ")
  eq(string.format("%q", "a\nb\0c\""), '"a\\\nb\\000c\\""')
  eq(string.format("%c%c", 65, 66), "AB")
  eq(string.format("%%"), "%")
  eq(string.format("%g|%.3g|%g", 1234.5, 1234.5, 0.00001), "1234.5|1.23e+03|1e-05")
end)

test("numeric edges", function()
  eq(tonumber("0x10"), 16)
  eq(tonumber("  10  "), 10)
  eq(tonumber("1e2"), 100)
  eq(tonumber(".5"), 0.5)
  eq(tonumber("nan"), nil)
  eq(tonumber("inf"), nil)
  eq(math.huge, 1 / 0)
  assert(math.huge > 0)
  eq(tostring(math.huge), "inf")
  eq(tostring(-math.huge), "-inf")
  eq(tostring(0/0), "nan")
  eq(math.fmod(7, 3), 1)
  eq(math.fmod(-7, 3), -1)
  eq(math.modf(3.5), 3)
  local ip, fp = math.modf(-3.5)
  eq(ip, -3); eq(fp, -0.5)
  local m, e = math.frexp(8)
  eq(m, 0.5); eq(e, 4)
  eq(math.ldexp(0.5, 4), 8)
  eq(math.log10(1000), 3)
  eq(math.deg(math.pi), 180)
  eq(math.rad(180), math.pi)
  eq(math.atan2(0, 1), 0)
end)

test("numbers", function()
  eq(tostring(3), "3")
  eq(tostring(-3), "-3")
  eq(tostring(0), "0")
  eq(tostring(1.5), "1.5")
  eq(tostring(1e30), "1e+30")
  eq(tonumber(tostring(1e30)), 1e30)
  eq(tonumber("10", 2), 2)
  eq(tonumber("ff", 16), 255)
  eq(tonumber("zz", 36), 1295)
  eq(tonumber("1.5", 10), 1.5)
  eq(tonumber("8", 8), nil)
end)

test("io file write/read", function()
  local name = os.tmpname()
  local f = assert(io.open(name, "w"))
  f:write("line1\nline2\n", 123, "\n")
  f:close()
  local g = assert(io.open(name, "r"))
  eq(g:read("*l"), "line1")
  eq(g:read("*l"), "line2")
  eq(g:read("*l"), "123")
  eq(g:read("*l"), nil)
  g:close()
  os.remove(name)
end)

test("io binary bytes", function()
  local name = os.tmpname()
  local f = assert(io.open(name, "wb"))
  f:write(string.char(0, 1, 127, 128, 200, 255))
  f:close()
  local g = assert(io.open(name, "rb"))
  local data = g:read("*a")
  g:close()
  os.remove(name)
  eq(#data, 6)
  eq(string.byte(data, 1), 0)
  eq(string.byte(data, 6), 255)
end)

test("io seek/read numbers", function()
  local name = os.tmpname()
  local f = assert(io.open(name, "w"))
  f:write("12 34.5\nrest")
  f:close()
  local g = assert(io.open(name, "r"))
  eq(g:read("*n"), 12)
  eq(g:read("*n"), 34.5)
  eq(g:read("*l"), "")
  eq(g:seek("set", 0), 0)
  eq(g:read(2), "12")
  eq(g:seek("cur", -2), 0)
  eq(g:seek("end", -4), 8)
  eq(g:read("*a"), "rest")
  g:close()
  os.remove(name)
end)

test("io lines", function()
  local name = os.tmpname()
  local f = assert(io.open(name, "w"))
  f:write("a\nb\nc")
  f:close()
  local t = {}
  for line in io.lines(name) do t[#t + 1] = line end
  eq(table.concat(t, ","), "a,b,c")
  os.remove(name)
end)

test("io type", function()
  local name = os.tmpname()
  local f = assert(io.open(name, "w"))
  eq(io.type(f), "file")
  f:close()
  eq(io.type(f), "closed file")
  eq(io.type(42), nil)
  os.remove(name)
end)

test("os basic", function()
  assert(type(os.clock()) == "number")
  assert(os.clock() >= 0)
  local t = os.time()
  assert(type(t) == "number" and t > 0)
  local d = os.date("*t", t)
  eq(type(d), "table")
  assert(type(d.year) == "number")
  assert(d.month >= 1 and d.month <= 12)
  assert(d.wday >= 1 and d.wday <= 7)
  assert(os.difftime(t + 10, t) == 10)
  eq(os.difftime(1234, 1000), 234)
  eq(os.getenv("__KURUMI_TS_TEST_ENV__"), "yes")
  eq(os.setlocale("C"), "C")
  eq(os.date("%Y-%m-%d", 0), "1970-01-01")
  eq(os.date("%H:%M:%S", 0), "00:00:00")
  eq(os.date("!%Y", 0), "1970")
  local d0 = os.date("*t", 86400)
  eq(d0.year, 1970); eq(d0.month, 1); eq(d0.day, 2); eq(d0.wday, 6)
  eq(os.time({year = 1970, month = 1, day = 1, hour = 0, min = 0, sec = 0}), 0)
  eq(os.time({year = 2000, month = 1, day = 1, hour = 0, min = 0, sec = 0}), 946684800)
  eq(os.time({year = 2000, month = 1, day = 1, hour = 0, min = 0, sec = 0, isdst = false}), 946684800)
  assert(type(os.date()) == "string")
  -- rename/remove
  local p1 = os.tmpname()
  local p2 = os.tmpname()
  local h = assert(io.open(p1, "w")); h:write("x"); h:close()
  os.remove(p2) -- os.tmpname() creates the target; Windows rename will not overwrite it
  assert(os.rename(p1, p2))
  assert(io.open(p1, "r") == nil)
  assert(os.remove(p2))
end)

test("require", function()
  local name = os.tmpname()
  local modname = "kurumi_ts_test_mod_" .. tostring(math.random(100000, 999999))
  local f = assert(io.open(name, "w"))
  f:write("local M = {value = 42}\nreturn M\n")
  f:close()
  package.path = name .. ";" .. package.path
  package.loaded[modname] = nil
  local m = require(modname)
  eq(m.value, 42)
  os.remove(name)
end)

test("debug", function()
  local function foo() return debug.traceback("msg") end
  local tb = foo()
  assert(string.find(tb, "msg", 1, true))
  local info = debug.getinfo(1, "Sln")
  assert(type(info) == "table")
  eq(info.what, "Lua")
  assert(info.currentline ~= nil)
  local ok, v = pcall(function() return debug.getinfo(1).what end)
  assert(ok and v == "Lua")
  local function bar(a, b) local c = a + b; return c end
  local name, val = debug.getlocal(1, 1)
  assert(type(name) == "string")
  eq(debug.gethook(), nil)
  local count = 0
  debug.sethook(function() count = count + 1 end, "c")
  bar(1, 2)
  debug.sethook()
  assert(count > 0)
end)

test("gc", function()
  collectgarbage("collect")
  local before = collectgarbage("count")
  local t = {}
  for i = 1, 10000 do t[i] = {i} end
  t = nil
  collectgarbage("collect")
  local after = collectgarbage("count")
  assert(type(before) == "number" and type(after) == "number")
  assert(type(collectgarbage("step")) == "boolean")
  eq(collectgarbage("setpause", 200), 200)
  eq(collectgarbage("setstepmul", 200), 200)
end)

test("coroutines", function()
  local function gen(n)
    return coroutine.wrap(function()
      for i = 1, n do coroutine.yield(i * i) end
    end)
  end
  local g = gen(4)
  eq(g(), 1); eq(g(), 4); eq(g(), 9); eq(g(), 16)
  local co = coroutine.create(function() error("coerr") end)
  local ok, err = coroutine.resume(co)
  assert(not ok and string.find(tostring(err), "coerr", 1, true))
  eq(coroutine.status(co), "dead")
  local co2 = coroutine.create(function() local x = coroutine.yield(1); return x end)
  eq(select(2, coroutine.resume(co2)), 1)
  eq(select(2, coroutine.resume(co2, 9)), 9)
  local wrapped = coroutine.wrap(function() return 7 end)
  eq(wrapped(), 7)
  local okw, errw = pcall(coroutine.wrap(function() error("werr") end))
  assert(not okw and string.find(tostring(errw), "werr", 1, true))
end)

test("load/loadfile", function()
  local f = loadstring("local a, b = ...; return a + b")
  eq(f(2, 3), 5)
  local f2, err = loadstring("return +")
  assert(f2 == nil and type(err) == "string")
  local name = os.tmpname()
  local h = assert(io.open(name, "w"))
  h:write("return 99")
  h:close()
  local f3 = assert(loadfile(name))
  eq(f3(), 99)
  eq(dofile(name), 99)
  os.remove(name)
  local env = {x = 5}
  local f4 = assert(loadstring("return x"))
  setfenv(f4, env)
  eq(f4(), 5)
  eq(getfenv(f4), env)
  -- load with a reader function
  local chunks = {"return ", "1 + 2"}
  local ci = 0
  local f5 = assert(load(function() ci = ci + 1; return chunks[ci] end))
  eq(f5(), 3)
  -- read errors are passed to the caller
  local bad, msg = load(function() return "return +" end)
  assert(bad == nil and type(msg) == "string")
end)

test("string.dump / binary chunks", function()
  local f = function(a, b) return a + b, "x" .. a end
  local d = string.dump(f)
  assert(type(d) == "string" and #d > 0)
  local g = assert(loadstring(d))
  local a, b = g(2, 3)
  eq(a, 5); eq(b, "x2")
  local f2 = assert(loadstring("return 'a\\0b\\255c'"))
  local s = f2()
  eq(#s, 5)
  eq(string.byte(s, 1), 97); eq(string.byte(s, 3), 98); eq(string.byte(s, 5), 99)
  local g2 = assert(loadstring(string.dump(f2)))
  eq(g2(), s)
  local function h(x)
    local y = x * 2
    if y > 10 then return y, "big" end
    return y, "small"
  end
  local h2 = assert(loadstring(string.dump(h)))
  local v, tag = h2(7)
  eq(v, 14); eq(tag, "big")
  -- loaded binary chunks can be passed through load with a reader
  local done = false
  local h3 = assert(load(function() if done then return nil end; done = true; return d end))
  eq(select(1, h3(1, 2)), 3)
end)

test("upvalues", function()
  local function make()
    local x = 0
    return function() x = x + 1; return x end, function() return x end
  end
  local inc, get = make()
  inc(); inc()
  eq(get(), 2)
end)

test("varargs", function()
  local function f(...)
    local t = {...}
    local n = select("#", ...)
    return n, t[1], t[n], select(2, ...)
  end
  local n, a, z, b = f(10, 20, 30)
  eq(n, 3); eq(a, 10); eq(z, 30); eq(b, 20)
  local function g(...) return ... end
  eq(g(1, 2, 3), 1)
  local function h(a, ...) return a, ... end
  local x, y, z = h(1, 2, 3)
  eq(x, 1); eq(y, 2); eq(z, 3)
end)

test("tail calls and recursion", function()
  local function fact(n) if n <= 1 then return 1 end return n * fact(n - 1) end
  eq(fact(10), 3628800)
  local function even(n) if n == 0 then return true end return odd(n - 1) end
  function odd(n) if n == 0 then return false end return even(n - 1) end
  eq(even(10000), true)
  local function sum(n, acc) if n == 0 then return acc end return sum(n - 1, acc + n) end
  eq(sum(100000, 0), 5000050000)
end)

local failed = 0
for _, t in ipairs(tests) do
  local ok, err = pcall(t[2])
  if ok then
    print("ok   " .. t[1])
  else
    failed = failed + 1
    print("FAIL " .. t[1] .. ": " .. tostring(err))
  end
end
print(string.format("%d tests, %d failed", #tests, failed))
if failed > 0 then error("extended tests failed") end

