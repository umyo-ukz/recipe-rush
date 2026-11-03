import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { SaveHeart } from "./SaveHeart";
import { useSavedRecipes } from "./useSavedRecipes";
import type { Recipe } from "./types";

export function PantryPage(props: {
  token: string;
  preferences: string[];
  onBack: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [items, setItems] = useState<string[]>([]);
  const { savedIds, toggleSaved } = useSavedRecipes(props.token);

  const matches = useQuery(
    api.recipes.searchByIngredients,
    items.length > 0
      ? { ingredients: items, dietaryPreferences: props.preferences }
      : "skip",
  );

  const addItem = () => {
    const value = draft.trim();
    if (value === "") return;
    if (!items.some((item) => item.toLowerCase() === value.toLowerCase())) {
      setItems([...items, value]);
    }
    setDraft("");
  };

  const commitOnKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addItem();
    }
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

      <div className="section-inner">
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

          {items.length > 0 && (
            <div className="pantry-chips" aria-live="polite">
              {items.map((item) => (
                <span key={item} className="pantry-chip">
                  {item}
                  <button
                    type="button"
                    className="chip-remove"
                    aria-label={`Remove ${item} from pantry`}
                    onClick={() => setItems(items.filter((other) => other !== item))}
                  >
                    ✕
                  </button>
                </span>
              ))}
              <button type="button" className="remove-link" onClick={() => setItems([])}>
                Clear all
              </button>
            </div>
          )}
        </div>

        <div aria-live="polite" className="pantry-results">
          {items.length === 0 && (
            <p className="empty-note">
              Add an ingredient above and matching dishes appear right away.
            </p>
          )}

          {items.length > 0 && matches === undefined && (
            <p className="empty-note">Rummaging through the recipe box…</p>
          )}

          {items.length > 0 && matches !== undefined && matches.length === 0 && (
            <div className="empty-state">
              <h3>Nothing matches your pantry yet</h3>
              <p>
                No recipe uses those ingredients together — try dropping one
                item, or swap it for something close.
              </p>
            </div>
          )}

          {items.length > 0 && matches !== undefined && matches.length > 0 && (
            <>
              <p className="meta-note">
                {matches.length} {matches.length === 1 ? "dish uses" : "dishes use"}{" "}
                something from your pantry — best matches first
                {props.preferences.length > 0
                  ? ", filtered to fit your dietary preferences"
                  : ""}
                .
              </p>
              <div className="recipe-grid">
                {matches.map((match) => (
                  <PantryCard
                    key={match.recipe._id}
                    recipe={match.recipe}
                    matchedCount={match.matchedCount}
                    matchedIngredients={match.matchedIngredients}
                    saved={savedIds.has(match.recipe._id)}
                    onToggleSaved={() => void toggleSaved(match.recipe._id)}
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
    // Changed the outer card from an anchor to a div.
    // This prevents the heart button from being nested inside a link.
    <div className="recipe-card">

      <div className="recipe-tile">

        {/* The recipe tile has its own separate link. */}
        <a
          className="recipe-tile-link"
          href={`#/recipe/${recipe._id}`}
          aria-label={`View ${recipe.title}`}
        >
          <span className="match-badge">
            {props.matchedCount} of your items
          </span>
        </a>

        {/* The heart is now separate from the recipe link.
            Clicking it will save or remove the recipe without navigating. */}
        <SaveHeart
          saved={props.saved}
          onToggle={props.onToggleSaved}
        />
      </div>

      {/* Recipe information has its own link to the details page. */}
      <a
        className="recipe-card-details"
        href={`#/recipe/${recipe._id}`}
      >
        <span className="recipe-title">{recipe.title}</span>

        <span className="recipe-meta">
          {props.matchedIngredients.slice(0, 3).join(" · ")}
          {props.matchedIngredients.length > 3 ? " and more" : ""}
        </span>

        <span className="text-link">
          View recipe <span className="arrow" aria-hidden="true">→</span>
        </span>
      </a>

    </div>
  );
}

