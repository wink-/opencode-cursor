// tests/unit/utils/binary.test.ts
import { describe, test, expect } from "bun:test";
import { formatShellCommandForPlatform, resolveCursorAgentBinary } from "../../../src/utils/binary.js";

const neverExists = () => false;

describe("resolveCursorAgentBinary", () => {
  test("env override takes priority and skips filesystem checks", () => {
    const result = resolveCursorAgentBinary({
      env: { CURSOR_AGENT_EXECUTABLE: "/custom/cursor-agent" },
      existsSync: neverExists,
    });
    expect(result).toBe("/custom/cursor-agent");
  });

  test("env override wins over agent and cursor-agent known paths", () => {
    const result = resolveCursorAgentBinary({
      platform: "linux",
      env: { CURSOR_AGENT_EXECUTABLE: "/custom/agent" },
      existsSync: () => true,
      homedir: () => "/home/user",
    });
    expect(result).toBe("/custom/agent");
  });

  test("empty env override falls through to platform logic", () => {
    const result = resolveCursorAgentBinary({
      platform: "linux",
      env: { CURSOR_AGENT_EXECUTABLE: "", PATH: "" },
      existsSync: neverExists,
      homedir: () => "/home/user",
    });
    expect(result).toBe("agent");
  });

  test("win32: known path exists -> returns full .cmd path", () => {
    const result = resolveCursorAgentBinary({
      platform: "win32",
      env: { LOCALAPPDATA: "C:\\Users\\user\\AppData\\Local" },
      existsSync: (p) => p.endsWith("cursor-agent.cmd"),
      homedir: () => "C:\\Users\\user",
    });
    expect(result).toBe("C:\\Users\\user\\AppData\\Local\\cursor-agent\\cursor-agent.cmd");
  });

  test("win32: known path missing -> falls back to bare cursor-agent.cmd", () => {
    const result = resolveCursorAgentBinary({
      platform: "win32",
      env: { LOCALAPPDATA: "C:\\Users\\user\\AppData\\Local" },
      existsSync: neverExists,
      homedir: () => "C:\\Users\\user",
    });
    expect(result).toBe("cursor-agent.cmd");
  });

  test("win32: LOCALAPPDATA missing -> constructs from homedir, falls back to bare", () => {
    const result = resolveCursorAgentBinary({
      platform: "win32",
      env: {},
      existsSync: neverExists,
      homedir: () => "C:\\Users\\user",
    });
    expect(result).toBe("cursor-agent.cmd");
  });

  test("linux: agent known path preferred over cursor-agent known path", () => {
    const result = resolveCursorAgentBinary({
      platform: "linux",
      env: {},
      existsSync: (p) =>
        p === "/home/user/.cursor-agent/agent" ||
        p === "/home/user/.cursor-agent/cursor-agent",
      homedir: () => "/home/user",
    });
    expect(result).toBe("/home/user/.cursor-agent/agent");
  });

  test("linux: only cursor-agent known path exists -> returns that path", () => {
    const result = resolveCursorAgentBinary({
      platform: "linux",
      env: {},
      existsSync: (p) => p === "/home/user/.cursor-agent/cursor-agent",
      homedir: () => "/home/user",
    });
    expect(result).toBe("/home/user/.cursor-agent/cursor-agent");
  });

  test("linux: first missing, second agent exists -> returns /usr/local/bin/agent", () => {
    const result = resolveCursorAgentBinary({
      platform: "linux",
      env: {},
      existsSync: (p) => p === "/usr/local/bin/agent",
      homedir: () => "/home/user",
    });
    expect(result).toBe("/usr/local/bin/agent");
  });

  test("linux: agent known missing, /usr/local/bin/cursor-agent exists", () => {
    const result = resolveCursorAgentBinary({
      platform: "linux",
      env: {},
      existsSync: (p) => p === "/usr/local/bin/cursor-agent",
      homedir: () => "/home/user",
    });
    expect(result).toBe("/usr/local/bin/cursor-agent");
  });

  test("linux: no known path, PATH has agent (and cursor-agent) -> prefers agent", () => {
    const result = resolveCursorAgentBinary({
      platform: "linux",
      env: { PATH: "/opt/bin:/usr/bin" },
      existsSync: (p) =>
        p === "/opt/bin/agent" || p === "/usr/bin/cursor-agent",
      homedir: () => "/home/user",
    });
    expect(result).toBe("/opt/bin/agent");
  });

  test("linux: no known path, PATH has only cursor-agent -> returns that path", () => {
    const result = resolveCursorAgentBinary({
      platform: "linux",
      env: { PATH: "/usr/bin" },
      existsSync: (p) => p === "/usr/bin/cursor-agent",
      homedir: () => "/home/user",
    });
    expect(result).toBe("/usr/bin/cursor-agent");
  });

  test("linux: neither known path nor PATH entries -> falls back to bare agent", () => {
    const result = resolveCursorAgentBinary({
      platform: "linux",
      env: { PATH: "" },
      existsSync: neverExists,
      homedir: () => "/home/user",
    });
    expect(result).toBe("agent");
  });

  test("darwin: neither path exists -> falls back to agent (not .cmd)", () => {
    const result = resolveCursorAgentBinary({
      platform: "darwin",
      env: { PATH: "" },
      existsSync: neverExists,
      homedir: () => "/Users/user",
    });
    expect(result).toBe("agent");
  });

  test("darwin: agent known path preferred when both exist", () => {
    const result = resolveCursorAgentBinary({
      platform: "darwin",
      env: {},
      existsSync: (p) =>
        p === "/Users/user/.cursor-agent/agent" ||
        p === "/Users/user/.cursor-agent/cursor-agent",
      homedir: () => "/Users/user",
    });
    expect(result).toBe("/Users/user/.cursor-agent/agent");
  });
});

describe("formatShellCommandForPlatform", () => {
  test("win32: quotes resolved command paths that contain spaces", () => {
    const command = formatShellCommandForPlatform(
      "C:\\Users\\Walter Meier\\AppData\\Local\\cursor-agent\\cursor-agent.cmd",
      "win32",
    );

    expect(command).toBe("\"C:\\Users\\Walter Meier\\AppData\\Local\\cursor-agent\\cursor-agent.cmd\"");
  });

  test("win32: does not double-quote an already quoted command", () => {
    const command = formatShellCommandForPlatform(
      "\"C:\\Users\\Walter Meier\\AppData\\Local\\cursor-agent\\cursor-agent.cmd\"",
      "win32",
    );

    expect(command).toBe("\"C:\\Users\\Walter Meier\\AppData\\Local\\cursor-agent\\cursor-agent.cmd\"");
  });

  test("non-win32: leaves command paths unchanged", () => {
    const command = formatShellCommandForPlatform(
      "/Users/Walter Meier/.cursor-agent/cursor-agent",
      "darwin",
    );

    expect(command).toBe("/Users/Walter Meier/.cursor-agent/cursor-agent");
  });
});
