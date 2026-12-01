import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, RotateCcw, Send, Square, Volume2, VolumeX, X } from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import {
  blobToBase64,
  pickSupportedRecorderMimeType,
  SILENT_WAV_DATA_URI,
  stripMimeCodecs,
} from '../lib/audioUtils.ts';
import { Lang } from '../lib/i18n.ts';

type VoiceState = 'idle' | 'listening' | 'processing' | 'responding' | 'error';

interface VoiceAssistantProps {
  lang: Lang;
  onToggleLang: (next: Lang) => void;
  onNavigateTab: (tab: string) => void;
  externalSpeakRequest?: { text: string; lang: Lang; nonce: number } | null;
}

const QUICK_PROMPTS: Record<Lang, string[]> = {
  ur: [
    'میری درخواست چیک کریں',
    'کون سے کاغذات چاہئیں؟',
    'جعلی میسج کیسے پہچانیں؟',
  ],
  en: [
    'Check my application',
    'What documents do I need?',
    'How do I spot a fake SMS?',
  ],
};

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

export const VoiceAssistant: React.FC<VoiceAssistantProps> = ({
  lang,
  onToggleLang,
  onNavigateTab,
  externalSpeakRequest,
}) => {
  const [open, setOpen] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [consentGranted, setConsentGranted] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem('madad_mic_consent') === '1';
    } catch {
      return false;
    }
  });
  const [muted, setMuted] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [reply, setReply] = useState('');
  const [citations, setCitations] = useState<Array<{ code: string; titleEn: string; titleUr: string }>>([]);
  const [replyLang, setReplyLang] = useState<Lang>(lang);
  const [textInput, setTextInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [levels, setLevels] = useState<number[]>([0.15, 0.2, 0.15, 0.25, 0.15, 0.2, 0.15]);
  const [supportNote, setSupportNote] = useState('');
  const [currentAudioUrl, setCurrentAudioUrl] = useState<string | null>(null);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const ttsUrlCacheRef = useRef<Map<string, string>>(new Map());
  const unlockedElRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const maxRecordTimerRef = useRef<number | null>(null);

  // Preload browser SpeechSynthesis voices (Chrome loads them asynchronously)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const warmVoices = () => {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // ignore
      }
    };
    warmVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', warmVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', warmVoices);
    };
  }, []);

  // Unlock persistent HTMLAudioElement inside synchronous user click handlers
  const primeAudioElement = () => {
    const el = audioElRef.current;
    if (!el || unlockedElRef.current === el) return;
    if (currentAudioUrl && !el.paused) return;
    try {
      el.src = SILENT_WAV_DATA_URI;
      el.volume = 0.01;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          el.pause();
          el.currentTime = 0;
          el.volume = 1;
          unlockedElRef.current = el;
        }).catch(() => {
          el.volume = 1;
        });
      }
    } catch {
      el.volume = 1;
    }
  };

  const stopAudioPlayback = () => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      try {
        audioElRef.current.currentTime = 0;
      } catch {
        // ignore
      }
    }
    setVoiceState((prev) => (prev === 'responding' ? 'idle' : prev));
  };

  const cleanupMic = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (maxRecordTimerRef.current) {
      window.clearTimeout(maxRecordTimerRef.current);
      maxRecordTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setLevels([0.15, 0.2, 0.15, 0.25, 0.15, 0.2, 0.15]);
  };

  const playBlobUrl = async (objectUrl: string, targetLang: Lang) => {
    setCurrentAudioUrl(objectUrl);
    const el = audioElRef.current || new Audio();
    audioElRef.current = el;
    el.src = objectUrl;
    el.volume = 1;
    el.onended = () => setVoiceState('idle');
    el.onerror = () => {
      setVoiceState('error');
      setErrorMsg(
        targetLang === 'ur'
          ? 'آڈیو چلانے میں مسئلہ آیا۔ نیچے آڈیو پلیئر سے دوبارہ چلائیں۔'
          : 'Audio playback error. Please use the audio player below.'
      );
    };

    try {
      await el.play();
    } catch {
      setVoiceState('idle');
      setSupportNote(
        targetLang === 'ur'
          ? 'آواز سننے کے لیے نیچے پلے (▶) بٹن یا "سنیں" دبائیں۔'
          : 'Browser paused autoplay. Tap Play (▶) below to listen.'
      );
    }
  };

  const speakText = async (textToSpeak: string, requestedLang: Lang) => {
    const clean = textToSpeak.trim();
    if (muted || !clean) return;
    stopAudioPlayback();
    setErrorMsg('');
    setSupportNote('');

    const targetLang: Lang = /[\u0600-\u06FF]/.test(clean) ? 'ur' : requestedLang;
    setReplyLang(targetLang);
    setVoiceState('responding');

    const cacheKey = `${targetLang}:${clean}`;
    const cachedUrl = ttsUrlCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      await playBlobUrl(cachedUrl, targetLang);
      return;
    }

    try {
      // Fast local speech only for English when a real local English voice exists
      if (targetLang === 'en' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const voices = window.speechSynthesis.getVoices();
        const enVoice = voices.find((v) => /^en/i.test(v.lang));
        if (enVoice) {
          const utter = new SpeechSynthesisUtterance(clean);
          utter.voice = enVoice;
          utter.lang = enVoice.lang;
          utter.rate = 0.96;
          utter.onend = () => setVoiceState('idle');
          utter.onerror = () => setVoiceState('idle');
          window.speechSynthesis.speak(utter);
          return;
        }
      }

      // Synthesize Urdu (and English fallback) via Gemini TTS WAV endpoint
      const res = await apiFetch<{ audioBase64: string; mimeType: string }>('/api/ai/voice/tts', {
        method: 'POST',
        body: JSON.stringify({ text: clean, lang: targetLang }),
      });

      const objectUrl = base64ToBlobUrl(res.audioBase64, res.mimeType || 'audio/wav');
      if (ttsUrlCacheRef.current.size >= 25) {
        const oldestKey = ttsUrlCacheRef.current.keys().next().value;
        if (oldestKey) {
          const oldUrl = ttsUrlCacheRef.current.get(oldestKey);
          if (oldUrl) URL.revokeObjectURL(oldUrl);
          ttsUrlCacheRef.current.delete(oldestKey);
        }
      }
      ttsUrlCacheRef.current.set(cacheKey, objectUrl);

      await playBlobUrl(objectUrl, targetLang);
    } catch (err: any) {
      // Fallback to browser SpeechSynthesis ONLY if browser actually has an Urdu/English voice installed
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const voices = window.speechSynthesis.getVoices();
        const prefix = targetLang === 'ur' ? /^ur/i : /^en/i;
        const matched = voices.find((v) => prefix.test(v.lang));
        if (matched) {
          const utter = new SpeechSynthesisUtterance(clean);
          utter.voice = matched;
          utter.lang = matched.lang;
          utter.onend = () => setVoiceState('idle');
          utter.onerror = () => setVoiceState('idle');
          window.speechSynthesis.speak(utter);
          setSupportNote(
            targetLang === 'ur'
              ? 'سرور آڈیو کوٹہ پورا ہونے پر ڈیوائس کی اردو آواز استعمال کی جا رہی ہے۔'
              : 'Using device browser speech synthesis.'
          );
          return;
        }
      }

      const rawMsg = String(err?.message || '');
      const isQuota =
        rawMsg.includes('quota') ||
        rawMsg.includes('TTS_QUOTA_EXCEEDED') ||
        rawMsg.includes('429') ||
        rawMsg.includes('RESOURCE_EXHAUSTED');

      setVoiceState('error');
      if (isQuota) {
        setErrorMsg(
          targetLang === 'ur'
            ? 'آج کی مفت اردو وائس کوٹہ حد (10 فی دن) مکمل ہو گئی ہے۔ پورا اردو جواب اوپر تحریر میں پڑھیں یا بعد میں دوبارہ کوشش کریں۔'
            : 'Daily free Gemini voice quota reached (10/day). The full answer is displayed above.'
        );
      } else {
        setErrorMsg(
          targetLang === 'ur'
            ? 'اردو آواز تیار نہیں ہو سکی۔ براہ کرم انٹرنیٹ یا سرور چیک کریں۔'
            : rawMsg || 'Could not synthesize voice audio.'
        );
      }
    }
  };

  useEffect(() => {
    if (externalSpeakRequest?.text) {
      setOpen(true);
      setReply(externalSpeakRequest.text);
      speakText(externalSpeakRequest.text, externalSpeakRequest.lang);
    }
  }, [externalSpeakRequest?.nonce]);

  useEffect(() => {
    return () => {
      cleanupMic();
      stopAudioPlayback();
      ttsUrlCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      ttsUrlCacheRef.current.clear();
    };
  }, []);

  const processQuery = async (spokenOrTyped: string, detectedLang: Lang = lang) => {
    const clean = spokenOrTyped.trim();
    if (!clean) return;
    setTranscript(clean);
    setVoiceState('processing');
    setErrorMsg('');
    setSupportNote('');

    try {
      const hasUrduChars = /[\u0600-\u06FF]/.test(clean);
      const effectiveLang: Lang = hasUrduChars ? 'ur' : detectedLang;

      const res = await apiFetch<{
        reply: string;
        detectedIntent: string;
        groundedInSystemRecords: boolean;
        citations?: Array<{ code: string; titleEn: string; titleUr: string }>;
      }>('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({ message: clean, lang: effectiveLang }),
      });

      setReply(res.reply);
      setCitations(Array.isArray(res.citations) ? res.citations : []);
      if (res.detectedIntent === 'navigate_apply') onNavigateTab('apply');
      else if (res.detectedIntent === 'navigate_cases') onNavigateTab('cases');
      else if (res.detectedIntent === 'navigate_scam') onNavigateTab('scam');
      else if (res.detectedIntent === 'navigate_data') onNavigateTab('data');
      else if (res.detectedIntent === 'switch_lang_ur') onToggleLang('ur');
      else if (res.detectedIntent === 'switch_lang_en') onToggleLang('en');

      const replyHasUrdu = /[\u0600-\u06FF]/.test(res.reply);
      const speakLang: Lang =
        res.detectedIntent === 'switch_lang_ur' || replyHasUrdu
          ? 'ur'
          : res.detectedIntent === 'switch_lang_en'
            ? 'en'
            : effectiveLang;

      await speakText(res.reply, speakLang);
    } catch (err: any) {
      setVoiceState('error');
      setErrorMsg(err.message || 'Voice assistant could not reach the AI service.');
    }
  };

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
  };

  const startLiveWaveform = (stream: MediaStream, enableSilenceAutoStop: boolean) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 32;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      let speechDetected = false;
      let lastSpeechAt = Date.now();

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const bars = Array.from({ length: 7 }, (_, i) => {
          const val = data[i * 2] || 0;
          return Math.max(0.15, Math.min(1, val / 180));
        });
        setLevels(bars);

        if (enableSilenceAutoStop) {
          const peak = Math.max(...bars);
          if (peak >= 0.25) {
            speechDetected = true;
            lastSpeechAt = Date.now();
          } else if (speechDetected && Date.now() - lastSpeechAt > 2200) {
            stopListening();
            return;
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // waveform visualization unsupported
    }
  };

  const startMediaRecorder = (stream: MediaStream, targetLang: Lang) => {
    if (typeof MediaRecorder === 'undefined') {
      cleanupMic();
      setVoiceState('error');
      setErrorMsg(
        targetLang === 'ur'
          ? 'آڈیو ریکارڈنگ اس براؤزر میں دستیاب نہیں۔ براہ کرم نیچے ٹائپ کریں۔'
          : 'Audio recording is not supported in this browser. Please use text input.'
      );
      return;
    }

    startLiveWaveform(stream, true);
    setSupportNote(
      targetLang === 'ur'
        ? 'اردو ریکارڈنگ جاری ہے — اپنا سوال بولیں (خاموش ہونے پر یا "رک جائیں" دبانے پر خودکار بھیج دیا جائے گا)۔'
        : 'Recording audio — speak your question and tap Stop Listening when finished.'
    );

    const supportedMime = pickSupportedRecorderMimeType();
    const recorder = supportedMime
      ? new MediaRecorder(stream, { mimeType: supportedMime })
      : new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = async () => {
      cleanupMic();
      const blob = new Blob(chunks, {
        type: recorder.mimeType || supportedMime || 'audio/webm',
      });
      if (!chunks.length || blob.size < 250) {
        setVoiceState('error');
        setErrorMsg(
          targetLang === 'ur'
            ? 'آواز واضح ریکارڈ نہیں ہوئی۔ مائیک کے قریب اردو بول کر دوبارہ کوشش کریں۔'
            : 'No clear audio recorded. Please speak closer to the mic and try again.'
        );
        return;
      }

      setVoiceState('processing');
      try {
        const base64 = await blobToBase64(blob);
        const tr = await apiFetch<{ transcript: string; detectedLang: 'ur' | 'en' }>(
          '/api/ai/voice/transcribe',
          {
            method: 'POST',
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: stripMimeCodecs(blob.type),
              langHint: targetLang,
            }),
          }
        );
        if (tr.transcript?.trim()) {
          await processQuery(tr.transcript, tr.detectedLang);
        } else {
          setVoiceState('error');
          setErrorMsg(
            targetLang === 'ur'
              ? 'آواز سے الفاظ سمجھ نہیں آئے۔ براہ کرم واضح اردو بولیں یا نیچے ٹائپ کریں۔'
              : 'Could not transcribe clear words from audio. Please try again or type below.'
          );
        }
      } catch (err: any) {
        setVoiceState('error');
        setErrorMsg(err.message || 'Audio transcription failed.');
      }
    };
    recorder.start(250);
    maxRecordTimerRef.current = window.setTimeout(() => {
      stopListening();
    }, 20000);
  };

  const startListening = async () => {
    primeAudioElement();
    if (!consentGranted) {
      setErrorMsg(
        lang === 'ur'
          ? 'مائیکروفون استعمال کرنے سے پہلے براہ کرم نیچے اجازت کا باکس ٹک کریں۔'
          : 'Please check the microphone consent box below before recording.'
      );
      return;
    }

    stopAudioPlayback();
    setErrorMsg('');
    setSupportNote('');
    setVoiceState('listening');

    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Always use MediaRecorder + Gemini Urdu STT for Urdu (browser ur-PK SpeechRecognition silently fails on most systems)
      if (lang === 'ur' || !SpeechRec) {
        startMediaRecorder(stream, lang);
        return;
      }

      // English mode: try SpeechRecognition first, seamlessly fall back to MediaRecorder on ANY failure or empty end
      startLiveWaveform(stream, false);
      const rec = new SpeechRec();
      recognitionRef.current = rec;
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      let finalTranscript = '';
      let fellBackToRecorder = false;

      rec.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const txt = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalTranscript += txt + ' ';
          else interim += txt;
        }
        setTranscript((finalTranscript + interim).trim());
      };
      rec.onerror = (evt: any) => {
        const code = evt?.error || '';
        if (code === 'not-allowed') {
          cleanupMic();
          setVoiceState('error');
          setErrorMsg('Microphone permission denied. Please allow access or type below.');
          return;
        }
        if (streamRef.current && !fellBackToRecorder) {
          fellBackToRecorder = true;
          cleanupMic();
          navigator.mediaDevices
            .getUserMedia({ audio: true })
            .then((freshStream) => {
              streamRef.current = freshStream;
              startMediaRecorder(freshStream, lang);
            })
            .catch(() => {
              setVoiceState('error');
              setErrorMsg('Could not capture speech clearly. Try again or type below.');
            });
          return;
        }
        cleanupMic();
        setVoiceState('error');
        setErrorMsg('Could not capture speech clearly. Try again or type below.');
      };
      rec.onend = () => {
        if (fellBackToRecorder) return;
        cleanupMic();
        if (finalTranscript.trim()) {
          processQuery(finalTranscript.trim(), lang);
        } else {
          setVoiceState('error');
          setErrorMsg('No speech detected. Speak clearly or switch to Urdu/type below.');
        }
      };
      rec.start();
    } catch {
      cleanupMic();
      setVoiceState('error');
      setErrorMsg(
        lang === 'ur'
          ? 'مائیکروفون کی اجازت مسترد کر دی گئی۔ براہ کرم براؤزر سے اجازت دیں یا نیچے ٹائپ کریں۔'
          : 'Microphone permission denied. Please allow access or use the text input.'
      );
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 end-5 z-40 flex items-center gap-2.5 rounded-full bg-[#17372E] px-5 py-3.5 text-sm font-semibold text-[#F4EFE5] shadow-lg hover:bg-[#1E473C] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B77B50]"
        aria-label={lang === 'ur' ? 'وائس اسسٹنٹ کھولیں' : 'Open Voice Assistant'}
      >
        <Mic className="h-5 w-5 text-[#B77B50]" />
        <span>{lang === 'ur' ? 'آواز سے مدد' : 'Voice Help'}</span>
      </button>
    );
  }

  return (
    <div
      dir={lang === 'ur' ? 'rtl' : 'ltr'}
      className="fixed bottom-5 end-5 z-40 w-[min(94vw,420px)] rounded-xl border border-[#CED6CC] bg-[#FAF7F0] text-[#202923] shadow-2xl overflow-hidden"
      role="region"
      aria-label="Voice Assistant"
    >
      <div className="flex items-center justify-between border-b border-[#CED6CC] bg-[#17372E] px-4 py-3 text-[#F4EFE5]">
        <div className="flex items-center gap-2">
          <Mic className="h-4 w-4 text-[#B77B50]" />
          <span className="text-sm font-semibold">
            {lang === 'ur' ? 'مدد ڈیسک وائس اسسٹنٹ' : 'Madad Desk Voice Assistant'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              primeAudioElement();
              if (!muted) stopAudioPlayback();
              setMuted(!muted);
            }}
            className="rounded p-1.5 hover:bg-white/10"
            title={muted ? 'Unmute' : 'Mute'}
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={() => {
              stopListening();
              stopAudioPlayback();
              setOpen(false);
            }}
            className="rounded p-1.5 hover:bg-white/10"
            aria-label="Close voice assistant"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="p-4 space-y-3 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between text-xs text-[#5A655D]">
          <span>
            {lang === 'ur' ? 'حالت:' : 'State:'}{' '}
            <strong className="text-[#17372E] capitalize">{voiceState}</strong>
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onToggleLang('ur')}
              className={`px-2.5 py-1 rounded text-xs font-medium ${
                lang === 'ur' ? 'bg-[#17372E] text-white' : 'bg-[#DCE6DA] text-[#17372E]'
              }`}
            >
              اردو
            </button>
            <button
              onClick={() => onToggleLang('en')}
              className={`px-2.5 py-1 rounded text-xs font-medium ${
                lang === 'en' ? 'bg-[#17372E] text-white' : 'bg-[#DCE6DA] text-[#17372E]'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* Live Microphone Waveform */}
        <div className="flex h-12 items-center justify-center gap-1.5 rounded-lg border border-[#CED6CC] bg-white px-4">
          {levels.map((lv, idx) => (
            <div
              key={idx}
              style={{ height: `${Math.round(lv * 36)}px` }}
              className={`w-1.5 rounded-full transition-all duration-75 ${
                voiceState === 'listening'
                  ? 'bg-[#B77B50]'
                  : voiceState === 'responding'
                    ? 'bg-[#17372E]'
                    : 'bg-[#CED6CC]'
              }`}
            />
          ))}
        </div>

        {!consentGranted && (
          <label className="flex items-start gap-2 rounded-lg border border-[#B77B50]/50 bg-[#DCE6DA]/35 p-3 text-xs text-[#202923] cursor-pointer">
            <input
              type="checkbox"
              checked={consentGranted}
              onChange={(e) => {
                primeAudioElement();
                const checked = e.target.checked;
                setConsentGranted(checked);
                try {
                  window.localStorage.setItem('madad_mic_consent', checked ? '1' : '0');
                } catch {
                  // ignore
                }
                if (checked) setErrorMsg('');
              }}
              className="mt-0.5"
            />
            <span>
              {lang === 'ur'
                ? 'میں صرف اس سوال کے لیے مائیکروفون آڈیو پروسیس کرنے کی اجازت دیتا ہوں (کوئی مستقل ریکارڈنگ محفوظ نہیں ہوتی)۔'
                : 'I consent to process microphone audio for this request (audio is not retained permanently).'}
            </span>
          </label>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {voiceState === 'listening' ? (
            <button
              onClick={() => {
                primeAudioElement();
                stopListening();
              }}
              className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-[#A94F40] px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Square className="h-4 w-4" />
              <span>{lang === 'ur' ? 'رک جائیں اور بھیجیں' : 'Stop & Send'}</span>
            </button>
          ) : (
            <button
              onClick={startListening}
              disabled={voiceState === 'processing'}
              className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-[#17372E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E473C] disabled:opacity-50"
            >
              {consentGranted ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              <span>
                {voiceState === 'processing'
                  ? lang === 'ur'
                    ? 'سمجھ رہا ہوں...'
                    : 'Processing...'
                  : lang === 'ur'
                    ? 'اردو میں بولیں'
                    : 'Tap to Speak'}
              </span>
            </button>
          )}

          {voiceState === 'responding' && (
            <button
              onClick={stopAudioPlayback}
              className="rounded-lg border border-[#CED6CC] bg-white px-3 py-2.5 text-xs font-semibold text-[#202923]"
            >
              {lang === 'ur' ? 'آواز بند' : 'Stop Audio'}
            </button>
          )}

          {reply && voiceState !== 'responding' && (
            <button
              onClick={() => {
                primeAudioElement();
                speakText(reply, replyLang);
              }}
              className="flex items-center gap-1 rounded-lg border border-[#CED6CC] bg-white px-2.5 py-2.5 text-xs font-semibold text-[#17372E]"
              title={lang === 'ur' ? 'دوبارہ سنیں' : 'Repeat'}
              aria-label="Repeat response"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{lang === 'ur' ? 'سنیں' : 'Listen'}</span>
            </button>
          )}
        </div>

        {/* Native Audio Player when synthesized audio is ready (also keeps persistent element mounted for unlock) */}
        <audio
          ref={audioElRef}
          controls={Boolean(currentAudioUrl)}
          className={currentAudioUrl ? 'w-full h-9 rounded-lg' : 'hidden'}
          preload="auto"
        />

        {/* Quick prompts */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS[lang].map((qp) => (
            <button
              key={qp}
              type="button"
              disabled={voiceState === 'processing'}
              onClick={() => {
                primeAudioElement();
                processQuery(qp, lang);
              }}
              className="rounded-lg border border-[#CED6CC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#17372E] hover:bg-[#DCE6DA]/50 disabled:opacity-50"
            >
              {qp}
            </button>
          ))}
        </div>

        {supportNote && <p className="text-[11px] text-[#5A655D]">{supportNote}</p>}
        {errorMsg && (
          <p className="rounded bg-[#A94F40]/10 p-2 text-xs text-[#A94F40]">{errorMsg}</p>
        )}

        {transcript && (
          <div className="rounded-lg border border-[#CED6CC] bg-white p-2.5 text-xs">
            <span className="text-[#5A655D] block mb-0.5">
              {lang === 'ur' ? 'آپ نے کہا:' : 'Transcript:'}
            </span>
            <p className="text-[#202923] font-medium">{transcript}</p>
          </div>
        )}

        {reply && (
          <div className="rounded-lg border border-[#17372E]/25 bg-[#DCE6DA]/35 p-3 text-sm leading-relaxed text-[#202923] space-y-2">
            <p>{reply}</p>
            {citations.length > 0 && (
              <div className="border-t border-[#17372E]/15 pt-2 space-y-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#5A655D]">
                  {replyLang === 'ur' ? 'پالیسی حوالہ جات (RAG):' : 'Policy RAG Citations:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {citations.slice(0, 3).map((c) => (
                    <span
                      key={c.code}
                      className="rounded border border-[#CED6CC] bg-white px-2 py-0.5 text-[10px] font-mono-tabular text-[#17372E]"
                    >
                      {c.code}: {replyLang === 'ur' ? c.titleUr : c.titleEn}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!textInput.trim()) return;
            primeAudioElement();
            const msg = textInput;
            setTextInput('');
            processQuery(msg, lang);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={
              lang === 'ur'
                ? 'ٹائپ کریں: مثلاً "میری درخواست چیک کریں"'
                : 'Type e.g. "Check my application" or "What documents do I need?"'
            }
            className="flex-1 rounded-lg border border-[#CED6CC] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#17372E]"
          />
          <button
            type="submit"
            disabled={voiceState === 'processing' || !textInput.trim()}
            className="rounded-lg bg-[#B77B50] px-3 py-2 text-white hover:bg-[#a06942] disabled:opacity-50"
            aria-label="Send question"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
