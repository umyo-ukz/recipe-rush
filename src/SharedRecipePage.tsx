import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { dietTagMeta } from "./dietary";

export function SharedRecipePage(props: { recipeId: string }) {
  const recipe = useQuery(api.recipes.getRecipe, {
    recipeId: props.recipeId as Id<"recipes">,
  });

  if (recipe === undefined) {
    return (
      <main className="boot">
        <p className="eyebrow">RecipeRush</p>
        <p className="empty-note">Opening the shared recipe…</p>
      </main>
    );
  }

  if (recipe === null) {
    return (
      <main className="boot">
        <p className="eyebrow">RecipeRush</p>
        <p className="empty-note">This shared recipe could not be found.</p>
        <p>
          <a className="text-link" href="#">
            Open RecipeRush
          </a>
        </p>
      </main>
    );
  }

  return (
    <article>
      <nav className="nav">
        <a className="brand" href="#">
          RecipeRush
        </a>
        <a className="nav-link" href="#">
          Sign in to save this recipe
        </a>
      </nav>

      <section className="detail-hero">
        <p className="eyebrow">
          Shared with you · {recipe.category} · {recipe.cuisine}
        </p>
        <h1 className="display-heading">{recipe.title}</h1>
        <p className="detail-desc">{recipe.description}</p>

        <ul className="detail-stats">
          <li>
            <strong>{recipe.prepMinutes + recipe.cookMinutes}</strong> minutes
            total
          </li>
          <li>
            <strong>{recipe.servings}</strong> servings
          </li>
          <li>
            <strong>{recipe.difficulty}</strong>
          </li>
          {recipe.authorName !== undefined && (
            <li>
              Suggested by <strong>{recipe.authorName}</strong>
            </li>
          )}
        </ul>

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
      </section>

      <div className="section-inner" style={{ paddingBottom: 64 }}>
        <div className="detail-sheet">
          <div className="detail-grid">
            <section>
              <h2 className="section-heading">Ingredients</h2>
              <p className="band-note">Everything you need, list first.</p>
              <ul className="ingredient-list">
                {recipe.ingredients.map((ingredient, index) => (
                  <li key={index}>{ingredient}</li>
                ))}
              </ul>
            </section>

            <section>
              <h2 className="section-heading">Method</h2>
              <p className="band-note">How to make it, start to finish.</p>
              <div className="detail-photo">
                {recipe.imageUrl ? (
                  <img
                    src={recipe.imageUrl}
                    alt={recipe.title}
                    style={{
                      display: "block",
                      width: "100%",
                      maxHeight: 320,
                      objectFit: "cover",
                      borderRadius: 12,
                    }}
                  />
                ) : (
                  <span aria-hidden="true">{recipe.emoji}</span>
                )}
              </div>
              <ol className="step-list">
                {recipe.steps.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </div>

      <section className="band band-tint">
        <div className="section-inner share-cta">
          <div>
            <p className="eyebrow">Make it yours</p>
            <h2 className="section-heading">Cook it, save it, plan it</h2>
            <p className="band-note" style={{ marginBottom: 0 }}>
              Join RecipeRush to save dishes, build a weekly meal plan and take
              one smart shopping list to the store.
            </p>
          </div>
          <a className="btn btn-primary" href="#">
            Open RecipeRush
          </a>
        </div>
      </section>
    </article>
  );
}
