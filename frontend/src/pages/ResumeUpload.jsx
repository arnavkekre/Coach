import { useState, useRef } from "react";
import { useAuth } from "react-oidc-context";
import { supabase } from "../services/supabase";
import api from "../services/api";
import {
  FileUp,
  FileText,
  Eye,
  Pencil,
  Trash2,
  UploadCloud,
} from "lucide-react";

function ResumeUpload() {
  const auth = useAuth();
  const [file, setFile] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  const uploadResume = async () => {
    if (!file) {
      alert("Choose a file first");
      return;
    }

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

    const formData = new FormData();
    formData.append("resume", file);
    formData.append("user_id", userId);
    try {
      const response = await api.post("/upload-resume", formData);
      console.log("Upload successful!");
      console.log(response.data);
      alert("Upload Successful");
    } catch (error) {
      console.error(error.response?.data || error);
    }
  };

  const viewResume = () => {
    if (!file) {
      alert("Choose a file first");
      return;
    }
    const fileurl = URL.createObjectURL(file);
    window.open(fileurl, "_blank");
  };

  const editResume = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const deleteResume = () => {
    setFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-8 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
            <FileUp className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white sm:text-3xl">
              Resume Upload
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Upload your resume so Coach can analyze it and personalize interview
              questions.
            </p>
          </div>
        </div>

        <label className="mt-8 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-white/15 bg-slate-950/60 p-10 text-center transition hover:border-cyan-400/50 hover:bg-slate-950/80">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-400">
            <UploadCloud className="h-7 w-7" />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx"
            onChange={handleFileChange}
            className="mb-4 text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-cyan-500/15 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-cyan-300 hover:file:bg-cyan-500/25 cursor-pointer"
          />

          <p className="text-sm text-slate-400">
            Supported formats:
            <span className="font-semibold text-slate-200"> PDF (.pdf)</span>,
            <span className="font-semibold text-slate-200"> DOC (.doc)</span>,
            <span className="font-semibold text-slate-200"> DOCX (.docx)</span>
          </p>

          <p className="mt-2 text-xs font-medium text-rose-400/90">
            Maximum file size: 5 MB
          </p>
        </label>

        {file && (
          <div className="mt-8 rounded-2xl border border-white/10 bg-slate-950/70 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Selected Resume
                  </h2>
                  <p className="mt-0.5 font-medium text-white">{file.name}</p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={viewResume}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/15 px-4 py-2 text-sm font-semibold text-sky-300 transition hover:bg-sky-500/25 cursor-pointer"
              >
                <Eye className="h-4 w-4" />
                <span>View Resume</span>
              </button>

              <button
                onClick={editResume}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10 cursor-pointer"
              >
                <Pencil className="h-4 w-4" />
                <span>Edit Resume</span>
              </button>

              <button
                onClick={deleteResume}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/25 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                <span>Remove</span>
              </button>

              <button
                onClick={uploadResume}
                className="ml-auto inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-2 text-sm font-bold text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.25)] transition hover:brightness-110 cursor-pointer"
              >
                <UploadCloud className="h-4 w-4" />
                <span>Upload Resume</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ResumeUpload;
