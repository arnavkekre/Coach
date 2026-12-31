import { useState } from "react";
import { useAuth } from "react-oidc-context";
import api from "../services/api";
import { supabase } from "../services/supabase";
import { MessageSquareHeart, CheckCircle2, Send } from "lucide-react";

function Feedback() {
  const auth = useAuth();
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const submitFeedback = async () => {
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

    await api.post("/feedback", {
      user_id: userId,
      message: message,
    });

    setSubmitted(true);
    setMessage("");
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4.5rem)] max-w-2xl items-center justify-center px-6 py-12">
      <div className="w-full rounded-2xl border border-white/10 bg-slate-900/70 p-8 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
            <MessageSquareHeart className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Feedback</h1>
            <p className="text-sm text-slate-400">
              Help us improve Coach.
            </p>
          </div>
        </div>

        {submitted ? (
          <div className="mt-8 flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span className="font-semibold">Thanks for your feedback!</span>
          </div>
        ) : (
          <div className="mt-6">
            <textarea
              className="w-full rounded-xl border border-white/10 bg-slate-950/70 p-4 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-500/20"
              rows="5"
              placeholder="Write your feedback..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />

            <button
              onClick={submitFeedback}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-6 py-2.5 text-sm font-bold text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.25)] transition hover:brightness-110 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>Submit</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default Feedback;
