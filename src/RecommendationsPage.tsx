import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { SaveHeart } from "./SaveHeart";
import { useSavedRecipes } from "./useSavedRecipes";
import type { Recipe } from "./types";

export function RecommendationsPage(props: {
  token: string;
  onBack: () => void;
}) {
  const recommendations = useQuery(api.recommendations.forUser, {
    token: props.token,
  });
  const { savedIds, toggleSaved } = useSavedRecipes(props.token);

  return (
    <main>
      <nav className="nav">
        <button type="button" className="nav-link" onClick={props.onBack}>
          <span aria-hidden="true">← </span>
          Back to results
        </button>
        <a className="brand" href="#">
          RecipeRush
        </a>
        <span />
      </nav>

      <div className="section-inner recommendations-page">
        <header className="page-header">
          <p className="eyebrow">Picked with you in mind</p>
          <h1 className="display-heading">
            Recipes <span className="tone">for you</span>
          </h1>
          <p className="hero-sub">
            These dishes are chosen from the meals you've saved and the dietary
            preferences on your profile. Save anything you like, or add it to
            next week's plan.
          </p>
        </header>

        <div className="planner-links">
          <a className="btn btn-outline" href="#/preferences">
            Adjust dietary preferences
          </a>
          <a className="btn btn-outline" href="#/saved">
            See saved recipes
          </a>
        </div>

        {recommendations === undefined && (
          <p className="empty-note">Finding dishes you'll love…</p>
        )}

        {recommendations !== undefined && recommendations.length === 0 && (
          <div className="empty-state">
            <h3>We're still getting to know your taste</h3>
            <p>
              Save a few recipes or set dietary preferences and this page will
              fill up with dishes picked just for you.
            </p>
            <a className="btn btn-primary" href="#/">
              Find something to save
            </a>
          </div>
        )}

        {recommendations !== undefined && recommendations.length > 0 && (
          <>
            <p className="meta-note recommendations-count">
              {recommendations.length} dishes picked for you
            </p>
            <div className="recipe-grid">
              {recommendations.map((entry) => (
                <RecommendationCard
                  key={entry.recipe._id}
                  recipe={entry.recipe}
                  reason={entry.reason}
                  saved={savedIds.has(entry.recipe._id)}
                  onToggleSaved={() => void toggleSaved(entry.recipe._id)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function RecommendationCard(props: {
  recipe: Recipe;
  reason: string;
  saved: boolean;
  onToggleSaved: () => void;
}) {
  const { recipe } = props;

  return (
    <div className="recipe-card">
      <div className="recipe-tile">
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
        <span className="badge">For you</span>
        <SaveHeart saved={props.saved} onToggle={props.onToggleSaved} />
      </div>

      <a className="recipe-card-details" href={`#/recipe/${recipe._id}`}>
        <span className="recipe-title">{recipe.title}</span>
        <span className="recipe-meta">
          {recipe.prepMinutes + recipe.cookMinutes} minutes ·{" "}
          {recipe.difficulty}
        </span>
        <span className="recommendation-reason">{props.reason}</span>
        <span className="text-link">
          View recipe <span className="arrow" aria-hidden="true">→</span>
        </span>
      </a>
    </div>
  );
}
