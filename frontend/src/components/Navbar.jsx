import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "react-oidc-context";
import { cognitoSignOut } from "../services/cognitoAuth";

function Navbar() {
  const auth = useAuth();
  const profile = auth.user?.profile;
  const emailPrefix = profile?.email ? profile.email.split("@")[0] : "User";
  const resolvedUsername =
    profile?.preferred_username || profile?.name || profile?.given_name || emailPrefix;

  const [username, setUsername] = useState(resolvedUsername);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile?.preferred_username || "");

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

  return (
    <nav className="bg-slate-900 text-white shadow-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
                <Link
          to="/"
          className="flex items-center gap-2.5 text-2xl font-bold text-cyan-400"
        >
          <img
            src="/favicon.svg"
            alt="Coach logo"
            className="h-8 w-8 rounded-lg"
          />
          <span>Coach</span>
        </Link>

        <div className="flex items-center gap-6">
          <Link to="/" className="transition hover:text-cyan-400">
            Home
          </Link>

          {auth.isAuthenticated ? (
            <>
              <Link to="/upload" className="transition hover:text-cyan-400">
                Upload Resume
              </Link>

              <Link to="/chat" className="transition hover:text-cyan-400">
                Chat
              </Link>

              <Link to="/interview" className="transition hover:text-cyan-400">
                Interview
              </Link>

              <Link to="/history" className="transition hover:text-cyan-400">
                History
              </Link>

              <Link to="/feedback" className="transition hover:text-cyan-400">
                Feedback
              </Link>

              {editing ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSaveUsername()}
                    placeholder="Enter username"
                    className="w-32 rounded bg-slate-800 px-2 py-1 text-sm text-white outline-none ring-1 ring-cyan-500"
                  />
                  <button
                    onClick={handleSaveUsername}
                    className="text-xs font-semibold text-cyan-400 hover:text-cyan-300"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => setEditing(false)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setEditing(true)}
                  title="Click to change username"
                  className="text-sm font-medium text-slate-300 transition hover:text-cyan-400"
                >
                  @{username}
                </button>
              )}

              <button
                onClick={() => cognitoSignOut(auth)}
                className="transition hover:text-red-400"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => auth.signinRedirect()}
                className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-900 transition hover:bg-cyan-400"
              >
                Sign In
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
