import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { useSavedRecipes } from "./useSavedRecipes";
import { dietTagMeta } from "./dietary";

export function RecipeDetail(props: {
  recipeId: string;
  token: string;
  onBack: () => void;
  onMissing: () => void;
}) {
  const recipe = useQuery(api.recipes.getRecipe, { recipeId: props.recipeId as Id<"recipes"> });
  const { savedIds, toggleSaved } = useSavedRecipes(props.token);

  if (recipe === undefined) {
    return (
      <main className="boot">
        <p className="empty-note">Setting the table…</p>
      </main>
    );
  }
  if (recipe === null) {
    props.onMissing();
    return (
      <main className="boot">
        <p className="empty-note">Recipe not found.</p>
      </main>
    );
  }
  const saved = savedIds.has(recipe._id);

  return (
    <article>
      <nav className="nav">
        <button type="button" className="nav-link" onClick={props.onBack}>
          <span aria-hidden="true">← </span>Back to results
        </button>
        <a className="brand" href="#">
          RecipeRush
        </a>
        <span />
      </nav>

      <section className="detail-hero">
        <p className="eyebrow">
          {recipe.category} · {recipe.cuisine}
        </p>
        <h1 className="display-heading">{recipe.title}</h1>
        <p className="detail-desc">{recipe.description}</p>
        <ul className="detail-stats">
          <li><strong>{recipe.prepMinutes + recipe.cookMinutes}</strong> minutes total</li>
          <li><strong>{recipe.servings}</strong> servings</li>
          <li><strong>{recipe.difficulty}</strong></li>
          {recipe.authorName !== undefined && (
            <li>Suggested by <strong>{recipe.authorName}</strong></li>
          )}
        </ul>
        <div className="detail-actions">
          <button
            type="button"
            className={saved ? "btn btn-primary" : "btn btn-outline"}
            onClick={() => void toggleSaved(recipe._id)}
          >
            {saved ? "♥ Saved to your recipe box" : "♡ Save to my recipe box"}
          </button>
          {(recipe.dietTags ?? []).length > 0 && (
            <span className="diet-chips" aria-label="This dish is">
              {(recipe.dietTags ?? []).map((tag) => (
                <span
                  key={tag}
                  className="diet-chip"
                  title={dietTagMeta(tag).blurb || undefined}
                >
                  {dietTagMeta(tag).emoji} {tag}
                </span>
              ))}
            </span>
          )}
        </div>
      </section>

      <div className="section-inner" style={{ paddingBottom: 64 }}>
        <div className="detail-sheet">
          <div className="detail-grid">
            <section>
              <h2 className="section-heading">Ingredients</h2>
              <p className="band-note">Everything you need, list first.</p>
              <ul className="ingredient-list">
                {recipe.ingredients.map((ingredient, i) => (
                  <li key={i}>{ingredient}</li>
                ))}
              </ul>
            </section>

            <section>
              <h2 className="section-heading">Method</h2>
              <p className="band-note">How to make it, start to finish.</p>
              <span className="detail-photo" aria-hidden="true">{recipe.emoji}</span>
              <ol className="step-list">
                {recipe.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </div>
    </article>
  );
}