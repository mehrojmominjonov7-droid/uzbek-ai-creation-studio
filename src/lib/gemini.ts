export const GEMINI_KEY_STORE = "superai.apiKey";
export const MISSING_GEMINI_KEY_MESSAGE = "Gemini API kaliti saqlanmagan. Sozlamalarda kalitni kiriting va Saqlash tugmasini bosing.";

type Message = { role: "user" | "model"; text: string };

const SYSTEM = {
  chat: "Sen Super AI — foydali yordamchisan. Doim o'zbek tilida, aniq va tushunarli javob ber. Kerak bo'lsa, eng so'nggi ma'lumotlar uchun Google qidiruvidan foydalan.",
  code: "Sen tajribali dasturchisan. O'zbek tilida tushuntir. Kodni har doim ```til bloklarida ber. Sayt so'ralsa, bitta to'liq ```html faylida (CSS va JS ichida) ber. Telegram bot so'ralsa, python-telegram-bot yoki aiogram bilan to'liq ishlaydigan kod va ishga tushirish yo'riqnomasini ber.",
};

export function readGeminiKey() {
  try {
    return localStorage.getItem(GEMINI_KEY_STORE)?.trim() ?? "";
  } catch {
    return "";
  }
}

export async function askGemini(mode: "chat" | "code", messages: Message[]) {
  const apiKey = readGeminiKey();
  if (!apiKey) throw new Error(MISSING_GEMINI_KEY_MESSAGE);

  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: SYSTEM[mode] }] },
    contents: messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
  };
  if (mode === "chat") body["tools"] = [{ google_search: {} }];
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
  );
  if (res.status === 429) {
    throw new Error("Gemini so'rov limiti tugadi. Biroz kutib, keyin qayta urinib ko'ring yoki kalitingiz kvotasini tekshiring.");
  }
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message ?? `Xatolik ${res.status}`);
  const parts: { text?: string }[] = json?.candidates?.[0]?.content?.parts ?? [];
  return parts.map((p) => p.text ?? "").join("") || "Javob bo'sh qaytdi.";
}