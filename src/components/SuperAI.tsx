import { useEffect, useRef, useState } from "react";

type Mode = "chat" | "code" | "image" | "video";
type Msg = { role: "user" | "model"; text: string };
type Thread = { id: string; title: string; mode: Mode; messages: Msg[]; updatedAt: number };

const MODES: { id: Mode; label: string; icon: string }[] = [
  { id: "chat", label: "AI Chat & Web qidiruv", icon: "💬" },
  { id: "code", label: "Kod, Sayt & Bot generator", icon: "⌨️" },
  { id: "image", label: "Rasm studiyasi", icon: "🎨" },
  { id: "video", label: "Video studiyasi", icon: "🎬" },
];

const SYSTEM: Record<"chat" | "code", string> = {
  chat: "Sen Super AI — foydali yordamchisan. Doim o'zbek tilida, aniq va tushunarli javob ber. Kerak bo'lsa, eng so'nggi ma'lumotlar uchun Google qidiruvidan foydalan.",
  code: "Sen tajribali dasturchisan. O'zbek tilida tushuntir. Kodni har doim ```til bloklarida ber. Sayt so'ralsa, bitta to'liq ```html faylida (CSS va JS ichida) ber. Telegram bot so'ralsa, python-telegram-bot yoki aiogram bilan to'liq ishlaydigan kod va ishga tushirish yo'riqnomasini ber.",
};

const KEY_STORE = "superai.apiKey";
const THREADS_STORE = "superai.threads";
const uid = () => Math.random().toString(36).slice(2, 10);

async function askGemini(apiKey: string, mode: "chat" | "code", messages: Msg[]) {
  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: SYSTEM[mode] }] },
    contents: messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
  };
  if (mode === "chat") body["tools"] = [{ google_search: {} }];
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
  );
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message ?? `Xatolik ${res.status}`);
  const parts: { text?: string }[] = json?.candidates?.[0]?.content?.parts ?? [];
  return parts.map((p) => p.text ?? "").join("") || "Javob bo'sh qaytdi.";
}

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      onClick={() => { void navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}
      className="rounded-md bg-secondary px-2 py-1 text-xs hover:bg-accent"
    >
      {ok ? "Nusxalandi ✓" : "Nusxalash"}
    </button>
  );
}

function RichText({ text }: { text: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  const chunks = text.split(/```(\w*)\n?([\s\S]*?)```/g);
  const out: React.ReactNode[] = [];
  for (let i = 0; i < chunks.length; i += 3) {
    const plain = chunks[i] ?? "";
    if (plain.trim()) out.push(<p key={`t${i}`} className="whitespace-pre-wrap leading-relaxed">{plain.trim()}</p>);
    const lang = chunks[i + 1];
    const code = chunks[i + 2];
    if (code !== undefined) {
      const isHtml = /html/i.test(lang ?? "") || /^\s*<!doctype html/i.test(code);
      out.push(
        <div key={`c${i}`} className="my-3 overflow-hidden rounded-xl border bg-background">
          <div className="flex items-center justify-between gap-2 border-b px-3 py-1.5 text-xs text-muted-foreground">
            <span>{lang || "kod"}</span>
            <div className="flex gap-2">
              {isHtml && (
                <button onClick={() => setPreview(code)} className="rounded-md bg-grad px-2 py-1 text-xs font-medium text-primary-foreground">
                  Jonli ko'rish
                </button>
              )}
              <CopyBtn text={code} />
            </div>
          </div>
          <pre className="max-h-96 overflow-auto p-3 text-xs"><code>{code}</code></pre>
        </div>,
      );
    }
  }
  return (
    <div className="space-y-2 text-sm">
      {out}
      {preview !== null && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background/90 p-3 backdrop-blur-sm">
          <div className="mb-2 flex justify-between">
            <span className="font-semibold">Jonli ko'rinish</span>
            <button onClick={() => setPreview(null)} className="rounded-md bg-secondary px-3 py-1 text-sm">Yopish ✕</button>
          </div>
          <iframe title="preview" srcDoc={preview} sandbox="allow-scripts allow-forms allow-modals" className="w-full grow rounded-xl border bg-card" />
        </div>
      )}
    </div>
  );
}

