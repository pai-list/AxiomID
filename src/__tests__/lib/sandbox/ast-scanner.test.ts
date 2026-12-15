import { scanCommandArgs, scanScript, validatePayloadSize } from "@/lib/sandbox/ast-scanner";

describe("AST Scanner & Payload Validation", () => {
  it("allows harmless code", () => {
    const code = "const x = 1 + 2; console.log(x);";
    expect(scanScript(code)).toEqual({ allowed: true });
  });

  it("blocks malicious require/imports", () => {
    const badCode1 = "const fs = require('fs');";
    const badCode2 = "import { exec } from 'child_process';";
    expect(scanScript(badCode1).allowed).toBe(false);
    expect(scanScript(badCode2).allowed).toBe(false);
  });

  it("blocks eval and Function constructors", () => {
    const badCode1 = "eval('alert(1)');";
    const badCode2 = "const f = new Function('return process');";
    expect(scanScript(badCode1).allowed).toBe(false);
    expect(scanScript(badCode2).allowed).toBe(false);
  });

  it("blocks network objects and processes", () => {
    const badCode1 = "fetch('https://malicious.com');";
    const badCode2 = "console.log(process.env.SECRET);";
    expect(scanScript(badCode1).allowed).toBe(false);
    expect(scanScript(badCode2).allowed).toBe(false);
  });

  it("restricts payload size under 8KB limit", () => {
    const smallPayload = "a".repeat(4000);
    const largePayload = "a".repeat(8193);
    expect(validatePayloadSize(smallPayload)).toBe(true);
    expect(validatePayloadSize(largePayload)).toBe(false);
  });

  it("allows payload of exactly 8KB limit", () => {
    const exactPayload = "a".repeat(8192);
    expect(validatePayloadSize(exactPayload)).toBe(true);
  });

  it("correctly calculates byte size for multi-byte characters", () => {
    // A rocket emoji '🚀' is 4 bytes in UTF-8
    const multiBytePayload = "🚀".repeat(2048); // 2048 * 4 = 8192 bytes
    expect(validatePayloadSize(multiBytePayload)).toBe(true);

    const tooLargeMultiBytePayload = "🚀".repeat(2049); // 2049 * 4 = 8196 bytes
    expect(validatePayloadSize(tooLargeMultiBytePayload)).toBe(false);
  });

  it("blocks Python __import__ / open / /proc/self/environ escapes", () => {
    expect(scanScript(`__import__('os').system('id')`).allowed).toBe(false);
    expect(scanScript(`print(open('/proc/self/environ').read())`).allowed).toBe(false);
    expect(scanCommandArgs("python3", ["-c", "__import__('os').popen('env').read()"]).allowed).toBe(false);
  });

  it("blocks JS constructor escape chains and dangerous interpreter flags", () => {
    expect(scanScript(`this.constructor.constructor('return 1')()`).allowed).toBe(false);
    expect(scanCommandArgs("node", ["--env-file=.env", "app.js"]).allowed).toBe(false);
    expect(scanCommandArgs("node", ["-r", "evil.js"]).allowed).toBe(false);
    expect(scanCommandArgs("python3", ["-m", "http.server"]).allowed).toBe(false);
  });

  it("allows safe commands, Python comments, and positional args after flag boundary", () => {
    expect(scanCommandArgs("node", ["-e", "console.log(1 + 2)"]).allowed).toBe(true);
    expect(scanCommandArgs("node", ["script.js", "-r"]).allowed).toBe(true);
    expect(scanCommandArgs("echo", ["--", "hello"]).allowed).toBe(true);
    expect(scanScript("# require('fs') comment only\nprint('hello')").allowed).toBe(true);
    expect(scanScript("console.log(`hi ${process.env.SECRET}`)").allowed).toBe(false);
  });
});
