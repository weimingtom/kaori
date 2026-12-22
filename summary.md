# Java → TypeScript 转换总结

## 完成情况

已完成转换：`java/src/kurumi/` 下的 42 个 Java 文件全部生成对应的 TypeScript 文件，输出在 `ts/src/kurumi/` 下，共 45 个 `.ts` 文件。

额外文件：

- `GC.ts`：提取共享 GC 基类，打破 `LuaObject.GCheader` 与 `LuaState.GCObject` 的循环继承
- `Conv.ts`：Java `char`/`byte`/数组/字符串转换辅助函数
- `globals.d.ts`：单文件编译所需的 Node 全局变量声明

其余为原 `Tools.java`、`ClassType.java`、`StreamProxy.java` 等文件的对应移植。

## 相关文件

- `README.md`：构建、测试、移植方式和已处理的 Java 移植缺陷说明
- `dist/kurumi.js`：已构建的 CommonJS 包
- `package.json`：提供 `typecheck`、`build`、`test`、`lua` 脚本
- `test/basic.lua`、`test/extended.lua`：57 项基础检查 + 27 组扩展测试
- `test/smoke.cjs`：运行全部 Lua 测试并检查退出码
- `tools/build.mjs`：TypeScript 编译 + CommonJS 导出包装
- `tools/run-lua.cjs`：独立 Lua 运行器

## 验证结果

- `tsc --noEmit`：0 个错误
- `npm test`：57 项基础检查 + 27 组扩展测试全部通过
- 额外使用官方 Lua 5.1 测试脚本中的 19 个文件（`strings`、`errors`、`gc`、`db`、`pm`、`sort`、`closure` 等）进行抽查，全部通过。

已确认的限制包括：

- `files.lua` 的 stdio 缓冲语义（`setvbuf` 延迟写入未模拟）
- `os.execute`、动态库加载（`package.loadlib`）仍为原 Java 代码的 stub
- `io.popen` 不支持
- `DateTimeProxy` / `os.date` 仅支持 UTC/GMT 与 C locale
- 未模拟标准 C `stdio` 的完整缓冲时序

## 转换过程中修复的主要移植问题

- Node IO 的 EOF 处理与 EOF 读取（`fgets`、`read("*a")`）
- `string.char` / `string.byte` / 字面量转义 / 模式匹配中的有符号与无符号字节问题
- `table.sort` 分区循环中 `j_ref` 初始化错误
- `luaL_opt` 的 C 语义恢复
- `math.fmod` / `math.modf` / `math.frexp` 的 C 语义
- `math.huge` 为 `Infinity`
- `os.time` / `os.date` / `os.difftime` / `os.rename` / `os.setlocale` 的单位、年份与返回值修正
- 数字格式化为 Lua 5.1 的 `%.14g`
- `debug.gethook` 的返回值语义
- `luac` 参数切片
- GC 中 `CallInfo` 遍历的越界问题
- `string.dump` 与 `loadstring` 读取二进制块的往返转换（`ClassType` 字节序列化、`TYPE_DOUBLE` 大小、`LuaStrLib.writer`）
- 字符分类改为 C locale（ASCII），避免将 >= 128 的字节当作字母/标识符
- `print` / `io.write` / `fprintf` 按原始字节输出
- 文件写入失败时正确返回 `nil, message, errno`
- `setvbuf` 接受为 no-op

## 使用方式

```bash
cd ts
npm install
npm run build
npm test
node tools/run-lua.cjs path/to/script.lua
```