function ChatView({ thread, apiKey, onUpdate, needKey }: { thread: Thread; apiKey: string; onUpdate: (t: Thread) => void; needKey: () => void }) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const mode = thread.mode === "code" ? "code" : "chat";

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [thread.messages.length, busy]);

  const send = async () => {
    const q = input.trim();
    if (!q || busy) return;
    if (!apiKey) { needKey(); return; }
    const messages: Msg[] = [...thread.messages, { role: "user", text: q }];
    const title = thread.messages.length ? thread.title : q.slice(0, 40);
    onUpdate({ ...thread, title, messages, updatedAt: Date.now() });
    setInput(""); setBusy(true); setErr("");
    try {
      const reply = await askGemini(apiKey, mode, messages);
      onUpdate({ ...thread, title, messages: [...messages, { role: "model", text: reply }], updatedAt: Date.now() });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Noma'lum xatolik");
    } finally { setBusy(false); }
  };

  const hints = mode === "code"
    ? ["Portfolio uchun zamonaviy landing sahifa yarat", "Ob-havo haqida javob beruvchi Telegram bot yoz", "Python'da fayllarni saralovchi skript"]
    : ["Bugun dunyoda qanday yangiliklar bor?", "Sun'iy intellekt qanday ishlaydi?", "Toshkentda dam olish uchun 5 ta joy"];

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {thread.messages.length === 0 && (
          <div className="rise mx-auto mt-10 max-w-lg text-center">
            <h2 className="text-3xl font-bold text-grad">{mode === "code" ? "Nima quramiz?" : "Salom! Qanday yordam beray?"}</h2>
            <div className="mt-6 grid gap-2">
              {hints.map((h, i) => (
                <button key={h} onClick={() => setInput(h)} style={{ animationDelay: `${i * 80}ms` }} className="rise rounded-xl border bg-card px-4 py-3 text-left text-sm hover:border-primary">{h}</button>
              ))}
            </div>
          </div>
        )}
        {thread.messages.map((m, i) => (
          <div key={i} className={`rise flex ${m.role === "user" ? "justify-end" : ""}`}>
            {m.role === "user"
              ? <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-grad px-4 py-2 text-sm text-primary-foreground">{m.text}</div>
              : <div className="w-full max-w-3xl"><RichText text={m.text} /><div className="mt-1"><CopyBtn text={m.text} /></div></div>}
          </div>
        ))}
        {busy && <div className="animate-pulse text-sm text-muted-foreground">Super AI o'ylayapti…</div>}
        {err && <div className="rounded-xl border border-destructive p-3 text-sm text-destructive">{err}</div>}
        <div ref={endRef} />
      </div>
      <div className="border-t p-3">
        <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border bg-card p-2">
          <textarea
            autoFocus value={input} onChange={(e) => setInput(e.target.value)} rows={1}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
            placeholder="Xabar yozing…" className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-hidden"
          />
          <button onClick={() => void send()} disabled={busy} className="h-10 shrink-0 rounded-xl bg-grad px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">Yuborish</button>
        </div>
      </div>
    </div>
  );
}

const IMG_STYLES = ["Realistik", "Anime", "3D render", "Kiberpank", "Akvarel", "Kinematik", "Minimalizm"];
const STYLE_EN: Record<string, string> = { Realistik: "photorealistic, highly detailed", Anime: "anime style", "3D render": "3d render, octane", Kiberpank: "cyberpunk, neon", Akvarel: "watercolor painting", Kinematik: "cinematic lighting, film still", Minimalizm: "minimalist, clean" };

