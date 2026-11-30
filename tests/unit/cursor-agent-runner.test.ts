import { describe, expect, it } from "bun:test";
import {
  RESUME_CHAT_ID_SAFE_RE,
  emitDone,
  emitEvent,
  resolveDefaultAgentBinary,
} from "../../scripts/cursor-agent-runner.mjs";

describe("cursor-agent-runner protocol helpers", () => {
  it("RESUME_CHAT_ID_SAFE_RE accepts safe ids", () => {
    expect(RESUME_CHAT_ID_SAFE_RE.test("chat-123")).toBe(true);
    expect(RESUME_CHAT_ID_SAFE_RE.test("A1_b2-c3")).toBe(true);
  });

  it("RESUME_CHAT_ID_SAFE_RE rejects unsafe ids", () => {
    expect(RESUME_CHAT_ID_SAFE_RE.test("chat;bad")).toBe(false);
    expect(RESUME_CHAT_ID_SAFE_RE.test("-chat")).toBe(false);
    expect(RESUME_CHAT_ID_SAFE_RE.test("")).toBe(false);
  });

  it("exports emit helpers", () => {
    expect(typeof emitEvent).toBe("function");
    expect(typeof emitDone).toBe("function");
  });
});

describe("resolveDefaultAgentBinary", () => {
  it("prefers agent on PATH over cursor-agent", () => {
    const result = resolveDefaultAgentBinary({
      pathEnv: "/opt/bin:/usr/bin",
      existsSync: (p) => p === "/opt/bin/agent" || p === "/usr/bin/cursor-agent",
    });
    expect(result).toBe("/opt/bin/agent");
  });

  it("falls back to cursor-agent on PATH when agent is absent", () => {
    const result = resolveDefaultAgentBinary({
      pathEnv: "/usr/bin",
      existsSync: (p) => p === "/usr/bin/cursor-agent",
    });
    expect(result).toBe("/usr/bin/cursor-agent");
  });

  it("returns bare agent when PATH has neither", () => {
    const result = resolveDefaultAgentBinary({
      pathEnv: "",
      existsSync: () => false,
    });
    expect(result).toBe("agent");
  });
});

