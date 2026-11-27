'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { AlertTriangle, CornerDownLeft, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import type { ClarificationOption, LanguageCode, ParseResult } from '@/types';
import { QUICK_VOICE_CHIPS } from '@/lib/initialData';

interface VoiceCommandDeckProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  isListening: boolean;
  isProcessing: boolean;
  speechSupported: boolean;
  voiceMuted: boolean;
  onToggleMute: () => void;
  interimTranscript: string;
  onToggleMic: () => void;
  onSubmitTranscript: (transcript: string) => void;
  pendingClarification: ParseResult | null;
  onResolveClarification: (option: ClarificationOption) => void;
  onDismissClarification: () => void;
  alertPill: string | null;
}

const LANG_OPTIONS: Array<{ code: LanguageCode; label: string }> = [
  { code: 'auto', label: 'Auto' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'en', label: 'EN' },
];

export default function VoiceCommandDeck({
  language,
  onLanguageChange,
  isListening,
  isProcessing,
  speechSupported,
  voiceMuted,
  onToggleMute,
  interimTranscript,
  onToggleMic,
  onSubmitTranscript,
  pendingClarification,
  onResolveClarification,
  onDismissClarification,
  alertPill,
}: VoiceCommandDeckProps) {
  const [dictationInput, setDictationInput] = useState('');
  const prevLenRef = useRef<number>(0);
  const autoSubmitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (autoSubmitTimerRef.current !== null) {
        window.clearTimeout(autoSubmitTimerRef.current);
      }
    };
  }, []);

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value;
    const jump = nextVal.length - prevLenRef.current;
    prevLenRef.current = nextVal.length;
    setDictationInput(nextVal);

    if (autoSubmitTimerRef.current !== null) {
      window.clearTimeout(autoSubmitTimerRef.current);
      autoSubmitTimerRef.current = null;
    }

    if (jump >= 12 && nextVal.trim().length >= 12) {
      autoSubmitTimerRef.current = window.setTimeout(() => {
        const cleaned = nextVal.trim();
        if (cleaned) {
          onSubmitTranscript(cleaned);
          setDictationInput('');
          prevLenRef.current = 0;
        }
      }, 900);
    }
  };

  const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (autoSubmitTimerRef.current !== null) {
      window.clearTimeout(autoSubmitTimerRef.current);
      autoSubmitTimerRef.current = null;
    }
    const cleaned = dictationInput.trim();
    if (!cleaned || isProcessing) return;
    onSubmitTranscript(cleaned);
    setDictationInput('');
    prevLenRef.current = 0;
  };

  return (
    <section className="rounded-3xl border border-warmborder bg-surface p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div
          className="inline-flex rounded-full border border-warmborder bg-canvas p-1"
          role="radiogroup"
          aria-label="Language"
        >
          {LANG_OPTIONS.map((opt) => {
            const active = language === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => onLanguageChange(opt.code)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                  active
                    ? 'bg-ink text-white shadow-sm'
                    : 'text-slate-600 hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={voiceMuted ? 'Unmute Voice' : 'Mute Voice'}
          className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
            voiceMuted
              ? 'border-warmborder bg-canvas text-slate-400'
              : 'border-emerald-200 bg-emerald-50 text-emeraldBrand'
          }`}
        >
          {voiceMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>

      <div className="my-6 flex flex-col items-center justify-center">
        <div className="relative flex items-center justify-center">
          {isListening && (
            <>
              <span className="pointer-events-none absolute h-24 w-24 rounded-full bg-saffronBrand/25 animate-pulse-ring" />
              <span className="pointer-events-none absolute h-24 w-24 rounded-full bg-saffronBrand/20 animate-pulse-ring-delayed" />
            </>
          )}

          <button
            type="button"
            onClick={onToggleMic}
            disabled={isProcessing}
            aria-label={isListening ? 'Stop Listening' : 'Tap to Speak'}
            className={`relative z-10 flex h-24 w-24 flex-col items-center justify-center rounded-full shadow-lg transition-transform active:scale-95 ${
              isListening
                ? 'bg-saffronBrand text-white ring-4 ring-amber-200'
                : 'bg-emeraldBrand text-white hover:bg-emerald-700 ring-4 ring-emerald-100'
            } ${isProcessing ? 'opacity-75' : ''}`}
          >
            {isListening ? (
              <div className="flex items-center gap-1">
                <span className="h-5 w-1 rounded-full bg-white animate-wave-bar" />
                <span
                  className="h-7 w-1 rounded-full bg-white animate-wave-bar"
                  style={{ animationDelay: '0.15s' }}
                />
                <span
                  className="h-6 w-1 rounded-full bg-white animate-wave-bar"
                  style={{ animationDelay: '0.3s' }}
                />
                <span
                  className="h-4 w-1 rounded-full bg-white animate-wave-bar"
                  style={{ animationDelay: '0.45s' }}
                />
              </div>
            ) : speechSupported ? (
              <Mic className="h-9 w-9" strokeWidth={2.2} />
            ) : (
              <MicOff className="h-8 w-8" strokeWidth={2.2} />
            )}
          </button>
        </div>

        <span className="mt-3 text-sm font-bold tracking-tight text-ink">
          {isListening
            ? 'Listening...'
            : isProcessing
              ? 'Saving...'
              : 'Tap to Speak'}
        </span>

        {interimTranscript && (
          <p className="mt-1.5 max-w-full truncate rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-saffronBrand">
            {interimTranscript}
          </p>
        )}
      </div>

      {alertPill && (
        <div className="mb-3 flex items-center justify-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-saffronBrand">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>{alertPill}</span>
          </div>
        </div>
      )}

      {pendingClarification && pendingClarification.clarificationOptions && (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-extrabold text-saffronBrand">
              {pendingClarification.clarificationPrompt ?? 'Select Option'}
            </span>
            <button
              type="button"
              onClick={onDismissClarification}
              className="text-xs font-bold text-slate-500 hover:text-ink"
            >
              Cancel
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingClarification.clarificationOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onResolveClarification(opt)}
                className="rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-ink shadow-sm transition-colors hover:border-saffronBrand hover:bg-amber-100/50"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleFormSubmit} className="relative flex items-center">
        <input
          type="text"
          value={dictationInput}
          onChange={handleInputChange}
          placeholder="Speak via Wispr Flow..."
          aria-label="Speak via Wispr Flow"
          className="w-full rounded-2xl border border-warmborder bg-canvas py-3 pl-4 pr-12 text-sm font-medium text-ink placeholder:text-slate-400 focus:border-emeraldBrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100"
        />
        <button
          type="submit"
          disabled={!dictationInput.trim() || isProcessing}
          aria-label="Submit"
          className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-xl bg-ink text-white transition-opacity hover:bg-slate-800 disabled:opacity-30"
        >
          <CornerDownLeft className="h-4 w-4" />
        </button>
      </form>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {QUICK_VOICE_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            disabled={isProcessing}
            onClick={() => onSubmitTranscript(chip.transcript)}
            className="inline-flex items-center gap-1.5 rounded-full border border-warmborder bg-canvas px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 disabled:opacity-50"
          >
            <Mic className="h-3 w-3 text-emeraldBrand" />
            <span>{chip.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}