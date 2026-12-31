import { Link } from "react-router-dom";
import {
  FileText,
  MessageSquare,
  Mic,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Cpu,
  Zap,
  CheckCircle2,
} from "lucide-react";

const features = [
  {
    icon: FileText,
    title: "Resume Analysis",
    description:
      "Upload your resume and let Coach build a personalized vector knowledge base tailored to your projects and stack.",
    accent: "from-cyan-500/20 to-sky-500/5 border-cyan-500/20 text-cyan-400",
  },
  {
    icon: MessageSquare,
    title: "AI Resume Chat",
    description:
      "Ask questions about your projects, architecture decisions, and skills—and practice defending them like a real interview.",
    accent: "from-indigo-500/20 to-blue-500/5 border-indigo-500/20 text-indigo-400",
  },
  {
    icon: Mic,
    title: "Mock Interviews",
    description:
      "Experience adaptive voice-interactive mock interviews with real-time edge proctoring and instant actionable feedback.",
    accent: "from-emerald-500/20 to-teal-500/5 border-emerald-500/20 text-emerald-400",
  },
];

const steps = [
  {
    num: "01",
    title: "Sign In",
    desc: "Authenticate securely in seconds via SSO to save your interview history.",
  },
  {
    num: "02",
    title: "Upload Resume",
    desc: "Coach parses your PDF/DOCX and indexes your experience for RAG retrieval.",
  },
  {
    num: "03",
    title: "Practice",
    desc: "Chat with Coach or launch a proctored, voice-first mock interview.",
  },
  {
    num: "04",
    title: "Improve",
    desc: "Review detailed AI evaluations and integrity insights after every session.",
  },
];

function Home() {
  return (
    <div className="relative">
      <section className="mx-auto max-w-6xl px-6 pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="text-center">
          <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI-Powered Technical Interview Coach</span>
          </div>

          <div className="mx-auto mb-7 flex h-20 w-20 items-center justify-center rounded-2xl border border-white/10 bg-slate-900/90 p-1.5 shadow-[0_0_40px_rgba(34,211,238,0.22)]">
            <img
              src="/favicon.svg"
              alt="Coach"
              className="h-full w-full rounded-xl"
            />
          </div>

          <h1 className="mx-auto max-w-4xl bg-gradient-to-b from-white via-slate-100 to-slate-400 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent sm:text-6xl sm:leading-[1.1]">
            Ace Your Next Technical Interview
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
            Coach uses AI to analyze your resume, conduct personalized mock
            interviews, evaluate your answers, and help you improve with
            detailed feedback.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-[0_0_25px_rgba(34,211,238,0.35)] transition hover:brightness-110"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              to="/upload"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-slate-200 backdrop-blur-md transition hover:border-cyan-400/50 hover:bg-white/10"
            >
              <span>Upload Resume</span>
            </Link>
          </div>

          <div className="mx-auto mt-14 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-slate-900/50 px-4 py-2.5 text-xs font-medium text-slate-300 backdrop-blur-sm">
              <Zap className="h-4 w-4 text-cyan-400" />
              <span>Sub-second Groq + Whisper Voice</span>
            </div>
            <div className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-slate-900/50 px-4 py-2.5 text-xs font-medium text-slate-300 backdrop-blur-sm">
              <Cpu className="h-4 w-4 text-indigo-400" />
              <span>Resume-Grounded RAG Engine</span>
            </div>
            <div className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-slate-900/50 px-4 py-2.5 text-xs font-medium text-slate-300 backdrop-blur-sm">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Edge Computer Vision Proctoring</span>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-6 md:grid-cols-3">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="group relative rounded-2xl border border-white/10 bg-slate-900/60 p-8 backdrop-blur-md transition duration-300 hover:-translate-y-1 hover:border-cyan-400/40 hover:bg-slate-900/80 hover:shadow-[0_12px_40px_rgba(6,182,212,0.12)]"
              >
                <div
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-xl border bg-gradient-to-br ${feat.accent}`}
                >
                  <Icon className="h-6 w-6" />
                </div>

                <h2 className="mt-5 text-xl font-bold text-white">
                  {feat.title}
                </h2>

                <p className="mt-3 text-sm leading-relaxed text-slate-400">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-t border-white/10 bg-slate-950/60 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">
              Workflow
            </span>
            <h2 className="mt-2 text-3xl font-bold text-white sm:text-4xl">
              How It Works
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-4">
            {steps.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-white/10 bg-slate-900/50 p-6 transition hover:border-white/20"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-cyan-400">
                    {step.num}
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-slate-600" />
                </div>

                <h3 className="mt-4 text-lg font-semibold text-white">
                  {step.title}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 py-8 text-center text-xs text-slate-500">
        <p>
          Coach AI · <span className="text-slate-400">coachinterview.tech</span> ·
          Adaptive Resume RAG &amp; Edge Proctoring
        </p>
      </footer>
    </div>
  );
}

export default Home;
