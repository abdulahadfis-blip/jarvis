"use client";

import { useState, useRef, useEffect } from "react";

type Action = { type: string; label: string; args: string[] };
type Msg = { id: number; role: "user" | "assistant"; text: string; actions?: Action[] };
type Reminder = { id: string; text: string; at: number };
type Note = {
  id: string;
  title: string;
  body: string;
  color: string;
  createdAt: number;
  updatedAt: number;
};

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: {
    length: number;
    item(index: number): { isFinal: boolean; 0: { transcript: string } };
    [index: number]: { isFinal: boolean; 0: { transcript: string } };
  };
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

type Lang = "en" | "uz" | "ru";

const LANGS: Record<Lang, { code: string; name: string }> = {
  en: { code: "en-US", name: "English" },
  uz: { code: "uz-UZ", name: "O'zbekcha" },
  ru: { code: "ru-RU", name: "Русский" },
};

type Strings = {
  subtitle: string;
  talk: string;
  notes: string;
  apps: string;
  placeholder: string;
  listening: string;
  thinking: string;
  retry: string;
  giveUp: string;
  noMic: string;
  noNet: string;
  noContacts: string;
  reminders: string;
  ok: string;
  due: string;
  noteSaved: string;
  newNote: string;
  noteTitle: string;
  noteText: string;
  save: string;
  noNotes: string;
  madeBy: string;
  offline: string;
  welcome: string;
  appsHint: string;
  settingsNote: string;
  tiles: Record<string, string>;
  tilePrompts: Record<string, string>;
};

