import { useState } from "react";
import { useTheme } from "./theme";

type Mode = "signin" | "signup";

export function AuthPage(props: {
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, name: string, password: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { theme, toggleTheme } = useTheme();

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "signin") {
        await props.signIn(email, password);
      } else {
        await props.signUp(email, name, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main>
      <nav className="nav">
        <a className="brand" href="#">
          <span className="logomark" aria-hidden="true">🍳</span>
          RecipeRush
        </a>
        <div className="nav-side">
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            <span aria-hidden="true">{theme === "dark" ? "☀️" : "🌙"}</span>
          </button>
        </div>
      </nav>

      <section className="page-band">
        <div className="form-inner" style={{ textAlign: "center" }}>
          <h1 className="display-heading">
            {mode === "signin" ? (
              <>
                <span className="tone">Welcome back</span> to the kitchen
              </>
            ) : (
              <>
                <span className="tone">Join</span> the RecipeRush table
              </>
            )}
          </h1>
          <p className="hero-sub">
            Sign in to search recipes and share dishes of your own.
          </p>

          <div className="soft-card" style={{ marginTop: 32, textAlign: "left" }}>
            <span className="card-tab">Kitchen access</span>
            <div className="form-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                className={mode === "signin" ? "active" : ""}
                onClick={() => switchMode("signin")}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                className={mode === "signup" ? "active" : ""}
                onClick={() => switchMode("signup")}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="form-card">
              {mode === "signup" && (
                <label className="field">
                  <span>Name</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Jordan Peters"
                    autoComplete="name"
                    required
                  />
                </label>
              )}

              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </label>

              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signup" ? "At least 6 characters" : "Your password"}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  minLength={mode === "signup" ? 6 : undefined}
                  required
                />
              </label>

              {error !== null && <p className="form-error">{error}</p>}

              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? "Please wait…" : mode === "signin" ? "Sign In" : "Create Account"}
                {!busy && <span className="arrow" aria-hidden="true">→</span>}
              </button>
            </form>
          </div>

          <p className="meta-note" style={{ marginTop: 24 }}>
            Discover recipes · Filter by category · Share your own dishes
          </p>
        </div>
      </section>
    </main>
  );
}