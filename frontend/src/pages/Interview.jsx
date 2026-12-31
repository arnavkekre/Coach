import { useState, useRef, useEffect } from "react";
import { useAuth } from "react-oidc-context";
import api from "../services/api";
import { supabase } from "../services/supabase";
import { initFaceLandmarker, analyzeFrame } from "../services/proctoringService";
import {
  Mic,
  Square,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Flag,
  Sparkles,
  CheckCircle2,
  Video,
  Send,
} from "lucide-react";

function Interview() {
  const auth = useAuth();
  const [interviewId, setInterviewId] = useState(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [finished, setFinished] = useState(false);
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [proctorStatus, setProctorStatus] = useState("OK");
  const [proctorWarning, setProctorWarning] = useState(null);
  const [violationCount, setViolationCount] = useState(0);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const videoRef = useRef(null);

  const currentTextRef = useRef("");
  const charIndexRef = useRef(0);
  const speechRateRef = useRef(1.0);
  const voiceEnabledRef = useRef(true);
  const isCancelledInternallyRef = useRef(false);
  const activeUtteranceRef = useRef(null);
  const speechStartTimeRef = useRef(null);
  const hasBoundaryFiredRef = useRef(false);
  const lastStrikeTimeRef = useRef(0);

  const isRecordingRef = useRef(false);
  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Camera access denied or error:", err);
      alert("Please allow camera access to continue the interview.");
    }
  };

  const stopWebcam = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject;
      const tracks = stream.getTracks();
      tracks.forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
  };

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
      if (isCancelledInternallyRef.current) return;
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
      if (response.data.text) {
        setAnswer((prev) => (prev ? `${prev} ${response.data.text}` : response.data.text));
      }
    } catch (err) {
      console.error("Transcription error:", err);
      alert("Failed to transcribe the audio.");
    } finally {
      setIsTranscribing(false);
    }
  };

  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (started && !finished) {
      startWebcam();
    }
  }, [started, finished]);

  useEffect(() => {
    if (!started || finished) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleEndInterview("Time is up! Your interview has concluded.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [started, finished, interviewId]);

  useEffect(() => {
    if (!started || finished) return;

    let isSubscribed = true;
    let proctorInterval = null;

    initFaceLandmarker().then(() => {
      if (!isSubscribed) return;

      proctorInterval = setInterval(() => {
        if (videoRef.current) {
          const analysis = analyzeFrame(videoRef.current, isRecordingRef.current);
          setProctorStatus(analysis.status);
          setProctorWarning(analysis.warning);

          if (analysis.status === "VIOLATION" || analysis.status === "WARNING") {
            const now = Date.now();
            if (now - lastStrikeTimeRef.current > 4000) {
              setViolationCount((prev) => prev + 1);
              lastStrikeTimeRef.current = now;
            }
          }
        }
      }, 600);
    });

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setProctorStatus("VIOLATION");
        setProctorWarning("Tab switched! Please return to the interview.");
        setViolationCount((prev) => prev + 1);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isSubscribed = false;
      if (proctorInterval) clearInterval(proctorInterval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [started, finished]);

  const handleEndInterview = async (customMessage) => {
    if (!interviewId || finished) return;

    try {
      setLoading(true);
      stopSpeaking();

      const isTerminated = violationCount >= 5;
      const calculatedIntegrity = isTerminated
        ? 0
        : Math.max(0, 100 - violationCount * 10);

      await api.post("/interview/end", {
        interview_id: interviewId,
        violation_count: violationCount,
        integrity_score: calculatedIntegrity,
      });

      setFinished(true);
      stopWebcam();

      const closingSpeech =
        customMessage ||
        "Interview concluded. Your full evaluation report is now available.";
      speakText(closingSpeech);
    } catch (err) {
      console.error("Error ending interview:", err);
      alert("Could not end interview.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (started && !finished && violationCount >= 5) {
      handleEndInterview(
        "Interview terminated due to excessive proctoring violations. Your session has been flagged for review."
      );
    }
  }, [violationCount, started, finished]);

  const startInterview = async () => {
    try {
      setLoading(true);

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

      const response = await api.post("/interview/start", {
        user_id: userId,
      });

      setInterviewId(response.data.interview_id);
      setQuestion(response.data.question);
      setQuestionNumber(response.data.question_number || 1);
      speakText(response.data.question);
      setStarted(true);
    } catch (error) {
      console.error(error);
      alert("Could not start interview");
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async () => {
    if (!answer.trim()) return;

    try {
      setLoading(true);

      const response = await api.post("/interview/answer", {
        interview_id: interviewId,
        answer: answer,
      });

      setFeedback(response.data.feedback);
      setAnswer("");

      if (response.data.finished) {
        const fullspeech = `Feedback: ${response.data.feedback}. Congratulations, you have completed the interview!`;
        handleEndInterview(fullspeech);
      } else {
        setQuestion(response.data.question);
        if (response.data.question_number) {
          setQuestionNumber(response.data.question_number);
        } else {
          setQuestionNumber((prev) => prev + 1);
        }
        const fullspeech = `Feedback: ${response.data.feedback}. Next question: ${response.data.question}`;
        speakText(fullspeech);
      }
    } catch (error) {
      console.error(error);
      alert("Something went wrong submitting answer");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      {!started && (
        <div className="mx-auto max-w-3xl rounded-2xl border border-white/10 bg-slate-900/70 p-8 shadow-2xl backdrop-blur-xl sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Adaptive AI Interview Studio</span>
          </div>

          <h1 className="mt-4 text-3xl font-bold text-white sm:text-4xl">
            AI Interview Coach
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400 sm:text-base">
            Practice technical interviews based on your resume with real-time
            voice transcription and edge computer-vision proctoring.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
              <Mic className="h-5 w-5 text-cyan-400" />
              <p className="mt-2 text-sm font-semibold text-white">
                Voice + Text
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Speak naturally with Whisper transcription and adjustable TTS playback.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
              <Video className="h-5 w-5 text-emerald-400" />
              <p className="mt-2 text-sm font-semibold text-white">
                Edge Proctoring
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Local MediaPipe gaze, head-pose &amp; tab-focus monitoring.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
              <Clock className="h-5 w-5 text-indigo-400" />
              <p className="mt-2 text-sm font-semibold text-white">
                25-Min Session
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Adaptive follow-up questions with instant scoring &amp; feedback.
              </p>
            </div>
          </div>

          <button
            onClick={startInterview}
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-7 py-3.5 text-sm font-bold text-slate-950 shadow-[0_0_25px_rgba(34,211,238,0.3)] transition hover:brightness-110 cursor-pointer"
          >
            <Play className="h-4 w-4" />
            <span>{loading ? "Starting..." : "Start Interview"}</span>
          </button>
        </div>
      )}

      {started && !finished && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-5 backdrop-blur-xl">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  Adaptive Interview Mode
                </span>
                <h3 className="mt-1.5 text-xl font-bold text-white">
                  Question #{questionNumber}
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 font-mono text-sm font-bold ${
                    timeLeft < 300
                      ? "border-rose-500/40 bg-rose-500/15 text-rose-300 animate-pulse"
                      : "border-white/10 bg-slate-950/70 text-slate-200"
                  }`}
                >
                  <Clock className="h-4 w-4 text-cyan-400" />
                  <span>
                    {Math.floor(timeLeft / 60)}:
                    {(timeLeft % 60).toString().padStart(2, "0")}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleEndInterview()}
                  disabled={questionNumber <= 3 || loading}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    questionNumber > 3
                      ? "bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                      : "border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed"
                  }`}
                  title={
                    questionNumber <= 3
                      ? "Answer at least 3 questions to generate evaluation"
                      : "Finish interview now"
                  }
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>
                    {questionNumber <= 3
                      ? `Answer ${4 - questionNumber} more to finish`
                      : "Finish & View Report"}
                  </span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur-xl">
              <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                Question
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-100">
                {question}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    disabled={!isSpeaking && !isPaused}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      isSpeaking || isPaused
                        ? "border border-rose-500/30 bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                        : "bg-white/5 text-slate-500 cursor-not-allowed"
                    }`}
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
                  >
                    {voiceEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                    <span>{voiceEnabled ? "Mute" : "Unmute"}</span>
                  </button>

                  <span className="ml-1 text-xs font-medium text-slate-400">
                    {!voiceEnabled
                      ? "Muted"
                      : isSpeaking
                      ? `Speaking (${speechRate}x)...`
                      : isPaused
                      ? "Paused"
                      : "Ready"}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  <span className="mr-1 font-medium text-slate-500">Speed:</span>
                  {[1.0, 1.25, 1.5, 2.0].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => changeSpeedOnTheFly(rate)}
                      className={`rounded-md px-2.5 py-1 font-semibold transition cursor-pointer ${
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

            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur-xl">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={loading || isTranscribing}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                    isRecording
                      ? "bg-rose-500 text-white animate-pulse"
                      : "border border-white/15 bg-white/5 text-slate-100 hover:bg-white/10"
                  }`}
                >
                  {isRecording ? (
                    <Square className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4 text-cyan-400" />
                  )}
                  <span>
                    {isRecording ? "Stop Recording" : "Speak Answer"}
                  </span>
                </button>

                {isTranscribing && (
                  <span className="text-xs font-medium text-cyan-400 animate-pulse">
                    Transcribing your answer with Whisper...
                  </span>
                )}
              </div>

              <textarea
                className="w-full rounded-xl border border-white/10 bg-slate-950/70 p-4 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-500/20"
                rows="5"
                placeholder="Speak or type your answer..."
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
              />

              <button
                onClick={submitAnswer}
                disabled={loading}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 px-6 py-2.5 text-sm font-bold text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.25)] transition hover:brightness-110 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span>{loading ? "Evaluating..." : "Submit Answer"}</span>
              </button>
            </div>

            {feedback && (
              <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-6">
                <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
                  Feedback
                </h2>
                <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-100">
                  {feedback}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-white/10 bg-slate-900/70 p-5 backdrop-blur-xl">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Proctoring HUD
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/20 px-2.5 py-0.5 text-[10px] font-bold text-rose-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse" />
                  LIVE
                </span>
              </div>

              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-white/15 bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />

                <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold shadow backdrop-blur-md ${
                      proctorStatus === "OK"
                        ? "bg-emerald-500/85 text-slate-950"
                        : proctorStatus === "WARNING"
                        ? "bg-amber-400/90 text-slate-950 animate-pulse"
                        : "bg-rose-600/90 text-white animate-pulse"
                    }`}
                  >
                    {proctorStatus === "OK"
                      ? "Attentive"
                      : proctorStatus === "WARNING"
                      ? "Looking Away"
                      : "Flagged"}
                  </span>
                </div>

                {violationCount > 0 && (
                  <div className="absolute right-2.5 top-2.5 rounded-md border border-rose-500/40 bg-slate-950/85 px-2 py-0.5 text-[10px] font-semibold text-rose-300 backdrop-blur-md">
                    Flags: {violationCount}
                  </div>
                )}

                {proctorWarning && (
                  <div className="absolute inset-x-0 bottom-0 bg-rose-700/90 px-3 py-1.5 text-center text-xs font-semibold text-white backdrop-blur-md">
                    {proctorWarning}
                  </div>
                )}
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Computer vision runs 100% locally in your browser—no video
                frames leave your device.
              </p>
            </div>
          </div>
        </div>
      )}

      {finished && (
        <div
          className={`mx-auto mt-8 max-w-2xl rounded-2xl border p-8 text-center backdrop-blur-xl ${
            violationCount >= 5
              ? "border-rose-500/30 bg-rose-500/10"
              : "border-emerald-500/30 bg-emerald-500/10"
          }`}
        >
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-slate-900/80">
            {violationCount >= 5 ? (
              <ShieldAlert className="h-7 w-7 text-rose-400" />
            ) : (
              <CheckCircle2 className="h-7 w-7 text-emerald-400" />
            )}
          </div>

          <h2
            className={`text-2xl font-bold ${
              violationCount >= 5 ? "text-rose-300" : "text-emerald-300"
            }`}
          >
            {violationCount >= 5
              ? "Interview Terminated for Security Violations"
              : "Interview Completed!"}
          </h2>

          <p className="mt-2 text-sm text-slate-300">
            {violationCount >= 5
              ? "Session was automatically disqualified due to repeated proctoring violations. Integrity Score: 0%."
              : "Your answers and proctoring telemetry have been safely recorded."}
          </p>

          <a
            href="/history"
            className={`mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-slate-950 transition ${
              violationCount >= 5
                ? "bg-rose-400 hover:bg-rose-300"
                : "bg-emerald-400 hover:bg-emerald-300"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>
              {violationCount >= 5
                ? "View Incident Report in History"
                : "View Detailed Evaluation & Proctoring Score"}
            </span>
          </a>
        </div>
      )}
    </div>
  );
}

export default Interview;