const T: Record<Lang, Strings> = {
  en: {
    subtitle: "Your helper for everyday things",
    talk: "Talk",
    notes: "Notes",
    apps: "Apps",
    placeholder: "What can I do for you?",
    listening: "Listening...",
    thinking: "Thinking...",
    retry: "Busy — trying again...",
    giveUp: "My brain is super busy right now. Please try again in a minute!",
    noMic: "Voice input isn't supported here. Try Chrome, or just type!",
    noNet: "No internet right now — notes and reminders still work. Chat needs internet.",
    noContacts: "Contacts work best in Chrome on Android",
    reminders: "Reminders",
    ok: "OK",
    due: "Reminder",
    noteSaved: "Note saved!",
    newNote: "New note",
    noteTitle: "Title",
    noteText: "Write here...",
    save: "Save",
    noNotes: "No notes yet",
    madeBy: "Made with love by Ahad for Mom",
    offline: "You are offline — notes and reminders still work, talking needs internet",
    welcome:
      "Hi! I am Jarvis. Tap the microphone and tell me what you need — I can call someone, send a message, find a place, remind you, translate, or save a note. Then tap one big button and it's done!",
    appsHint:
      "Tap an app and it opens right away. If nothing happens, the app is probably not installed on this phone.",
    settingsNote:
      "Settings & accounts: your phone locks these for safety, so a web app like Jarvis can't open them. Open Settings from your home screen.",
    tiles: {
      call: "Call",
      message: "Message",
      find: "Find place",
      reminder: "Remind me",
      translate: "Translate",
      note: "Note",
      contacts: "Contacts",
      app: "Open app",
    },
    tilePrompts: {
      call: "Call ",
      message: "Send a WhatsApp message to ",
      find: "Find ",
      reminder: "Remind me in 10 minutes to ",
      translate: "Translate to English: ",
      note: "Save a note: ",
      contacts: "",
      app: "Open ",
    },
  },
  uz: {
    subtitle: "Kundalik ishlar uchun yordamchingiz",
    talk: "Gapirish",
    notes: "Yozuvlar",
    apps: "Ilovalar",
    placeholder: "Sizga nima qilish kerak?",
    listening: "Tinglayapman...",
    thinking: "O'ylayapman...",
    retry: "Band — yana urinaman...",
    giveUp: "Miyam juda band. Iltimos, bir daqiqadan keyin yana so'rang!",
    noMic: "Ovoz bu yerda ishlamaydi. Chrome-dan foydalaning yoki yozib yuboring!",
    noNet: "Internet yo'q — yozuvlar va eslatmalar ishlaydi. Gapirish uchun internet kerak.",
    noContacts: "Kontaktlar Chrome (Android)da yaxshi ishlaydi",
    reminders: "Eslatmalar",
    ok: "OK",
    due: "Eslatma",
    noteSaved: "Yozuv saqlandi!",
    newNote: "Yangi yozuv",
    noteTitle: "Sarlavha",
    noteText: "Bu yerga yozing...",
    save: "Saqlash",
    noNotes: "Hozircha yozuv yo'q",
    madeBy: "Ahad tomonidan onam uchun, sevgi bilan",
    offline: "Internet yo'q — yozuvlar va eslatmalar ishlaydi, gapirish uchun internet kerak",
    welcome:
      "Salom! Men Jarvis. Mikrofonni bosing va nima kerakligini ayting — qo'ng'iroq qilaman, xabar yuboraman, joyni topaman, eslatma qo'yaman, tarjima qilaman yoki yozib qo'yaman. Bitta katta tugmani bosing — va bajariladi!",
    appsHint:
      "Ilovani ochish uchun bosing — darhol ochiladi. Ochilmasa, u telefonga o'rnatilmagan bo'lishi mumkin.",
    settingsNote:
      "Sozlamalar va hisoblar: telefon ularni xavfsizlik uchun qulflagan, shuning uchun Jarvis kabi sayt ularni ocholmaydi. Bosh ekrandan Sozlamalarni oching.",
    tiles: {
      call: "Qo'ng'iroq",
      message: "Xabar",
      find: "Joy topish",
      reminder: "Eslatma",
      translate: "Tarjima",
      note: "Yozuv",
      contacts: "Kontaktlar",
      app: "Ochish",
    },
    tilePrompts: {
      call: "Qo'ng'iroq qil: ",
      message: "WhatsApp xabar yubor: ",
      find: "Top: ",
      reminder: "10 daqiqadan keyin eslat: ",
      translate: "Inglizchaga tarjima qil: ",
      note: "Yozib qo'y: ",
      contacts: "",
      app: "Ochish: ",
    },
  },
  ru: {
    subtitle: "Помощник в повседневных делах",
    talk: "Разговор",
    notes: "Заметки",
    apps: "Приложения",
    placeholder: "Чем помочь?",
    listening: "Слушаю...",
    thinking: "Думаю...",
    retry: "Занято — пробую снова...",
    giveUp: "Мой мозг очень занят. Попробуйте снова через минуту!",
    noMic: "Голос здесь не работает. Попробуйте Chrome или напишите!",
    noNet: "Нет интернета — заметки и напоминания работают. Для разговора нужен интернет.",
    noContacts: "Контакты лучше работают в Chrome на Android",
    reminders: "Напоминания",
    ok: "OK",
    due: "Напоминание",
    noteSaved: "Заметка сохранена!",
    newNote: "Новая заметка",
    noteTitle: "Заголовок",
    noteText: "Напишите здесь...",
    save: "Сохранить",
    noNotes: "Заметок пока нет",
    madeBy: "Сделано Ахадом для мамы, с любовью",
    offline: "Нет интернета — заметки и напоминания работают, для разговора нужен интернет",
    welcome:
      "Привет! Я Джарвис. Нажмите микрофон и скажите, что нужно — я позвоню, отправлю сообщение, найду место, напомню, переведу или запишу. Одно большое нажатие — и готово!",
    appsHint:
      "Нажмите на приложение — оно откроется сразу. Если не открылось, возможно оно не установлено.",
    settingsNote:
      "Настройки и аккаунты: телефон защищает их для безопасности — сайт вроде Jarvis не может их открыть. Откройте Настройки с домашнего экрана.",
    tiles: {
      call: "Позвонить",
      message: "Сообщение",
      find: "Найти место",
      reminder: "Напомнить",
      translate: "Перевести",
      note: "Заметка",
      contacts: "Контакты",
      app: "Открыть",
    },
    tilePrompts: {
      call: "Позвонить: ",
      message: "Отправить сообщение в WhatsApp: ",
      find: "Найти: ",
      reminder: "Напомни через 10 минут: ",
      translate: "Переведи на английский: ",
      note: "Запиши: ",
      contacts: "",
      app: "Открыть: ",
    },
  },
};

