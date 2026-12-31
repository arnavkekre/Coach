import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "react-oidc-context";
import { cognitoSignOut } from "../services/cognitoAuth";
import { Menu, X, LogOut, Check } from "lucide-react";

function Navbar() {
  const auth = useAuth();
  const location = useLocation();
  const profile = auth.user?.profile;
  const emailPrefix = profile?.email ? profile.email.split("@")[0] : "User";
  const resolvedUsername =
    profile?.preferred_username || profile?.name || profile?.given_name || emailPrefix;

  const [username, setUsername] = useState(resolvedUsername);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile?.preferred_username || "");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setUsername(resolvedUsername);
    setDraft(profile?.preferred_username || "");
  }, [resolvedUsername, profile?.preferred_username]);

  const handleSaveUsername = async () => {
    const clean = draft.trim();
    if (!clean || !auth.user?.access_token) return;
    try {
      const res = await fetch("https://cognito-idp.ap-south-1.amazonaws.com/", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-amz-json-1.1",
          "X-Amz-Target": "AWSCognitoIdentityProviderService.UpdateUserAttributes",
        },
        body: JSON.stringify({
          AccessToken: auth.user.access_token,
          UserAttributes: [{ Name: "preferred_username", Value: clean }],
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setUsername(clean);
      setEditing(false);
    } catch (err) {
      console.error("Failed to update username:", err);
      alert("Could not update username. Please log out and log back in.");
    }
  };

  const navLinkClass = (path) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition ${
      location.pathname === path
        ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
        : "text-slate-300 hover:text-white hover:bg-white/5"
    }`;

  return (
    <nav className="sticky top-0 z-50 border-b border-white/10 bg-[#060b14]/80 text-white backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
        <Link
          to="/"
          className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-white"
        >
          <img
            src="/favicon.svg"
            alt="Coach logo"
            className="h-8 w-8 rounded-lg shadow-[0_0_16px_rgba(34,211,238,0.25)]"
          />
          <span>Coach</span>
          <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            AI
          </span>
        </Link>

        <div className="hidden items-center gap-1.5 md:flex">
          <Link to="/" className={navLinkClass("/")}>
            Home
          </Link>

          {auth.isAuthenticated ? (
            <>
              <Link to="/upload" className={navLinkClass("/upload")}>
                Upload Resume
              </Link>

              <Link to="/chat" className={navLinkClass("/chat")}>
                Chat
              </Link>

              <Link to="/interview" className={navLinkClass("/interview")}>
                Interview
              </Link>

              <Link to="/history" className={navLinkClass("/history")}>
                History
              </Link>

              <Link to="/feedback" className={navLinkClass("/feedback")}>
                Feedback
              </Link>

              <div className="ml-3 flex items-center gap-2.5 border-l border-white/10 pl-4">
                {editing ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSaveUsername()}
                      placeholder="Enter username"
                      className="w-32 rounded-lg border border-cyan-500/50 bg-slate-900 px-2.5 py-1 text-xs text-white outline-none focus:ring-2 focus:ring-cyan-500/40"
                    />
                    <button
                      onClick={handleSaveUsername}
                      className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/30"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Save
                    </button>
                    <button
                      onClick={() => setEditing(false)}
                      className="px-1.5 py-1 text-xs text-slate-400 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setEditing(true)}
                    title="Click to change username"
                    className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300 transition hover:border-cyan-400/40 hover:text-cyan-300"
                  >
                    @{username}
                  </button>
                )}

                <button
                  onClick={() => cognitoSignOut(auth)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            </>
          ) : (
            <button
              onClick={() => auth.signinRedirect()}
              className="ml-3 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.25)] transition hover:brightness-110 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300 hover:text-white md:hidden"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#060b14]/95 px-6 py-4 space-y-2 md:hidden">
          <Link to="/" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass("/")}`}>
            Home
          </Link>
          {auth.isAuthenticated ? (
            <>
              <Link to="/upload" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass("/upload")}`}>
                Upload Resume
              </Link>
              <Link to="/chat" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass("/chat")}`}>
                Chat
              </Link>
              <Link to="/interview" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass("/interview")}`}>
                Interview
              </Link>
              <Link to="/history" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass("/history")}`}>
                History
              </Link>
              <Link to="/feedback" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass("/feedback")}`}>
                Feedback
              </Link>
              <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                <span className="text-xs text-slate-400">@{username}</span>
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    cognitoSignOut(auth);
                  }}
                  className="text-xs font-semibold text-rose-400"
                >
                  Logout
                </button>
              </div>
            </>
          ) : (
            <button
              onClick={() => auth.signinRedirect()}
              className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950"
            >
              Sign In
            </button>
          )}
        </div>
      )}
    </nav>
  );
}

export default Navbar;
