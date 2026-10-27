import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import { DIETARY_TAG_META } from "./dietary";

export function PreferencesPage(props: {
  token: string;
  preferences: string[];
  onBack: () => void;
}) {
  const [selected, setSelected] = useState<string[]>(props.preferences);
  const [savedNote, setSavedNote] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const updateDietaryPreferences = useMutation(api.userData.updateDietaryPreferences);

  const toggle = (tag: string) => {
    setSavedNote(false);
    setSelected((current) =>
      current.includes(tag) ? current.filter((other) => other !== tag) : [...current, tag],
    );
  };

  const handleSave = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await updateDietaryPreferences({ token: props.token, tags: selected });
    setBusy(false);
    if ("error" in result) {
      setError(result.error ?? "Something went wrong. Please try again.");
      return;
    }
    setSavedNote(true);
  };

  return (
    <main>
      <nav className="nav">
        <button type="button" className="nav-link" onClick={props.onBack}>
          <span aria-hidden="true">← </span>Back to results
        </button>
        <a className="brand" href="#">
          RecipeRush
        </a>
        <span />
      </nav>

      <section className="page-band">
        <div className="form-inner form-card soft-card" style={{ position: "relative" }}>
          <span className="card-tab">Dietary preferences</span>
          <h1 className="display-heading">
            Cooking for <span className="tone">your body</span>
          </h1>
          <p className="hero-sub">
            Pick any of the tags below and they're saved to your profile.
            From then on, Home and ingredient search only show dishes that
            fit — no extra buttons to press.
          </p>

          <p className="field-label" id="diet-tags-label">
            What should RecipeRush keep off your plate?
          </p>
          <div className="pref-grid" role="group" aria-labelledby="diet-tags-label">
            {DIETARY_TAG_META.map((meta) => {
              const picked = selected.includes(meta.tag);
              return (
                <button
                  key={meta.tag}
                  type="button"
                  role="checkbox"
                  aria-checked={picked}
                  className={picked ? "pref-chip picked" : "pref-chip"}
                  onClick={() => toggle(meta.tag)}
                  aria-describedby={`pref-blurb-${meta.tag.replace(/\W+/g, "-")}`}
                >
                  <span className="pref-emoji" aria-hidden="true">{meta.emoji}</span>
                  <span className="pref-tag">{meta.tag}</span>
                  <span
                    className="pref-blurb"
                    id={`pref-blurb-${meta.tag.replace(/\W+/g, "-")}`}
                  >
                    {meta.blurb}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="meta-note prefs-hint">
            {selected.length === 0
              ? "No preferences set — you'll see every recipe in the box."
              : `Home will hide dishes that don't fit: ${selected.join(", ")}.`}
          </p>

          {error !== null && <p className="form-error">{error}</p>}
          {savedNote && (
            <p className="saved-note" role="status">
              Saved ✓ Your preferences now filter Home and pantry search automatically.
            </p>
          )}

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleSave()}
            disabled={busy}
          >
            {busy ? "Pinning the note…" : "Save preferences to my profile"}
          </button>
        </div>
      </section>
    </main>
  );
}