const TILE_KEYS = ["call", "message", "find", "reminder", "translate", "note", "contacts", "app"] as const;
const TILE_EMOJI: Record<string, string> = {
  call: "📞",
  message: "💬",
  find: "🗺️",
  reminder: "⏰",
  translate: "🌐",
  note: "📝",
  contacts: "📇",
  app: "📱",
};
const ACTION_ICON: Record<string, string> = {
  call: "📞",
  sms: "💬",
  whatsapp: "💬",
  telegram: "✈️",
  map: "🗺️",
  search: "🔍",
  email: "✉️",
  calendar: "📅",
  translate: "🌐",
  note: "📝",
  reminder: "⏰",
  app: "📱",
  open: "🔗",
};
const NOTE_COLORS = ["#fef3c7", "#dbeafe", "#dcfce7", "#fce7f3", "#ede9fe", "#fef9c3"];

const APP_LIST = [
  { name: "WhatsApp", emoji: "💬", scheme: "whatsapp://send", web: "https://wa.me" },
  { name: "Telegram", emoji: "✈️", scheme: "tg://", web: "https://t.me/" },
  { name: "Chrome", emoji: "🌐", scheme: "googlechrome://", web: "https://www.google.com" },
  { name: "YouTube", emoji: "▶️", scheme: "vnd.youtube://", web: "https://www.youtube.com" },
  { name: "Instagram", emoji: "📸", scheme: "instagram://app", web: "https://www.instagram.com" },
  { name: "Facebook", emoji: "📘", scheme: "fb://", web: "https://www.facebook.com" },
  { name: "Gmail", emoji: "✉️", scheme: "googlegmail://", web: "https://mail.google.com" },
  { name: "Maps", emoji: "🗺️", scheme: "geo:0,0", web: "https://maps.google.com" },
  { name: "Play Store", emoji: "🛍️", scheme: "market://", web: "https://play.google.com/store" },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function actionHref(a: Action): string | null {
  const first = a.args[0] || "";
  const second = a.args[1] || "";
  const third = a.args[2] || "";
  const digits = (s: string) => s.replace(/[^\d+]/g, "");
  switch (a.type) {
    case "call":
      return `tel:${digits(first)}`;
    case "sms":
      return `sms:${digits(first)}?body=${encodeURIComponent(second)}`;
    case "whatsapp":
      return `https://wa.me/${digits(first).replace(/^\+/, "")}?text=${encodeURIComponent(second)}`;
    case "telegram": {
      const t0 = (first || "").trim();
      if (t0.startsWith("@")) {
        return `tg://resolve?domain=${t0.slice(1).replace(/[^a-zA-Z0-9_]/g, "")}`;
      }
      return `https://t.me/share/url?url=${encodeURIComponent("")}&text=${encodeURIComponent(t0)}`;
    }
    case "app": {
      const key = (first || "").toLowerCase().trim();
      const links: Record<string, string> = {
        youtube: "https://www.youtube.com",
        whatsapp: "whatsapp://send",
        telegram: "https://t.me/",
        instagram: "https://www.instagram.com",
        facebook: "https://www.facebook.com",
        maps: "https://maps.google.com",
        gmail: "https://mail.google.com",
        chrome: "https://www.google.com",
        google: "https://www.google.com",
        playstore: "https://play.google.com/store",
        play: "https://play.google.com/store",
      };
      return links[key] || null;
    }
    case "map":
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(first)}`;
    case "search":
      return `https://www.google.com/search?q=${encodeURIComponent(first)}`;
    case "email":
      return `mailto:${first.trim()}?subject=${encodeURIComponent(second)}&body=${encodeURIComponent(third)}`;
    case "calendar": {
      const m = second.match(/(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})/);
      if (!m) return null;
      const start = new Date(`${m[1]}T${m[2].padStart(2, "0")}:${m[3]}:00+05:00`);
      if (isNaN(start.getTime())) return null;
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
      return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(first)}&dates=${fmt(start)}/${fmt(end)}`;
    }
    case "translate": {
      const tl = (second || "en").toLowerCase().replace(/[^a-z-]/g, "").slice(0, 7) || "en";
      return `https://translate.google.com/?sl=auto&tl=${tl}&text=${encodeURIComponent(first)}&op=translate`;
    }
    case "open":
      return first.startsWith("http") ? first : null;
    default:
      return null;
  }
}

