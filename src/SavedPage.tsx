import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";

// ============================================================
// SAVED RECIPES PAGE
// Displays all recipes saved by the current user.
// Users can view their saved recipes or remove them from
// their recipe box without deleting the original recipes.
// ============================================================

export function SavedPage(props: { token: string; onBack: () => void }) {

  // ============================================================
  // SAVED RECIPES DATA
  // Retrieves the user's saved recipes from Convex and prepares
  // the mutation used to remove recipes from the saved list.
  // ============================================================

  // Retrieves all recipes saved by the logged-in user.
  const saved = useQuery(api.userData.listSavedRecipes, {
    token: props.token,
  });

  // Provides the mutation for removing a recipe from the saved list.
  const unsaveRecipe = useMutation(api.userData.unsaveRecipe);

  // Extracts the saved recipe entries.
  // If the query is loading, entries remains undefined.
  // If an error is returned, an empty list is used.
  const entries =
    saved === undefined ? undefined : "error" in saved ? [] : saved.entries;

  // ============================================================
  // PAGE LAYOUT
  // ============================================================

  return (
    <main>

      {/* Navigation bar with a button to return to the previous page. */}
      <nav className="nav">
        <button
          type="button"
          className="nav-link"
          onClick={props.onBack}
        >
          <span aria-hidden="true">← </span>
          Back to results
        </button>

        {/* RecipeRush brand links back to the home page. */}
        <a className="brand" href="#">
          RecipeRush
        </a>

        <span />
      </nav>

      <div className="section-inner">

        {/* ======================================================
            PAGE INTRODUCTION
            Displays the heading and description for the
            user's saved recipe collection.
            ====================================================== */}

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

        {/* ======================================================
            LOADING STATE
            Displays a message while saved recipes are being
            retrieved from Convex.
            ====================================================== */}

        {saved === undefined && (
          <p className="empty-note">Setting the table…</p>
        )}

        {/* ======================================================
            EMPTY STATE
            Appears when the user has no saved recipes.
            Provides a button to return and find recipes.
            ====================================================== */}

        {entries !== undefined && entries.length === 0 && (
          <div className="empty-state">
            <h3>Your recipe box is empty</h3>

            <p>
              Tap the ♥ on any recipe card — or the Save button on a recipe —
              and it will wait for you right here.
            </p>

            <button
              type="button"
              className="btn btn-primary"
              onClick={props.onBack}
            >
              Find something to save
            </button>
          </div>
        )}

        {/* ======================================================
            SAVED RECIPE RESULTS
            Displays the number of saved recipes and creates
            a recipe card for each saved entry.
            ====================================================== */}

        {entries !== undefined && entries.length > 0 && (
          <>
            {/* Displays the total number of saved recipes. */}
            <p className="meta-note" aria-live="polite">
              {entries.length}{" "}
              {entries.length === 1 ? "recipe" : "recipes"} saved
            </p>

            {/* Grid containing the user's saved recipe cards. */}
            <div className="recipe-grid">
              {entries.map((entry) => (
                <div key={entry.savedId} className="recipe-card">

                  {/* ==================================================
                      RECIPE IMAGE
                      Clicking the image opens the recipe detail page.
                      If no image is available, the recipe emoji appears.
                      ================================================== */}

                  <a
                    className="recipe-tile-link"
                    href={`#/recipe/${entry.recipe._id}`}
                    aria-label={`Open ${entry.recipe.title}`}
                  >
                    <span className="recipe-tile">

                      {/* Badge showing that this recipe is saved. */}
                      <span className="badge">Saved</span>

                      {/* Displays the recipe photo or fallback emoji. */}
                      {entry.recipe.imageUrl ? (
                        <img
                          src={entry.recipe.imageUrl}
                          alt={entry.recipe.title}
                          className="recipe-image"
                          loading="lazy"
                        />
                      ) : (
                        <span
                          className="recipe-image-placeholder"
                          aria-hidden="true"
                        >
                          {entry.recipe.emoji}
                        </span>
                      )}
                    </span>
                  </a>

                  {/* ==================================================
                      RECIPE TITLE
                      Clicking the title opens the full recipe.
                      ================================================== */}

                  <a
                    className="recipe-title-link"
                    href={`#/recipe/${entry.recipe._id}`}
                  >
                    <span className="recipe-title">
                      {entry.recipe.title}
                    </span>
                  </a>

                  {/* ==================================================
                      RECIPE INFORMATION
                      Displays the recipe author (if available),
                      total preparation and cooking time, and difficulty.
                      ================================================== */}

                  <span className="recipe-meta">
                    <span>
                      {entry.recipe.authorName !== undefined
                        ? `by ${entry.recipe.authorName} · `
                        : ""}
                    </span>

                    {entry.recipe.prepMinutes + entry.recipe.cookMinutes} minutes ·{" "}
                    {entry.recipe.difficulty}
                  </span>

                  {/* ==================================================
                      SAVED RECIPE ACTIONS
                      Provides links to view the recipe and a button
                      to remove it from the user's saved collection.
                      ================================================== */}

                  <span className="saved-actions">

                    {/* Opens the full recipe detail page. */}
                    <a
                      className="text-link"
                      href={`#/recipe/${entry.recipe._id}`}
                    >
                      View recipe{" "}
                      <span className="arrow" aria-hidden="true">
                        →
                      </span>
                    </a>

                    {/* Removes this recipe from the saved list only. */}
                    <button
                      type="button"
                      className="remove-link"
                      onClick={() =>
                        void unsaveRecipe({
                          token: props.token,
                          recipeId: entry.recipe._id,
                        })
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
