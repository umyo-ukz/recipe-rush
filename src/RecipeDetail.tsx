import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";

export function RecipeDetail(props: {
  recipeId: string;
  onBack: () => void;
  onMissing: () => void;
}) {
  // The route only hands us an arbitrary string; Convex validates ids server-side.
  const recipe = useQuery(api.recipes.getRecipe, { recipeId: props.recipeId as Id<"recipes"> });

  if (recipe === undefined) {
    return (
      <main className="boot">
        <p className="empty-note">Setting the table…</p>
      </main>
    );
  }
  if (recipe === null) {
    // Unknown id — surface it once, then let the router send us home.
    props.onMissing();
    return (
      <main className="boot">
        <p className="empty-note">Recipe not found.</p>
      </main>
    );
  }

  return (
    <article>
      <nav className="nav">
        <button type="button" className="nav-link" onClick={props.onBack}>
          <span aria-hidden="true">← </span>Back to results
        </button>
        <a className="brand" href="#">
          <span className="logomark" aria-hidden="true">🍳</span>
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