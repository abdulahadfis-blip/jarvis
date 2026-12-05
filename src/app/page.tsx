"use client";

import { useState, useRef, useEffect, useCallback } from "react";

interface Message {
  role: "user" | "assistant";
  content: string;
  id: number;
}

interface Note {
  id: string;
  title: string;
  body: string;
  color: string;
  createdAt: number;
  updatedAt: number;
}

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

const NOTE_COLORS = ["#fef3c7", "#dbeafe", "#dcfce7", "#fce7f3", "#ede9fe", "#fef9c3"];

export default function Home() {
  const [tab, setTab] = useState<"chat" | "notes">("chat");
  const [messages, setMessages] = useState<Message[]>([
    { id: 0, role: "assistant", content: "Hi! I'm your AI assistant. Ask me anything, or tap the mic to talk!" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [listening, setListening] = useState(false);
  const [online, setOnline] = useState(true);
  const [notes, setNotes] = useState<Note[]>([]);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [showNoteEditor, setShowNoteEditor] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("ai-assistant-notes");
    if (saved) { try { setNotes(JSON.parse(saved)); } catch {} }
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

  const saveNotes = useCallback((newNotes: Note[]) => {
    setNotes(newNotes);
    localStorage.setItem("ai-assistant-notes", JSON.stringify(newNotes));
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const speak = useCallback((text: string) => {
    if (!voiceOn || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.0; u.pitch = 1.0;
    window.speechSynthesis.speak(u);
  }, [voiceOn]);

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const userMsg: Message = { id: Date.now(), role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    if (!navigator.onLine) {
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: "assistant", content: "I'm offline right now! I can still save notes for you — switch to the Notes tab. Connect to internet for AI chat." }]);
      setLoading(false);
      return;
    }
    try {
      const history = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      const data = await res.json();
      const reply: Message = { id: Date.now() + 1, role: "assistant", content: data.reply || "Hmm, I didn't get that." };
      setMessages((prev) => [...prev, reply]);
      speak(reply.content);
    } catch {
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: "assistant", content: "Oops! Connection problem. Try again." }]);
    } finally {
      setLoading(false);
    }
  }, [messages, loading, speak]);

  const toggleListening = useCallback(() => {
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert("Voice input isn't supported on this browser. Try Chrome!"); return; }
    const recognition = new SR();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    let finalTranscript = "";
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) finalTranscript += result[0].transcript;
        else interim += result[0].transcript;
      }
      setInput(finalTranscript + interim);
    };
    recognition.onerror = () => { setListening(false); };
    recognition.onend = () => {
      setListening(false);
      if (finalTranscript.trim()) sendMessage(finalTranscript);
    };
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, [listening, sendMessage]);

  const addNote = () => {
    setEditingNote({ id: `note-${Date.now()}`, title: "", body: "", color: NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)], createdAt: Date.now(), updatedAt: Date.now() });
    setShowNoteEditor(true);
  };

  const saveNote = () => {
    if (!editingNote) return;
    const updated = { ...editingNote, updatedAt: Date.now() };
    const existing = notes.findIndex((n) => n.id === updated.id);
    let newNotes: Note[];
    if (existing >= 0) { newNotes = [...notes]; newNotes[existing] = updated; }
    else newNotes = [updated, ...notes];
    saveNotes(newNotes);
    setShowNoteEditor(false);
    setEditingNote(null);
  };

  const deleteNote = (id: string) => { saveNotes(notes.filter((n) => n.id !== id)); };

  const quickPrompts = ["Tell me a joke", "Help me with math", "Write a short story", "What is space?"];

  return (
    <div className="flex h-screen flex-col bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white">
      <header className="flex items-center justify-between border-b border-slate-700 px-4 py-3 bg-slate-900/80 backdrop-blur z-10">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 text-lg font-bold shadow-lg">AI</div>
          <div>
            <h1 className="text-base font-bold leading-tight">Jarvis</h1>
            <p className="text-[10px] text-slate-400 leading-tight">{online ? "Online" : "Offline"} · {voiceOn ? "Voice on" : "Voice off"}</p>
          </div>
        </div>
        <button onClick={() => { setVoiceOn(!voiceOn); if (voiceOn) window.speechSynthesis?.cancel(); }} className={`flex h-9 w-9 items-center justify-center rounded-full transition-all ${voiceOn ? "bg-cyan-500 text-white shadow-lg shadow-cyan-500/50" : "bg-slate-700 text-slate-400"}`} title="Toggle voice">{voiceOn ? "🔊" : "🔇"}</button>
      </header>
      <div className="flex border-b border-slate-700 bg-slate-900/50">
        <button onClick={() => setTab("chat")} className={`flex-1 py-2.5 text-sm font-semibold transition-all ${tab === "chat" ? "border-b-2 border-cyan-400 text-cyan-300" : "text-slate-400"}`}>💬 Chat</button>
        <button onClick={() => setTab("notes")} className={`flex-1 py-2.5 text-sm font-semibold transition-all ${tab === "notes" ? "border-b-2 border-cyan-400 text-cyan-300" : "text-slate-400"}`}>📝 Notes {notes.length > 0 && `(${notes.length})`}</button>
      </div>
      {tab === "chat" && (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role === "user" ? "bg-cyan-600 text-white rounded-br-sm" : "bg-slate-700 text-slate-100 rounded-bl-sm"}`}>{m.content}</div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-700 rounded-2xl rounded-bl-sm px-4 py-3">
                  <div className="flex gap-1">
                    <span className="h-2 w-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "0ms" }}></span>
                    <span className="h-2 w-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "150ms" }}></span>
                    <span className="h-2 w-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "300ms" }}></span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          {messages.length <= 1 && (
            <div className="px-4 pb-2 flex gap-2 flex-wrap">
              {quickPrompts.map((p) => (
                <button key={p} onClick={() => sendMessage(p)} className="rounded-full bg-slate-700/80 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-600 transition-colors">{p}</button>
              ))}
            </div>
          )}
          <div className="border-t border-slate-700 p-3 bg-slate-900/80 backdrop-blur">
            <div className="flex items-center gap-2">
              <button onClick={toggleListening} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all ${listening ? "bg-red-500 text-white animate-pulse shadow-lg shadow-red-500/50" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`} title="Voice input">{listening ? "⏹" : "🎤"}</button>
              <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(input); } }} placeholder={listening ? "Listening..." : "Type or speak..."} className="flex-1 rounded-full bg-slate-700 px-4 py-2.5 text-sm text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-cyan-400" disabled={loading} />
              <button onClick={() => sendMessage(input)} disabled={loading || !input.trim()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-white hover:bg-cyan-400 disabled:opacity-40 transition-all" title="Send">➤</button>
            </div>
          </div>
        </div>
      )}
      {tab === "notes" && (
        <div className="flex-1 overflow-y-auto p-4">
          <button onClick={addNote} className="mb-4 w-full rounded-xl border-2 border-dashed border-slate-600 py-3 text-sm text-slate-400 hover:border-cyan-400 hover:text-cyan-300 transition-all">+ Add New Note</button>
          {notes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="text-5xl mb-3">📝</div>
              <p className="text-slate-400 text-sm">No notes yet. Tap above to add one!</p>
              <p className="text-slate-500 text-xs mt-1">Notes save offline on your device.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {notes.map((note) => (
                <div key={note.id} className="rounded-xl p-3 shadow-lg cursor-pointer hover:scale-[1.02] transition-transform" style={{ backgroundColor: note.color }} onClick={() => { setEditingNote(note); setShowNoteEditor(true); }}>
                  <div className="flex items-start justify-between">
                    <h3 className="font-bold text-sm text-slate-800 truncate flex-1">{note.title || "Untitled"}</h3>
                    <button onClick={(e) => { e.stopPropagation(); deleteNote(note.id); }} className="text-slate-500 hover:text-red-500 text-xs ml-1">✕</button>
                  </div>
                  <p className="text-xs text-slate-700 mt-1 line-clamp-4 whitespace-pre-wrap">{note.body || "(empty)"}</p>
                  <p className="text-[10px] text-slate-500 mt-2">{new Date(note.updatedAt).toLocaleDateString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {showNoteEditor && editingNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl p-5 shadow-2xl" style={{ backgroundColor: editingNote.color }}>
            <input type="text" value={editingNote.title} onChange={(e) => setEditingNote({ ...editingNote, title: e.target.value })} placeholder="Note title..." className="w-full bg-transparent text-slate-900 font-bold text-lg placeholder-slate-500 outline-none mb-2" autoFocus />
            <textarea value={editingNote.body} onChange={(e) => setEditingNote({ ...editingNote, body: e.target.value })} placeholder="Write your note here..." rows={8} className="w-full bg-transparent text-slate-800 text-sm placeholder-slate-500 outline-none resize-none" />
            <div className="flex items-center justify-between mt-3">
              <div className="flex gap-1.5">
                {NOTE_COLORS.map((c) => (
                  <button key={c} onClick={() => setEditingNote({ ...editingNote, color: c })} className={`h-6 w-6 rounded-full border-2 ${editingNote.color === c ? "border-slate-800" : "border-transparent"}`} style={{ backgroundColor: c }} />
                ))}
              </div>
              <div className="flex gap-2">
                <button onClick={() => { setShowNoteEditor(false); setEditingNote(null); }} className="rounded-lg bg-slate-700/50 px-4 py-2 text-sm text-slate-700 hover:bg-slate-700/70">Cancel</button>
                <button onClick={saveNote} className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-bold text-white hover:bg-slate-900">Save</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
