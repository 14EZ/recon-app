"use client";
import { Mic, MicOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "./ui";

type SR = {
  start(): void; stop(): void; continuous: boolean; interimResults: boolean; lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>; resultIndex: number }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
};

function getSR(): (new () => SR) | undefined {
  if (typeof window === "undefined") return;
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** Appends dictated text via onText. Hidden when the device has no speech recognition. */
export function DictateButton({ onText, className }: { onText: (t: string) => void; className?: string }) {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const rec = useRef<SR | null>(null);
  const cb = useRef(onText);
  cb.current = onText;
  useEffect(() => setSupported(!!getSR()), []);
  useEffect(() => () => rec.current?.stop(), []);
  if (!supported) return null;

  const toggle = () => {
    if (on) { rec.current?.stop(); return; }
    const Ctor = getSR()!;
    const r = new Ctor();
    r.continuous = true; r.interimResults = false; r.lang = "en-US";
    r.onresult = (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) text += e.results[i][0].transcript;
      if (text.trim()) cb.current(text.trim());
    };
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r;
    r.start();
    setOn(true);
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={on ? "Stop dictation" : "Dictate"}
      title={on ? "Stop dictation" : "Dictate"}
      className={cn("inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold", on ? "bg-danger text-white" : "bg-fill text-ink-2 hover:bg-hover", className)}
    >
      {on ? <MicOff size={15} /> : <Mic size={15} />}{on ? "Stop" : "Dictate"}
    </button>
  );
}

export const appendText = (prev: string, t: string) => (prev ? prev.replace(/\s*$/, " ") + t : t);
