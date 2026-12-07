'use client';
/**
 * Speak the brief instead of typing it. Uses the browser's own speech recognition (Chrome, Edge, Safari); the button
 * is hidden where there is none. Words are added to the brief as they are recognised.
 */
import { useEffect, useRef, useState } from 'react';

type Rec = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };

export default function VoiceButton({ onText, lang }: { onText: (t: string) => void; lang?: string }) {
  const [ok, setOk] = useState(false);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState('');
  const rec = useRef<Rec | null>(null);
  useEffect(() => setOk(typeof window !== 'undefined' && !!((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition)), []);
  useEffect(() => () => rec.current?.stop(), []);
  if (!ok) return null;

  const toggle = () => {
    if (on) return rec.current?.stop();
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const R = W.SpeechRecognition ?? W.webkitSpeechRecognition!;
    const r = new R();
    r.lang = lang || navigator.language || 'en-US';
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim());
    };
    r.onerror = (e) => setErr(e.error === 'not-allowed' ? 'Microphone blocked. Allow it in the address bar.' : e.error === 'no-speech' ? '' : 'Voice input stopped.');
    r.onend = () => setOn(false);
    rec.current = r;
    setErr('');
    r.start();
    setOn(true);
  };

  return (
    <span className="voice">
      <button type="button" className={`voice-btn${on ? ' on' : ''}`} onClick={toggle} aria-pressed={on} title={on ? 'Stop listening' : "Speak your brief (your browser's speech service turns it into text)"}>
        <svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z M5 11a7 7 0 0 0 14 0 M12 18v3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        <span>{on ? 'Listening…' : 'Speak'}</span>
      </button>
      {err && <small className="voice-err" role="status">{err}</small>}
    </span>
  );
}