function parseAI(raw: string): { reply: string; actions: Action[] } {
  let say = raw.trim();
  const sayMatch = raw.match(/SAY:\s*([\s\S]*?)(?=\n\s*ACTION:|$)/i);
  if (sayMatch && sayMatch[1].trim()) say = sayMatch[1].trim();
  if (!say) say = "Done!";
  const actions: Action[] = [];
  for (const m of raw.matchAll(/ACTION:\s*(.+)/gi)) {
    const line = m[1].trim();
    const tm = line.match(/^([a-zA-Z]+)/);
    if (!tm) continue;
    const type = tm[1].toLowerCase();
    const rest = line.slice(tm[1].length).trim();
    const args = rest
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);
    if (args.length === 0) continue;
    actions.push({ type, label: args[0], args: args.slice(1) });
  }
  return { reply: say, actions };
}

export default function Home() {
  const [tab, setTab] = useState<"talk" | "notes" | "apps">("talk");
  const [lang, setLang] = useState<Lang>("en");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [online, setOnline] = useState(true);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [due, setDue] = useState<Reminder | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteColor, setNoteColor] = useState(NOTE_COLORS[0]);
  const [hint, setHint] = useState("");

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<Msg[]>([]);
  const remindersRef = useRef<Reminder[]>([]);
  const busyRef = useRef(false);
  const langRef = useRef<Lang>("en");

  const t = T[lang];

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("jarvis-lang") as Lang | null;
      if (savedLang === "en" || savedLang === "uz" || savedLang === "ru") {
        setLang(savedLang);
        langRef.current = savedLang;
      }
      const savedNotes = localStorage.getItem("ai-assistant-notes");
      if (savedNotes) setNotes(JSON.parse(savedNotes));
      const savedReminders = localStorage.getItem("jarvis-reminders");
      if (savedReminders) setReminders(JSON.parse(savedReminders));
    } catch {}
    setOnline(navigator.onLine);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useEffect(() => {
    remindersRef.current = reminders;
    try {
      localStorage.setItem("jarvis-reminders", JSON.stringify(reminders));
    } catch {}
  }, [reminders]);
  useEffect(() => {
    try {
      localStorage.setItem("ai-assistant-notes", JSON.stringify(notes));
    } catch {}
  }, [notes]);
  useEffect(() => {
    try {
      localStorage.setItem("jarvis-lang", lang);
    } catch {}
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  // Check reminders every 8 seconds
  useEffect(() => {
    const iv = setInterval(() => {
      const now = Date.now();
      const dueOne = remindersRef.current.find((r) => r.at <= now);
      if (dueOne) {
        setReminders((prev) => prev.filter((r) => r.id !== dueOne.id));
        setDue(dueOne);
        speak(dueOne.text);
      }
    }, 8000);
    return () => clearInterval(iv);
  }, []);

  function speak(text: string) {
    if (!voiceOn || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = LANGS[langRef.current].code;
      const voices = window.speechSynthesis.getVoices();
      const match = voices.find((v) => v.lang.toLowerCase().startsWith(langRef.current));
      if (match) u.voice = match;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  function showHint(msg: string) {
    setHint(msg);
    setTimeout(() => setHint(""), 3000);
  }

  async function attempt(history: Msg[], assistantId: number): Promise<{ busy: boolean; raw: string }> {
    let accumulated = "";
    let busySeen = false;
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: history.map((m) => ({ role: m.role, content: m.text })),
        lang: langRef.current,
      }),
    });
    if (!res.body) throw new Error("no body");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { done: rdone, value } = await reader.read();
      if (rdone) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() || "";
      for (const ev of events) {
        const line = ev.trim();
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const json = JSON.parse(payload);
          if (json.busy) busySeen = true;
          if (json.content) {
            accumulated += json.content;
            const hasSay = /SAY:/i.test(accumulated);
            const live = hasSay ? parseAI(accumulated).reply : "";
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, text: live } : m)));
          }
        } catch {}
      }
    }
    return { busy: busySeen, raw: accumulated };
  }

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || busyRef.current) return;
    const userMsg: Msg = { id: Date.now(), role: "user", text: clean };
    const history = [...messagesRef.current, userMsg];
    const assistantId = Date.now() + 1;
    setMessages([...history, { id: assistantId, role: "assistant", text: "", actions: [] }]);
    setInput("");
    setBusy(true);
    busyRef.current = true;
    if (!navigator.onLine) {
      setMessages([...history, { id: assistantId, role: "assistant", text: T[langRef.current].noNet, actions: [] }]);
      setBusy(false);
      busyRef.current = false;
      return;
    }
    const MAX_TRIES = 3;
    let lastRaw = "";
    try {
      for (let n = 1; n <= MAX_TRIES; n++) {
        let busySeen = false;
        let raw = "";
        try {
          const r = await attempt(history, assistantId);
          busySeen = r.busy;
          raw = r.raw;
        } catch {
          busySeen = true; // network error — treat like busy and retry
        }
        lastRaw = raw;
        if (!busySeen && raw.trim()) break;
        if (n < MAX_TRIES) {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, text: T[langRef.current].retry, actions: [] } : m))
          );
          await sleep(2500);
        }
      }
      if (lastRaw.trim()) {
        const { reply, actions } = parseAI(lastRaw);
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, text: reply, actions } : m))
        );
        speak(reply);
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, text: T[langRef.current].giveUp, actions: [] } : m))
        );
      }
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  }

  function openApp(scheme: string, web: string) {
    const timer = setTimeout(() => {
      if (document.visibilityState === "visible") window.open(web, "_blank");
    }, 1500);
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.visibilityState !== "visible") clearTimeout(timer);
      },
      { once: true }
    );
    window.location.href = scheme;
  }

  function listen() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      showHint(t.noMic);
      return;
    }
    const rec = new SR();
    rec.lang = LANGS[lang].code;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let finalTranscript = "";
    rec.onresult = (event: SpeechRecognitionEvent) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) finalTranscript += result[0].transcript;
        else interim += result[0].transcript;
      }
      setInput(finalTranscript + interim);
    };
    rec.onerror = () => {
      setListening(false);
      showHint(t.noMic);
    };
    rec.onend = () => {
      setListening(false);
      if (finalTranscript.trim()) send(finalTranscript);
      else setInput("");
    };
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  }

  async function pickContact() {
    const navAny = navigator as any;
    if (!navAny.contacts || typeof navAny.contacts.select !== "function") {
      showHint(t.noContacts);
      return;
    }
    try {
      const picked = await navAny.contacts.select(["name", "tel"], { multiple: false });
      if (!picked || picked.length === 0) return;
      const c = picked[0];
      const name: string = (c.name && c.name[0]) || "Contact";
      const tel: string = (c.tel && c.tel[0]) || "";
      if (!tel) {
        showHint(t.noContacts);
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          role: "assistant",
          text: `${name} — ${tel}`,
          actions: [
            { type: "call", label: `${name} · Call`, args: [tel] },
            { type: "whatsapp", label: `${name} · WhatsApp`, args: [tel, ""] },
            { type: "sms", label: `${name} · SMS`, args: [tel, ""] },
          ],
        },
      ]);
      speak(name);
    } catch {
      // user cancelled the picker
    }
  }

  function runAction(a: Action) {
    if (a.type === "note") {
      const text = a.args[0] || a.label || "";
      const now = Date.now();
      setNotes((prev) => [
        { id: `note-${now}`, title: text.slice(0, 30), body: text, color: NOTE_COLORS[prev.length % NOTE_COLORS.length], createdAt: now, updatedAt: now },
        ...prev,
      ]);
      showHint(t.noteSaved);
      speak(t.noteSaved);
      return;
    }
    if (a.type === "reminder") {
      const mins = Math.max(1, Math.round(parseFloat(a.args[1] || "") || 10));
      const text = a.args[0] || a.label || "";
      setReminders((prev) => [...prev, { id: String(Date.now()), text, at: Date.now() + mins * 60000 }]);
      showHint(`${t.reminders}: ${mins} min`);
      speak(`${t.reminders}: ${text}`);
      return;
    }
    const href = actionHref(a);
    if (!href) return;
    if (a.type === "app") {
      window.location.href = href;
      return;
    }
    if (href.startsWith("http")) window.open(href, "_blank");
    else window.location.href = href;
  }

  function saveNote() {
    if (!noteTitle.trim() && !noteBody.trim()) return;
    const now = Date.now();
    setNotes((prev) => [
      { id: `note-${now}`, title: noteTitle.trim(), body: noteBody.trim(), color: noteColor, createdAt: now, updatedAt: now },
      ...prev,
    ]);
    setNoteTitle("");
    setNoteBody("");
    showHint(t.noteSaved);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-white text-slate-800">
      <header className="rounded-b-3xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 px-4 pb-4 pt-5 text-white shadow-lg">
        <div className="mx-auto max-w-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-4xl">🤖</span>
              <div>
                <h1 className="text-2xl font-extrabold leading-tight">Jarvis</h1>
                <p className="text-sm leading-tight text-white/80">{t.subtitle}</p>
              </div>
            </div>
            <button
              onClick={() => {
                setVoiceOn((v) => !v);
                if (voiceOn) window.speechSynthesis?.cancel();
              }}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-2xl"
              title="Voice"
            >
              {voiceOn ? "🔊" : "🔇"}
            </button>
          </div>
          <div className="mt-3 flex gap-2">
            {(Object.keys(LANGS) as Lang[]).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition-all ${lang === l ? "bg-white text-indigo-700 shadow" : "bg-white/20 text-white"}`}
              >
                {LANGS[l].name}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              onClick={() => setTab("talk")}
              className={`rounded-2xl py-2.5 text-base font-bold ${tab === "talk" ? "bg-white text-indigo-700 shadow" : "bg-white/20"}`}
            >
              💬 {t.talk}
            </button>
            <button
              onClick={() => setTab("notes")}
              className={`rounded-2xl py-2.5 text-base font-bold ${tab === "notes" ? "bg-white text-indigo-700 shadow" : "bg-white/20"}`}
            >
              📝 {t.notes} {notes.length > 0 && `(${notes.length})`}
            </button>
            <button
              onClick={() => setTab("apps")}
              className={`rounded-2xl py-2.5 text-base font-bold ${tab === "apps" ? "bg-white text-indigo-700 shadow" : "bg-white/20"}`}
            >
              📱 {t.apps}
            </button>
          </div>
        </div>
      </header>

      {!online && <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">{t.offline}</div>}
      {hint && <div className="bg-emerald-100 px-4 py-2 text-center text-sm font-semibold text-emerald-800">{hint}</div>}

      {due && (
        <div className="fixed inset-x-0 top-0 z-50 bg-red-600 p-4 text-white shadow-xl">
          <p className="text-lg font-bold">⏰ {t.due}</p>
          <p className="mt-1 text-lg">{due.text}</p>
          <button onClick={() => setDue(null)} className="mt-3 w-full rounded-xl bg-white py-2.5 text-lg font-bold text-red-700">
            {t.ok}
          </button>
        </div>
      )}

      <main className="mx-auto max-w-xl px-4 pb-32 pt-4">
        {tab === "talk" ? (
          <>
            <div className="mb-4 grid grid-cols-3 gap-2">
              {TILE_KEYS.map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    if (k === "contacts") pickContact();
                    else if (k === "app") setTab("apps");
                    else setInput(T[lang].tilePrompts[k]);
                  }}
                  className="flex flex-col items-center gap-1 rounded-2xl border border-slate-100 bg-white px-2 py-3 shadow transition active:scale-95"
                >
                  <span className="text-3xl">{TILE_EMOJI[k]}</span>
                  <span className="text-xs font-semibold text-slate-600">{t.tiles[k]}</span>
                </button>
              ))}
            </div>

            {reminders.length > 0 && (
              <div className="mb-4 rounded-2xl border border-slate-100 bg-white p-3 shadow">
                <p className="mb-1 text-sm font-bold text-slate-500">⏰ {t.reminders}</p>
                {reminders.map((r) => (
                  <div key={r.id} className="flex items-center justify-between border-t border-slate-50 py-1.5 text-base first:border-0">
                    <span className="flex-1">{r.text}</span>
                    <span className="text-xs text-slate-400">
                      {new Date(r.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {messages.length === 0 && (
              <div className="rounded-3xl bg-indigo-50 p-4 text-lg leading-relaxed text-indigo-900">
                <p className="mb-1 text-3xl">👋</p>
                {t.welcome}
              </div>
            )}

            <div className="space-y-3">
              {messages.map((m) =>
                m.role === "user" ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-3xl rounded-br-md bg-indigo-600 px-4 py-3 text-lg text-white">{m.text}</div>
                  </div>
                ) : (
                  <div key={m.id} className="flex flex-col gap-2">
                    {m.text !== "" && (
                      <div className="max-w-[92%] rounded-3xl rounded-bl-md border border-slate-100 bg-white px-4 py-3 text-lg leading-relaxed shadow-sm">{m.text}</div>
                    )}
                    {m.actions && m.actions.length > 0 && (
                      <div className="flex flex-col gap-2">
                        {m.actions.map((a, j) => (
                          <button
                            key={j}
                            onClick={() => runAction(a)}
                            className="flex w-full items-center gap-3 rounded-2xl bg-emerald-500 px-4 py-3.5 text-lg font-bold text-white shadow transition active:scale-[0.98]"
                          >
                            <span className="text-2xl">{ACTION_ICON[a.type] || "✅"}</span>
                            <span className="text-left">{a.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              )}
              {busy &&
                (messages.length === 0 ||
                  messages[messages.length - 1].role !== "assistant" ||
                  messages[messages.length - 1].text === "") && (
                <div className="flex">
                  <div className="animate-pulse rounded-3xl border border-slate-100 bg-white px-4 py-3 text-slate-400">{t.thinking}</div>
                </div>
              )}
            </div>
            <div ref={bottomRef} />
          </>
        ) : tab === "apps" ? (
          <>
            <div className="mb-3 rounded-2xl bg-indigo-50 p-3 text-base leading-relaxed text-indigo-900">{t.appsHint}</div>
            <div className="grid grid-cols-3 gap-3">
              {APP_LIST.map((app) => (
                <button
                  key={app.name}
                  onClick={() => openApp(app.scheme, app.web)}
                  className="flex flex-col items-center gap-2 rounded-3xl border border-slate-100 bg-white px-2 py-5 shadow transition active:scale-95"
                >
                  <span className="text-4xl">{app.emoji}</span>
                  <span className="text-sm font-bold text-slate-700">{app.name}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-base leading-relaxed text-amber-900">
              <span className="font-bold">🔒 </span>
              {t.settingsNote}
            </div>
          </>
        ) : (
          <>
            <div className="mb-4 rounded-2xl border border-slate-100 bg-white p-4 shadow">
              <p className="mb-2 font-bold">📝 {t.newNote}</p>
              <input
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder={t.noteTitle}
                className="mb-2 w-full rounded-xl border px-3 py-2.5 text-lg"
              />
              <textarea
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder={t.noteText}
                rows={3}
                className="mb-2 w-full rounded-xl border px-3 py-2.5 text-lg"
              />
              <div className="mb-3 flex gap-2">
                {NOTE_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setNoteColor(c)}
                    className={`h-8 w-8 rounded-full ${noteColor === c ? "ring-2 ring-slate-700" : ""}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button onClick={saveNote} className="w-full rounded-xl bg-indigo-600 py-3 text-lg font-bold text-white">
                {t.save}
              </button>
            </div>
            {notes.length === 0 ? (
              <p className="py-10 text-center text-slate-400">{t.noNotes}</p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {notes.map((n) => (
                  <div key={n.id} className="rounded-2xl p-3 shadow" style={{ backgroundColor: n.color }}>
                    <p className="font-bold text-slate-800">{n.title || "..."}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{n.body}</p>
                    <button
                      onClick={() => setNotes((prev) => prev.filter((x) => x.id !== n.id))}
                      className="mt-2 text-xs text-slate-500 underline"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {tab === "talk" && (
        <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 p-3 backdrop-blur">
          <div className="mx-auto flex max-w-xl items-center gap-2">
            <button
              onClick={listen}
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-2xl shadow transition ${listening ? "animate-pulse bg-red-500 text-white" : "bg-indigo-600 text-white"}`}
            >
              🎤
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") send(input);
              }}
              placeholder={listening ? t.listening : t.placeholder}
              className="flex-1 rounded-full border-2 border-slate-200 px-4 py-3 text-lg"
            />
            <button
              onClick={() => send(input)}
              disabled={busy}
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-2xl text-white shadow transition disabled:opacity-50"
            >
              ➤
            </button>
          </div>
        </div>
      )}

      <footer className="pb-2 text-center text-xs text-slate-400">❤️ {t.madeBy}</footer>
    </div>
  );
}
