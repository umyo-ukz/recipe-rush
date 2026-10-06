import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Recipe } from "./types";
import { useTheme } from "./theme";

export function HomePage(props: {
  userName: string;
  onSignOut: () => void;
  onSuggest: () => void;
  openRecipe: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const { theme, toggleTheme } = useTheme();

  const recipes = useQuery(api.recipes.searchRecipes, {
    search: search.trim() === "" ? undefined : search,
    category: category ?? undefined,
  });
  const categories =
    useQuery(api.recipes.listCategories, {})?.map((name) => name) ?? [];

  const loading = recipes === undefined;
  const results = recipes ?? [];
  const filtersActive = category !== null || search !== "";

  // Built-in dishes have no author; community uploads always do.
  const featured = results.filter((recipe) => recipe.authorId === undefined);
  const community = results.filter((recipe) => recipe.authorId !== undefined);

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
          <button type="button" className="nav-link" onClick={props.onSignOut}>
            Log Out
          </button>
          <button type="button" className="btn btn-primary" onClick={props.onSuggest}>
            Suggest a Dish
          </button>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <h1 className="display-heading">
            What will you <span className="tone">cook</span> today?
          </h1>
          <p className="hero-sub">
            RecipeRush finds recipe ideas for you with a simple search. Filter
            by your favorite meal type, view ingredients and steps, or share
            your own recipe with others. No cooking experience needed.
          </p>
          <div className="searchbar">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search for a dish or ingredient…"
              aria-label="Search recipes"
            />
            {search !== "" && (
              <button type="button" className="search-clear" onClick={() => setSearch("")} aria-label="Clear search">
                ✕
              </button>
            )}
          </div>
        </div>
        <div className="hero-frame" aria-hidden="true">🥘</div>
      </section>

      <div className="section-inner">
        <div className="tabs-row">
          <div className="tabs" role="tablist" aria-label="Filter recipes by category">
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
                onClick={() => setCategory(category === name ? null : name)}
              >
                {name}
              </button>
            ))}
          </div>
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

        <div aria-live="polite">
          {loading && <p className="empty-note">Setting the table…</p>}

          {!loading && results.length === 0 && (
            <div className="empty-state">
              <h3>Nothing in the recipe box</h3>
              <p>
                {search !== ""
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

          {!loading && results.length > 0 && (
            <div className="featured-block">
              <p className="eyebrow">Featured Meals</p>
              <p className="meta-note">A recipe collection built into RecipeRush.</p>
              <div className="recipe-grid" style={{ marginTop: 20 }}>
                {featured.map((recipe: Recipe) => (
                  <button
                    key={recipe._id}
                    type="button"
                    className="recipe-card"
                    onClick={() => props.openRecipe(recipe._id)}
                  >
                    <span className="recipe-tile" aria-hidden="true" />
                    <span className="recipe-title">{recipe.title}</span>
                    <span className="recipe-meta">
                      {recipe.prepMinutes + recipe.cookMinutes} minutes · {recipe.difficulty}
                    </span>
                    <span className="text-link">
                      View recipe <span className="arrow" aria-hidden="true">→</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <section className="band band-tint">
        <div className="section-inner">
          <h2 className="section-heading">Community Uploads</h2>
          <p className="band-note">
            Recipes shared by cooks like you. Add your own with the
            “Suggest a Dish” button at the top of the page.
          </p>
          {loading && <p className="empty-note">Setting the table…</p>}
          {!loading && community.length === 0 && (
            <p className="empty-note">
              {filtersActive
                ? "No community dishes match your filters."
                : "No community dishes yet — yours would look great here."}
            </p>
          )}
          <div className="recipe-grid">
            {community.map((recipe: Recipe) => (
              <button
                key={recipe._id}
                type="button"
                className="recipe-card"
                onClick={() => props.openRecipe(recipe._id)}
              >
                <span className="recipe-tile" aria-hidden="true">
                  <span className="badge">Community</span>
                </span>
                <span className="recipe-title">{recipe.title}</span>
                <span className="recipe-meta">
                  <span>{recipe.authorName ? `by ${recipe.authorName} · ` : ""}</span>
                  {recipe.prepMinutes + recipe.cookMinutes} minutes · {recipe.difficulty}
                </span>
                <span className="text-link">
                  View recipe <span className="arrow" aria-hidden="true">→</span>
                </span>
              </button>
            ))}
          </div>

          <p>
            <button type="button" className="text-link" onClick={props.onSuggest}>
              Suggest a Dish <span className="arrow" aria-hidden="true">→</span>
            </button>
          </p>
        </div>
      </section>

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