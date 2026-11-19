import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { SaveHeart } from "./SaveHeart";
import { useSavedRecipes } from "./useSavedRecipes";
import type { Recipe } from "./types";

// ============================================================
// PANTRY PAGE
// Allows users to enter ingredients they already have and
// find recipes that use those ingredients.
// ============================================================

export function PantryPage(props: {
  token: string;
  preferences: string[];
  onBack: () => void;
}) {
  // Stores the ingredient currently being typed.
  const [draft, setDraft] = useState("");

  // Stores the list of ingredients added to the pantry.
  const [items, setItems] = useState<string[]>([]);

  // Retrieves the user's saved recipes and provides a function
  // for saving or removing recipes from their favourites.
  const { savedIds, toggleSaved } = useSavedRecipes(props.token);

  // ============================================================
  // RECIPE SEARCH
  // Searches Convex for recipes that match the pantry ingredients.
  // Dietary preferences are also applied to the results.
  // The query is skipped until at least one ingredient is added.
  // ============================================================

  const matches = useQuery(
    api.recipes.searchByIngredients,
    items.length > 0
      ? {
          ingredients: items,
          dietaryPreferences: props.preferences,
        }
      : "skip",
  );

  // ============================================================
  // ADDING INGREDIENTS
  // Trims unnecessary spaces, prevents duplicate ingredients
  // and clears the input after an ingredient is added.
  // ============================================================

  const addItem = () => {
    const value = draft.trim();

    // Do not add an empty ingredient.
    if (value === "") return;

    // Check for duplicates without considering letter case.
    if (!items.some((item) => item.toLowerCase() === value.toLowerCase())) {
      setItems([...items, value]);
    }

    // Clear the input field after adding the ingredient.
    setDraft("");
  };

  // Allows users to add an ingredient by pressing Enter or comma.
  const commitOnKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addItem();
    }
  };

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

        <a className="brand" href="#">
          RecipeRush
        </a>

        <span />
      </nav>

      <div className="section-inner">

        {/* Page heading and introduction. */}
        <header className="page-header">
          <p className="eyebrow">Cook What You've Got</p>

          <h1 className="display-heading">
            Search by <span className="tone">ingredients</span>
          </h1>

          <p className="hero-sub">
            Type what's in your fridge or cupboard and RecipeRush will rank
            recipes by how much of it they use — from "one lonely onion" to
            "I can make half of this cookbook."
          </p>
        </header>

        {/* ======================================================
            PANTRY INGREDIENT INPUT
            Users can add ingredients using the input field,
            Enter key, comma key or Add button.
            ====================================================== */}

        <div className="form-card soft-card pantry-card">
          <span className="card-tab">My Pantry</span>

          <label className="pantry-input">
            <span>Add an ingredient</span>

            <div className="searchbar pantry-searchbar">
              <span aria-hidden="true">🧺</span>

              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={commitOnKey}
                onBlur={addItem}
                placeholder="e.g. rice, tomatoes, chicken…"
                aria-label="Add an ingredient to your pantry"
              />

              <button
                type="button"
                className="btn btn-primary pantry-add"
                onClick={addItem}
                disabled={draft.trim() === ""}
              >
                Add
              </button>
            </div>
          </label>

          {/* ====================================================
              PANTRY INGREDIENT CHIPS
              Displays each added ingredient with an option
              to remove individual ingredients or clear the list.
              ==================================================== */}

          {items.length > 0 && (
            <div className="pantry-chips" aria-live="polite">
              {items.map((item) => (
                <span key={item} className="pantry-chip">
                  {item}

                  <button
                    type="button"
                    className="chip-remove"
                    aria-label={`Remove ${item} from pantry`}
                    onClick={() =>
                      setItems(items.filter((other) => other !== item))
                    }
                  >
                    ✕
                  </button>
                </span>
              ))}

              {/* Removes all ingredients from the pantry at once. */}
              <button
                type="button"
                className="remove-link"
                onClick={() => setItems([])}
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        {/* ======================================================
            RECIPE SEARCH RESULTS
            Displays messages for empty, loading and completed
            searches, followed by matching recipe cards.
            ====================================================== */}

        <div aria-live="polite" className="pantry-results">

          {/* Message shown before the user adds an ingredient. */}
          {items.length === 0 && (
            <p className="empty-note">
              Add an ingredient above and matching dishes appear right away.
            </p>
          )}

          {/* Loading message while Convex searches for recipes. */}
          {items.length > 0 && matches === undefined && (
            <p className="empty-note">
              Rummaging through the recipe box…
            </p>
          )}

          {/* Message shown when no recipes match the ingredients. */}
          {items.length > 0 &&
            matches !== undefined &&
            matches.length === 0 && (
              <div className="empty-state">
                <h3>Nothing matches your pantry yet</h3>

                <p>
                  No recipe uses those ingredients together — try dropping one
                  item, or swap it for something close.
                </p>
              </div>
            )}

          {/* Displays matching recipes, ordered by the best matches first. */}
          {items.length > 0 &&
            matches !== undefined &&
            matches.length > 0 && (
              <>
                <p className="meta-note">
                  {matches.length}{" "}
                  {matches.length === 1 ? "dish uses" : "dishes use"}{" "}
                  something from your pantry — best matches first
                  {props.preferences.length > 0
                    ? ", filtered to fit your dietary preferences"
                    : ""}
                  .
                </p>

                {/* Creates a recipe card for every matching recipe. */}
                <div className="recipe-grid">
                  {matches.map((match) => (
                    <PantryCard
                      key={match.recipe._id}
                      recipe={match.recipe}
                      matchedCount={match.matchedCount}
                      matchedIngredients={match.matchedIngredients}
                      saved={savedIds.has(match.recipe._id)}
                      onToggleSaved={() =>
                        void toggleSaved(match.recipe._id)
                      }
                      token={props.token}
                    />
                  ))}
                </div>
              </>
            )}
        </div>
      </div>
    </main>
  );
}


