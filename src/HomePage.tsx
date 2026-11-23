import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Recipe } from "./types";
import { useTheme } from "./theme";
import { SaveHeart } from "./SaveHeart";
import { useSavedRecipes } from "./useSavedRecipes";

export function HomePage(props: {
  userName: string;
  token: string;
  preferences: string[];
  onSignOut: () => void;
  onSuggest: () => void;
  openRecipe: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [prefsPaused, setPrefsPaused] = useState(false);

  const { theme, toggleTheme } = useTheme();
  const { savedIds, toggleSaved } = useSavedRecipes(props.token);

  // Checks whether dietary preferences should currently filter the recipes.
  const prefsActive = props.preferences.length > 0 && !prefsPaused;

  // Retrieves recipes from Convex using the search, category and dietary filters.
  const recipes = useQuery(api.recipes.searchRecipes, {
    search: search.trim() === "" ? undefined : search,
    category: category ?? undefined,
    dietaryPreferences: prefsActive ? props.preferences : undefined,
  });

  // Retrieves the available recipe categories from Convex.
  const categories =
    useQuery(api.recipes.listCategories, {})?.map((name) => name) ?? [];

  const loading = recipes === undefined;
  const results = recipes ?? [];
  const filtersActive = category !== null || search !== "";

  // Separates built-in recipes from recipes submitted by the community.
  const featured = results.filter(
    (recipe) => recipe.authorId === undefined
  );

  const community = results.filter(
    (recipe) => recipe.authorId !== undefined
  );

  // Displays a recipe photo or its emoji when no photo is available.
  const renderRecipeImage = (recipe: Recipe) => {
    if (recipe.imageUrl) {
      return (
        <img
          src={recipe.imageUrl}
          alt={recipe.title}
          className="recipe-image"
          loading="lazy"
        />
      );
    }

    return (
      <span className="recipe-image-placeholder" aria-hidden="true">
        {recipe.emoji}
      </span>
    );
  };

  return (
    <main>
      {/* Navigation bar */}
      <nav className="nav">
        <a className="brand" href="#">
          RecipeRush
        </a>

        <div className="nav-side">
          <a className="nav-link" href="#/saved">
            Saved ♥
          </a>

          <a className="nav-link" href="#/planner">
            Meal Plan
          </a>

          <a className="nav-link" href="#/shopping">
            Shopping List
          </a>

          <a className="nav-link" href="#/recommendations">
            For You
          </a>

          <a className="nav-link" href="#/pantry">
            My Pantry
          </a>

          <a className="nav-link" href="#/preferences">
            Preferences
          </a>

          {/* Allows users to switch between light and dark themes. */}
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={
              theme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            title={
              theme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
          >
            <span aria-hidden="true">
              {theme === "dark" ? "☀️" : "🌙"}
            </span>
          </button>

          <button
            type="button"
            className="nav-link"
            onClick={props.onSignOut}
          >
            Log Out
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={props.onSuggest}
          >
            Suggest a Dish
          </button>
        </div>
      </nav>

      {/* Hero section */}
      <section className="hero">
        <div className="hero-copy">
          <h1 className="display-heading">
            What will you <span className="tone">cook</span> today?
          </h1>

          <p className="hero-sub">
            RecipeRush finds recipe ideas for you with a simple search. Filter
            by your favorite meal type, search by the ingredients you already
            have, save dishes you love, plan your week, take one shopping list
            to the store, or share your own recipe. No cooking experience
            needed.
          </p>

          {/* Allows users to search for recipes by dish name or ingredient. */}
          <div className="searchbar">
            <span aria-hidden="true">⌕</span>

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search for a dish or ingredient…"
              aria-label="Search recipes"
            />

            {/* Displays a clear button when the search field contains text. */}
            {search !== "" && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="hero-frame" aria-hidden="true">
          🥘
        </div>
      </section>

      <div className="section-inner">

        {/* Allows users to pause or reactivate their dietary preference filters. */}
        {props.preferences.length > 0 && (
          <div
            className={
              prefsActive ? "diet-strip diet-strip-active" : "diet-strip"
            }
          >
            <span className="diet-strip-label">
              <span aria-hidden="true">🥕</span>{" "}
              {prefsActive ? "Fit to your plate:" : "Preferences paused:"}{" "}
              <span className="diet-strip-tags">
                {props.preferences.join(", ")}
              </span>
            </span>

            <span className="diet-strip-actions">
              <a className="text-link" href="#/preferences">
                Adjust <span className="arrow" aria-hidden="true">→</span>
              </a>

              {prefsActive ? (
                <button
                  type="button"
                  className="remove-link"
                  onClick={() => setPrefsPaused(true)}
                >
                  Show everything this visit
                </button>
              ) : (
                <button
                  type="button"
                  className="remove-link"
                  onClick={() => setPrefsPaused(false)}
                >
                  Filter for me again
                </button>
              )}
            </span>
          </div>
        )}

        {/* Displays category buttons so users can filter recipes by meal type. */}
        <div className="tabs-row">
          <div
            className="tabs"
            role="tablist"
            aria-label="Filter recipes by category"
          >
            <button
              type="button"
              role="tab"
              aria-selected={category === null}
              className={category === null ? "tab active" : "tab"}
              onClick={() => setCategory(null)}
            >
              All
            </button>

            {categories.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={category === name}
                className={category === name ? "tab active" : "tab"}
                onClick={() =>
                  setCategory(category === name ? null : name)
                }
              >
                {name}
              </button>
            ))}
          </div>

          {/* Resets the search and category filters when either is active. */}
          {filtersActive && (
            <button
              type="button"
              className="reset-filters"
              onClick={() => {
                setCategory(null);
                setSearch("");
              }}
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Recipe results */}
        <div aria-live="polite">
          {loading && (
            <p className="empty-note">Setting the table…</p>
          )}

          {!loading && results.length === 0 && (
            <div className="empty-state">
              <h3>Nothing in the recipe box</h3>

              <p>
                {prefsActive
                  ? "No dishes fit your dietary preferences in this filter. Try another category, or pause the preferences for this visit."
                  : search !== ""
                    ? "No dishes match your search. Try another word or ingredient, or reset the filters."
                    : "No dishes in this category yet. Try another one — or suggest a dish of your own."}
              </p>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setSearch("");
                  setCategory(null);
                }}
              >
                Show the full menu
              </button>
            </div>
          )}

          {/* Displays built-in recipes separately from community submissions. */}
          {!loading && results.length > 0 && (
            <div className="featured-block">
              <p className="eyebrow">Featured Meals</p>

              <p className="meta-note">
                A recipe collection built into RecipeRush.
              </p>

              <div className="recipe-grid" style={{ marginTop: 20 }}>
                {featured.map((recipe: Recipe) => (
                  <button
                    key={recipe._id}
                    type="button"
                    className="recipe-card"
                    onClick={() => props.openRecipe(recipe._id)}
                  >
                    <span className="recipe-tile">
                      {renderRecipeImage(recipe)}

                      {/* Lets users save or remove a recipe from their saved list. */}
                      <SaveHeart
                        saved={savedIds.has(recipe._id)}
                        onToggle={() => void toggleSaved(recipe._id)}
                      />
                    </span>

                    <span className="recipe-title">
                      {recipe.title}
                    </span>

                    <span className="recipe-meta">
                      {recipe.prepMinutes + recipe.cookMinutes} minutes ·{" "}
                      {recipe.difficulty}
                    </span>

                    <span className="text-link">
                      View recipe{" "}
                      <span className="arrow" aria-hidden="true">→</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Community Uploads */}
      <section className="band band-tint">
        <div className="section-inner">
          <h2 className="section-heading">Community Uploads</h2>

          <p className="band-note">
            Recipes shared by cooks like you. Add your own with the
            “Suggest a Dish” button at the top of the page.
          </p>

          {loading && (
            <p className="empty-note">Setting the table…</p>
          )}

          {!loading && community.length === 0 && (
            <p className="empty-note">
              {filtersActive
                ? "No community dishes match your filters."
                : "No community dishes yet — yours would look great here."}
            </p>
          )}

          {/* Displays recipes submitted by users in the community section. */}
          <div className="recipe-grid">
            {community.map((recipe: Recipe) => (
              <button
                key={recipe._id}
                type="button"
                className="recipe-card"
                onClick={() => props.openRecipe(recipe._id)}
              >
                <span className="recipe-tile">
                  {renderRecipeImage(recipe)}

                  <span className="badge">Community</span>

                  {/* Allows community recipes to be saved like featured recipes. */}
                  <SaveHeart
                    saved={savedIds.has(recipe._id)}
                    onToggle={() => void toggleSaved(recipe._id)}
                  />
                </span>

                <span className="recipe-title">
                  {recipe.title}
                </span>

                <span className="recipe-meta">
                  <span>
                    {recipe.authorName ? `by ${recipe.authorName} · ` : ""}
                  </span>

                  {recipe.prepMinutes + recipe.cookMinutes} minutes ·{" "}
                  {recipe.difficulty}
                </span>

                <span className="text-link">
                  View recipe{" "}
                  <span className="arrow" aria-hidden="true">→</span>
                </span>
              </button>
            ))}
          </div>

          <p>
            <button
              type="button"
              className="text-link"
              onClick={props.onSuggest}
            >
              Suggest a Dish{" "}
              <span className="arrow" aria-hidden="true">→</span>
            </button>
          </p>
        </div>
      </section>

      {/* Allows users to quickly return to the top of the page. */}
      <button
        type="button"
        className="to-top"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        <span aria-hidden="true">↑</span> Back to top
      </button>
    </main>
  );
}