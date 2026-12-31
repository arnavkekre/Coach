import { useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import api from "../services/api";
import { supabase } from "../services/supabase";
import {
  History as HistoryIcon,
  Calendar,
  HelpCircle,
  Sparkles,
} from "lucide-react";

function History() {
  const auth = useAuth();
  const [interviews, setInterviews] = useState([]);
  const [selectedInterview, setSelectedInterview] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (auth.isLoading) return;
    fetchHistory();
  }, [auth.isLoading, auth.user]);

  const fetchHistory = async () => {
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

    try {
      const response = await api.get(`/history/${userId}`);
      setInterviews(response.data);
    } catch (error) {
      console.error(error);
      alert("Failed to load history");
    }
  };

  const openInterview = async (id) => {
    setLoading(true);
    try {
      const response = await api.get(`/history/details/${id}`);
      setSelectedInterview(response.data);
    } catch (error) {
      console.error(error);
    }
    setLoading(false);
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-8 flex items-center gap-3.5">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
          <HistoryIcon className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            Interview History
          </h1>
          <p className="text-sm text-slate-400">
            Review past mock interviews and AI feedback.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="h-fit rounded-2xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur-xl">
          <h2 className="mb-4 text-lg font-bold text-white">
            Previous Interviews
          </h2>

          {interviews.length === 0 && (
            <p className="text-sm text-slate-400">No interviews yet.</p>
          )}

          <div className="space-y-3">
            {interviews.map((item) => (
              <div
                key={item.id}
                onClick={() => openInterview(item.id)}
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  selectedInterview?.interview?.id === item.id
                    ? "border-cyan-400/60 bg-cyan-500/10 shadow-[0_0_20px_rgba(34,211,238,0.1)]"
                    : "border-white/10 bg-slate-950/60 hover:border-white/20 hover:bg-slate-950/90"
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-white">Interview</p>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      item.status === "completed"
                        ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                        : "border border-white/10 bg-white/5 text-slate-300"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
                  <HelpCircle className="h-3.5 w-3.5 text-slate-500" />
                  <span>Questions: {item.total_questions}</span>
                </div>

                {item.started_at && (
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="h-3 w-3" />
                    <span>
                      {new Date(item.started_at).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="md:col-span-2 rounded-2xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur-xl">
          {!selectedInterview && !loading && (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <HistoryIcon className="mb-3 h-10 w-10 text-slate-600" />
              <p className="text-sm text-slate-400">
                Select an interview to view details.
              </p>
            </div>
          )}

          {loading && (
            <div className="flex h-64 items-center justify-center">
              <p className="text-sm text-cyan-400 animate-pulse">Loading...</p>
            </div>
          )}

          {selectedInterview && !loading && (
            <div>
              <h2 className="mb-6 text-2xl font-bold text-white">
                Interview Review
              </h2>

              <div className="space-y-6">
                {selectedInterview.answers.map((item, index) => (
                  <div
                    key={index}
                    className="rounded-2xl border border-white/10 bg-slate-950/50 p-5"
                  >
                    <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-400">
                      Question {index + 1}
                    </h3>

                    <p className="mt-2 rounded-xl border border-white/10 bg-slate-900/80 p-3.5 text-sm leading-relaxed text-slate-100">
                      {item.question}
                    </p>

                    <h3 className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Your Answer
                    </h3>

                    <p className="mt-1.5 text-sm italic text-slate-300">
                      {item.answer}
                    </p>

                    <h3 className="mt-4 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>AI Feedback</span>
                    </h3>

                    <p className="mt-1.5 whitespace-pre-wrap rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-sm leading-relaxed text-slate-200">
                      {item.feedback}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default History;