// ============================================================
// PANTRY RECIPE CARD
// Displays an individual matching recipe, the ingredients
// that matched, and a button for saving or removing it.
// ============================================================

function PantryCard(props: {
  recipe: Recipe;
  matchedCount: number;
  matchedIngredients: string[];
  saved: boolean;
  onToggleSaved: () => void;
  token: string;
}) {
  const { recipe } = props;

  return (
    <div className="recipe-card">

      {/* Recipe image area. */}
      <div className="recipe-tile">

        {/* Displays the recipe photo, or its emoji if no photo exists. */}
        {recipe.imageUrl ? (
          <img
            src={recipe.imageUrl}
            alt={recipe.title}
            className="recipe-image"
            loading="lazy"
          />
        ) : (
          <span className="recipe-image-placeholder" aria-hidden="true">
            {recipe.emoji}
          </span>
        )}

        {/* Clicking the image area opens the recipe details. */}
        <a
          className="recipe-tile-link"
          href={`#/recipe/${recipe._id}`}
          aria-label={`View ${recipe.title}`}
        >
          {/* Shows how many pantry ingredients match this recipe. */}
          <span className="match-badge">
            {props.matchedCount} of your items
          </span>
        </a>

        {/* Saves or removes the recipe without opening its details page. */}
        <SaveHeart
          saved={props.saved}
          onToggle={props.onToggleSaved}
        />
      </div>

      {/* Recipe title, matching ingredients and details link. */}
      <a
        className="recipe-card-details"
        href={`#/recipe/${recipe._id}`}
      >
        <span className="recipe-title">
          {recipe.title}
        </span>

        {/* Shows up to three ingredients that matched the pantry. */}
        <span className="recipe-meta">
          {props.matchedIngredients.slice(0, 3).join(" · ")}
          {props.matchedIngredients.length > 3 ? " and more" : ""}
        </span>

        <span className="text-link">
          View recipe{" "}
          <span className="arrow" aria-hidden="true">→</span>
        </span>
      </a>
    </div>
  );
}
