import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";

export function SavedPage(props: { token: string; onBack: () => void }) {
  const saved = useQuery(api.userData.listSavedRecipes, { token: props.token });
  const unsaveRecipe = useMutation(api.userData.unsaveRecipe);

  const entries = saved === undefined ? undefined : "error" in saved ? [] : saved.entries;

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

      <div className="section-inner">
        <header className="page-header">
          <p className="eyebrow">Your Recipe Box</p>
          <h1 className="display-heading">
            Saved <span className="tone">recipes</span>
          </h1>
          <p className="hero-sub">
            Every dish you've ♥ saved, in one place. Remove anything that has
            lost its charm — saving never changes the recipe itself.
          </p>
        </header>

        {saved === undefined && <p className="empty-note">Setting the table…</p>}

        {entries !== undefined && entries.length === 0 && (
          <div className="empty-state">
            <h3>Your recipe box is empty</h3>
            <p>
              Tap the ♥ on any recipe card — or the Save button on a recipe —
              and it will wait for you right here.
            </p>
            <button type="button" className="btn btn-primary" onClick={props.onBack}>
              Find something to save
            </button>
          </div>
        )}

        {entries !== undefined && entries.length > 0 && (
          <>
            <p className="meta-note" aria-live="polite">
              {entries.length} {entries.length === 1 ? "recipe" : "recipes"} saved
            </p>
            <div className="recipe-grid">
              {entries.map((entry) => (
                <div key={entry.savedId} className="recipe-card">
                  <a
                    className="recipe-tile-link"
                    href={`#/recipe/${entry.recipe._id}`}
                    aria-label={`Open ${entry.recipe.title}`}
                  >
                    <span className="recipe-tile" aria-hidden="true">
                      <span className="badge">Saved</span>
                    </span>
                  </a>
                  <a className="recipe-title-link" href={`#/recipe/${entry.recipe._id}`}>
                    <span className="recipe-title">{entry.recipe.title}</span>
                  </a>
                  <span className="recipe-meta">
                    <span>
                      {entry.recipe.authorName !== undefined
                        ? `by ${entry.recipe.authorName} · `
                        : ""}
                    </span>
                    {entry.recipe.prepMinutes + entry.recipe.cookMinutes} minutes ·{" "}
                    {entry.recipe.difficulty}
                  </span>
                  <span className="saved-actions">
                    <a className="text-link" href={`#/recipe/${entry.recipe._id}`}>
                      View recipe <span className="arrow" aria-hidden="true">→</span>
                    </a>
                    <button
                      type="button"
                      className="remove-link"
                      onClick={() =>
                        void unsaveRecipe({ token: props.token, recipeId: entry.recipe._id })
                      }
                    >
                      Remove
                    </button>
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}