function ImageStudio() {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("Realistik");
  const [size, setSize] = useState("1024x1024");
  const [images, setImages] = useState<{ url: string; prompt: string }[]>([]);
  const gen = () => {
    if (!prompt.trim()) return;
    const [w, h] = size.split("x");
    const full = `${prompt}, ${STYLE_EN[style] ?? ""}`;
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(full)}?width=${w}&height=${h}&nologo=true&seed=${Math.floor(Math.random() * 1e6)}`;
    setImages((p) => [{ url, prompt }, ...p]);
  };
  const download = async (url: string) => {
    const blob = await (await fetch(url)).blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `superai-${Date.now()}.jpg`; a.click();
  };
  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="rise mx-auto max-w-4xl space-y-4">
        <h2 className="text-2xl font-bold text-grad">Cheksiz rasm studiyasi</h2>
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} placeholder="Rasmni tasvirlang… (inglizcha yozsangiz natija aniqroq)" className="w-full rounded-xl border bg-card p-3 text-sm outline-hidden focus:border-primary" />
        <div className="flex flex-wrap gap-2">
          {IMG_STYLES.map((s) => (
            <button key={s} onClick={() => setStyle(s)} className={`rounded-full border px-3 py-1 text-xs ${style === s ? "bg-grad text-primary-foreground" : "bg-card"}`}>{s}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={size} onChange={(e) => setSize(e.target.value)} className="rounded-xl border bg-card px-3 text-sm">
            <option value="1024x1024">Kvadrat 1:1</option><option value="1280x720">Keng 16:9</option><option value="720x1280">Vertikal 9:16</option>
          </select>
          <button onClick={gen} className="flex-1 rounded-xl bg-grad px-4 py-2.5 text-sm font-semibold text-primary-foreground">Yaratish ✨</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {images.map((im) => (
            <div key={im.url} className="rise overflow-hidden rounded-xl border bg-card">
              <img src={im.url} alt={im.prompt} className="aspect-square w-full bg-muted object-cover" />
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-2">
                <span className="truncate text-xs text-muted-foreground">{im.prompt}</span>
                <button onClick={() => void download(im.url)} className="shrink-0 rounded-md bg-secondary px-2 py-1 text-xs">Yuklab olish ⬇</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const TOOLS = [
  { name: "Google Veo (Flow)", url: "https://labs.google/fx/tools/flow" },
  { name: "Runway", url: "https://runwayml.com" },
  { name: "Pika", url: "https://pika.art" },
  { name: "Luma Dream Machine", url: "https://lumalabs.ai/dream-machine" },
  { name: "Kling AI", url: "https://klingai.com" },
  { name: "Hailuo AI", url: "https://hailuoai.video" },
];

function VideoStudio() {
  const [f, setF] = useState({ subject: "", action: "", place: "", camera: "Sekin yaqinlashish", mood: "Kinematik", duration: "8" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const prompt = `${f.subject || "[asosiy obyekt]"} ${f.action || "[harakat]"}, ${f.place || "[joy]"}. Kamera: ${f.camera}. Uslub: ${f.mood}, yuqori sifat, 4K. Davomiyligi: ${f.duration} soniya.`;
  const input = "w-full rounded-xl border bg-card p-2.5 text-sm outline-hidden focus:border-primary";
  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="rise mx-auto max-w-3xl space-y-4">
        <h2 className="text-2xl font-bold text-grad">Video studiyasi</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input className={input} placeholder="Asosiy obyekt (masalan: oq ot)" value={f.subject} onChange={set("subject")} />
          <input className={input} placeholder="Harakat (masalan: qirda chopmoqda)" value={f.action} onChange={set("action")} />
          <input className={input} placeholder="Joy (masalan: tog'lar, quyosh botishi)" value={f.place} onChange={set("place")} />
          <select className={input} value={f.camera} onChange={set("camera")}>{["Sekin yaqinlashish", "Dron ko'rinishi", "Aylanma kamera", "Qo'lda suratga olish", "Statik kadr"].map((x) => <option key={x}>{x}</option>)}</select>
          <select className={input} value={f.mood} onChange={set("mood")}>{["Kinematik", "Anime", "Realistik", "Fantastik", "Retro"].map((x) => <option key={x}>{x}</option>)}</select>
          <select className={input} value={f.duration} onChange={set("duration")}>{["5", "8", "10", "15"].map((x) => <option key={x} value={x}>{x} soniya</option>)}</select>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold">Tayyor prompt</span><CopyBtn text={prompt} /></div>
          <p className="text-sm text-muted-foreground">{prompt}</p>
        </div>
        <h3 className="font-semibold">Video yaratish vositalari</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {TOOLS.map((t) => <a key={t.url} href={t.url} target="_blank" rel="noreferrer" className="rounded-xl border bg-card p-3 text-sm hover:border-primary">{t.name} ↗</a>)}
        </div>
      </div>
    </div>
  );
}

export function SuperAI() {
  const [mode, setMode] = useState<Mode>("chat");
  const [apiKey, setApiKey] = useState("");
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [sidebar, setSidebar] = useState(false);
  const [settings, setSettings] = useState(false);
  const [draftKey, setDraftKey] = useState("");
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    setApiKey(localStorage.getItem(KEY_STORE) ?? "");
    try { setThreads(JSON.parse(localStorage.getItem(THREADS_STORE) ?? "[]") as Thread[]); } catch { /* ignore */ }
  }, []);

  const save = (list: Thread[]) => { setThreads(list); localStorage.setItem(THREADS_STORE, JSON.stringify(list)); };
  const upsert = (t: Thread) => setThreads((prev) => {
    const list = [t, ...prev.filter((x) => x.id !== t.id)];
    localStorage.setItem(THREADS_STORE, JSON.stringify(list));
    return list;
  });

  const isChat = mode === "chat" || mode === "code";
  const active = threads.find((t) => t.id === activeId && t.mode === mode);
  const current: Thread = active ?? { id: activeId && !threads.some((t) => t.id === activeId) ? activeId : uid(), title: "Yangi suhbat", mode, messages: [], updatedAt: Date.now() };
  if (isChat && current.id !== activeId) queueMicrotask(() => setActiveId(current.id));

  const openSettings = () => { setDraftKey(apiKey); setSettings(true); };

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r bg-card transition-transform md:static md:translate-x-0 ${sidebar ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="p-4 text-xl font-bold"><span className="text-grad">Super AI</span></div>
        <nav className="space-y-1 px-3">
          {MODES.map((m) => (
            <button key={m.id} onClick={() => { setMode(m.id); setActiveId(""); setSidebar(false); }} className={`w-full rounded-xl px-3 py-2.5 text-left text-sm ${mode === m.id ? "bg-grad font-semibold text-primary-foreground" : "hover:bg-secondary"}`}>
              {m.icon} {m.label}
            </button>
          ))}
        </nav>
        <div className="mt-4 flex items-center justify-between px-4 text-xs uppercase tracking-wider text-muted-foreground">
          <span>Suhbatlar tarixi</span>
          <button onClick={() => { setActiveId(uid()); if (!isChat) setMode("chat"); setSidebar(false); }} className="rounded-md bg-secondary px-2 py-1 normal-case">+ Yangi</button>
        </div>
        <div className="mt-2 flex-1 space-y-1 overflow-y-auto px-3">
          {threads.length === 0 && <p className="px-2 text-xs text-muted-foreground">Hozircha suhbat yo'q</p>}
          {threads.map((t) => (
            <div key={t.id} className={`group grid grid-cols-[minmax(0,1fr)_auto] items-center rounded-lg ${t.id === activeId ? "bg-secondary" : "hover:bg-secondary/60"}`}>
              <button onClick={() => { setMode(t.mode); setActiveId(t.id); setSidebar(false); }} className="min-w-0 truncate px-2 py-2 text-left text-sm">
                {t.mode === "code" ? "⌨️" : "💬"} {t.title}
              </button>
              <button aria-label="O'chirish" onClick={() => save(threads.filter((x) => x.id !== t.id))} className="px-2 text-xs text-muted-foreground hover:text-destructive">✕</button>
            </div>
          ))}
        </div>
        <button onClick={openSettings} className="m-3 rounded-xl border px-3 py-2.5 text-left text-sm hover:bg-secondary">⚙️ Sozlamalar</button>
      </aside>
      {sidebar && <div className="fixed inset-0 z-30 bg-background/70 md:hidden" onClick={() => setSidebar(false)} />}

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b px-3 py-2">
          <button aria-label="Menyu" onClick={() => setSidebar(true)} className="rounded-lg px-2 py-1 text-xl md:invisible">☰</button>
          <h1 className="truncate text-sm font-semibold">{MODES.find((m) => m.id === mode)?.label}</h1>
          <span className={`rounded-full px-2 py-0.5 text-xs ${apiKey ? "bg-secondary text-primary" : "bg-destructive/20 text-destructive"}`}>{apiKey ? "Kalit ulangan" : "Kalit yo'q"}</span>
        </header>
        <div className="min-h-0 flex-1">
          {isChat && <ChatView key={current.id + mode} thread={current} apiKey={apiKey} onUpdate={upsert} needKey={openSettings} />}
          {mode === "image" && <ImageStudio />}
          {mode === "video" && <VideoStudio />}
        </div>
      </main>

      {settings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
          <div className="rise w-full max-w-md space-y-4 rounded-2xl border bg-card p-5">
            <h2 className="text-lg font-bold">Sozlamalar</h2>
            <label className="block text-sm">
              Gemini API kaliti
              <div className="mt-1 flex gap-2">
                <input type={showKey ? "text" : "password"} value={draftKey} onChange={(e) => setDraftKey(e.target.value)} placeholder="Kalitni kiriting" className="min-w-0 flex-1 rounded-xl border bg-background p-2.5 text-sm outline-hidden focus:border-primary" />
                <button onClick={() => setShowKey(!showKey)} className="shrink-0 rounded-xl bg-secondary px-3 text-xs">{showKey ? "Yashirish" : "Ko'rish"}</button>
              </div>
            </label>
            <p className="text-xs text-muted-foreground">Kalit faqat shu brauzerda saqlanadi. Kalitni aistudio.google.com saytidan olishingiz mumkin.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setSettings(false)} className="rounded-xl bg-secondary px-4 py-2 text-sm">Bekor qilish</button>
              <button onClick={() => { const k = draftKey.trim(); setApiKey(k); localStorage.setItem(KEY_STORE, k); setSettings(false); }} className="rounded-xl bg-grad px-4 py-2 text-sm font-semibold text-primary-foreground">Saqlash</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
