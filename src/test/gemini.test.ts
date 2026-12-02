import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askGemini, GEMINI_KEY_STORE } from "@/lib/gemini";

describe("Gemini requests", () => {
  const fetchMock = vi.fn();
  const messages = [{ role: "user" as const, text: "Salom" }];

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Salom!" }] } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("does not make a request without a saved key", async () => {
    await expect(askGemini("chat", messages)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not make a request for a whitespace-only key", async () => {
    localStorage.setItem(GEMINI_KEY_STORE, " \n\t ");
    await expect(askGemini("code", messages)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reads the trimmed current key on every request and encodes it", async () => {
    localStorage.setItem(GEMINI_KEY_STORE, "  test credential & one \n");
    await expect(askGemini("chat", messages)).resolves.toBe("Salom!");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=test%20credential%20%26%20one");
    localStorage.setItem(GEMINI_KEY_STORE, "  test credential two  ");
    await askGemini("code", messages);
    expect(fetchMock.mock.calls[1]?.[0]).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=test%20credential%20two");
  });

  it("does not fall back to a previously used key after removal", async () => {
    localStorage.setItem(GEMINI_KEY_STORE, "test credential");
    await askGemini("chat", messages);
    localStorage.removeItem(GEMINI_KEY_STORE);
    await expect(askGemini("chat", messages)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("makes only one request on a quota error", async () => {
    localStorage.setItem(GEMINI_KEY_STORE, "test credential");
    fetchMock.mockResolvedValue(new Response("{}", { status: 429 }));
    await expect(askGemini("chat", messages)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});