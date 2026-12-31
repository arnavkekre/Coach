import { useState, useRef, useEffect } from "react";
import { useAuth } from "react-oidc-context";
import api from "../services/api";
import { supabase } from "../services/supabase";
import {
  Mic,
  Square,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Send,
  Sparkles,
} from "lucide-react";

function Chat() {
  const auth = useAuth();
  const [messages, setMessages] = useState([
    {
      sender: "coach",
      text: "Hi! I've analyzed your resume. Ask me anything about your experience, projects, or interview preparation.",
    },
  ]);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const [question, setQuestion] = useState("");

  const currentTextRef = useRef("");
  const charIndexRef = useRef(0);
  const speechRateRef = useRef(1.0);
  const voiceEnabledRef = useRef(true);
  const isCancelledInternallyRef = useRef(false);
  const activeUtteranceRef = useRef(null);
  const speechStartTimeRef = useRef(null);
  const hasBoundaryFiredRef = useRef(false);

  const getPreferredVoice = () => {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const localVoice = voices.find(
      (v) =>
        (v.localService || !v.name.toLowerCase().includes("google")) &&
        (v.lang.includes("en-US") || v.lang.includes("en-GB") || v.lang.startsWith("en"))
    );
    if (localVoice) return localVoice;

    const anyVoice = voices.find(
      (v) => v.lang.includes("en-US") || v.lang.includes("en-GB") || v.lang.startsWith("en")
    );
    return anyVoice || voices[0] || null;
  };

  const getCurrentCharIndex = () => {
    if (hasBoundaryFiredRef.current) {
      return charIndexRef.current;
    }
    if (speechStartTimeRef.current && currentTextRef.current) {
      const elapsed = (Date.now() - speechStartTimeRef.current) / 1000;
      const rate = speechRateRef.current || 1.0;
      const charsSpoken = Math.floor(elapsed * 16 * rate);
      const estimated = Math.min(
        currentTextRef.current.length,
        charIndexRef.current + charsSpoken
      );
      const nextSpace = currentTextRef.current.indexOf(" ", estimated);
      if (nextSpace !== -1 && nextSpace - estimated < 10) {
        return nextSpace + 1;
      }
      return estimated;
    }
    return charIndexRef.current;
  };

  const speakText = (text, startChar = 0, targetRate = speechRateRef.current) => {
    if (!("speechSynthesis" in window) || !text) return;

    currentTextRef.current = text;
    const safeStart = Math.max(0, Math.min(startChar, text.length));
    charIndexRef.current = safeStart;

    const textToSpeak = text.slice(safeStart);
    if (!textToSpeak.trim()) {
      setIsSpeaking(false);
      setIsPaused(false);
      currentTextRef.current = "";
      charIndexRef.current = 0;
      return;
    }

    if (!voiceEnabledRef.current) {
      setIsSpeaking(false);
      setIsPaused(false);
      return;
    }

    isCancelledInternallyRef.current = true;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    utterance.rate = targetRate;

    const preferredVoice = getPreferredVoice();
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    activeUtteranceRef.current = utterance;
    window._activeUtterance = utterance;
    speechStartTimeRef.current = Date.now();
    hasBoundaryFiredRef.current = false;

    utterance.onboundary = (event) => {
      if (typeof event.charIndex === "number") {
        charIndexRef.current = safeStart + event.charIndex;
        hasBoundaryFiredRef.current = true;
      }
    };

    utterance.onstart = () => {
      setIsSpeaking(true);
      setIsPaused(false);
      isCancelledInternallyRef.current = false;
    };

    utterance.onend = () => {
      if (isCancelledInternallyRef.current) {
        return;
      }
      setIsSpeaking(false);
      setIsPaused(false);
      currentTextRef.current = "";
      charIndexRef.current = 0;
      activeUtteranceRef.current = null;
      window._activeUtterance = null;
    };

    utterance.onerror = (e) => {
      if (e.error === "interrupted" || e.error === "canceled" || isCancelledInternallyRef.current) {
        return;
      }
      console.error("Speech error:", e);
      setIsSpeaking(false);
      setIsPaused(false);
      activeUtteranceRef.current = null;
      window._activeUtterance = null;
    };

    setTimeout(() => {
      if (voiceEnabledRef.current) {
        window.speechSynthesis.speak(utterance);
      }
    }, 25);
  };

  const changeSpeedOnTheFly = (newRate) => {
    setSpeechRate(newRate);
    speechRateRef.current = newRate;

    if (isSpeaking && currentTextRef.current) {
      const currentChar = getCurrentCharIndex();
      charIndexRef.current = currentChar;
      isCancelledInternallyRef.current = true;
      window.speechSynthesis.cancel();
      speakText(currentTextRef.current, currentChar, newRate);
    }
  };

  const stopSpeaking = () => {
    if ("speechSynthesis" in window) {
      isCancelledInternallyRef.current = false;
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    currentTextRef.current = "";
    charIndexRef.current = 0;
    activeUtteranceRef.current = null;
    window._activeUtterance = null;
  };

  const togglePauseResume = () => {
    if (!("speechSynthesis" in window)) return;

    if (isSpeaking) {
      const currentChar = getCurrentCharIndex();
      charIndexRef.current = currentChar;
      isCancelledInternallyRef.current = true;
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setIsPaused(true);
    } else if (isPaused && currentTextRef.current) {
      setIsPaused(false);
      speakText(currentTextRef.current, charIndexRef.current, speechRateRef.current);
    }
  };

  const toggleMute = () => {
    if (voiceEnabled) {
      voiceEnabledRef.current = false;
      setVoiceEnabled(false);
      if (isSpeaking) {
        const currentChar = getCurrentCharIndex();
        charIndexRef.current = currentChar;
        isCancelledInternallyRef.current = true;
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
        setIsPaused(true);
      }
    } else {
      voiceEnabledRef.current = true;
      setVoiceEnabled(true);
      if (currentTextRef.current) {
        setIsPaused(false);
        speakText(currentTextRef.current, charIndexRef.current, speechRateRef.current);
      }
    }
  };

  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        stream.getTracks().forEach((track) => track.stop());
        await handleTranscription(audioBlob);
      };
      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Microphone access error", err);
      alert("Please allow microphone access to record your answer.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleTranscription = async (audioBlob) => {
    try {
      setIsTranscribing(true);
      const formData = new FormData();
      formData.append("file", audioBlob, "recording.webm");
      const response = await api.post("/transcribe", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      setQuestion((prev) => (prev ? `${prev} ${response.data.text}` : response.data.text));
    } catch (err) {
      console.error("Transcription error:", err);
      alert("Failed to transcribe the audio.");
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleSend = async () => {
    if (!question.trim()) return;

    const userMessage = question;
    setMessages((prev) => [
      ...prev,
      {
        sender: "user",
        text: userMessage,
      },
    ]);
    setQuestion("");

    try {
      let userId = auth.user?.profile?.sub;
      if (!userId) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        userId = user?.id;
      }

      if (!userId) {
        alert("Please login first");
        return;
      }

      const response = await api.post("/chat", {
        user_id: userId,
        question: userMessage,
      });

      setMessages((prev) => [
        ...prev,
        {
          sender: "coach",
          text: response.data.answer,
        },
      ]);
      speakText(response.data.answer);
    } catch (error) {
      console.error(error);
      setMessages((prev) => [
        ...prev,
        {
          sender: "coach",
          text: "Sorry, something went wrong.",
        },
      ]);
    }
  };

  return (
    <div className="mx-auto flex max-w-5xl justify-center px-6 py-8">
      <div className="flex h-[calc(100vh-8.5rem)] w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-900/70 shadow-2xl backdrop-blur-xl">
        <div className="flex flex-col gap-4 border-b border-white/10 bg-slate-950/60 p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/favicon.svg"
              alt="Coach AI"
              className="h-10 w-10 rounded-xl shadow-[0_0_20px_rgba(34,211,238,0.2)]"
            />
            <div>
              <h1 className="text-xl font-bold text-white">Coach AI</h1>
              <p className="text-xs text-slate-400">
                Chat with your AI interview coach.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2">
            <button
              type="button"
              onClick={stopSpeaking}
              disabled={!isSpeaking && !isPaused}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                isSpeaking || isPaused
                  ? "border border-rose-500/30 bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                  : "bg-white/5 text-slate-500 cursor-not-allowed"
              }`}
              title="Stop speaking permanently"
            >
              <Square className="h-3 w-3" />
              <span>Stop</span>
            </button>

            <button
              type="button"
              onClick={togglePauseResume}
              disabled={!isSpeaking && !isPaused}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                isSpeaking || isPaused
                  ? "bg-white/10 text-white hover:bg-white/15 cursor-pointer"
                  : "bg-white/5 text-slate-500 cursor-not-allowed"
              }`}
              title={isPaused ? "Resume speaking" : "Pause audio"}
            >
              {isPaused ? (
                <Play className="h-3 w-3" />
              ) : (
                <Pause className="h-3 w-3" />
              )}
              <span>{isPaused ? "Resume" : "Pause"}</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                voiceEnabled
                  ? "border-white/15 text-slate-200 hover:bg-white/10"
                  : "border-rose-500/40 bg-rose-500/15 text-rose-300 font-bold"
              }`}
              title={voiceEnabled ? "Mute audio" : "Unmute audio"}
            >
              {voiceEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>{voiceEnabled ? "Mute" : "Unmute"}</span>
            </button>

            <span className="mx-1 text-xs font-medium text-slate-400">
              {!voiceEnabled
                ? "Muted"
                : isSpeaking
                ? `Speaking (${speechRate}x)...`
                : isPaused
                ? "Paused"
                : "Ready"}
            </span>

            <div className="flex items-center gap-1 border-l border-white/10 pl-2">
              <span className="mr-1 text-xs font-medium text-slate-500">
                Speed:
              </span>
              {[1.0, 1.25, 1.5, 2.0].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => changeSpeedOnTheFly(rate)}
                  className={`rounded-md px-2 py-1 text-xs font-semibold transition cursor-pointer ${
                    speechRate === rate
                      ? "bg-cyan-400 text-slate-950"
                      : "bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex items-start gap-3 ${
                message.sender === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {message.sender === "coach" && (
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                  <Sparkles className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  message.sender === "user"
                    ? "bg-gradient-to-r from-cyan-400 to-sky-500 font-medium text-slate-950 shadow-[0_4px_20px_rgba(34,211,238,0.2)]"
                    : "border border-white/10 bg-slate-950/70 text-slate-100"
                }`}
              >
                <p className="whitespace-pre-wrap">{message.text}</p>
                {message.sender === "coach" && (
                  <div className="mt-2.5 flex items-center gap-2 border-t border-white/10 pt-2">
                    <button
                      type="button"
                      onClick={() => speakText(message.text, 0, speechRate)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 transition hover:text-cyan-300 cursor-pointer"
                      title="Listen to this message"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Listen</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center gap-3 border-t border-white/10 bg-slate-950/60 p-4 sm:flex-row">
          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isTranscribing}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
              isRecording
                ? "bg-rose-500 text-white animate-pulse"
                : "border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
            }`}
          >
            {isRecording ? (
              <Square className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4 text-cyan-400" />
            )}
            <span>{isRecording ? "Stop Recording" : "Speak Answer"}</span>
          </button>

          {isTranscribing && (
            <span className="whitespace-nowrap text-xs font-medium text-cyan-400 animate-pulse">
              Transcribing with Whisper...
            </span>
          )}

          <input
            type="text"
            placeholder="Ask something about your resume..."
            className="w-full flex-1 rounded-xl border border-white/10 bg-slate-900/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-500/20"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />

          <button
            onClick={handleSend}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.25)] transition hover:brightness-110 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            <span>Send</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default Chat;
