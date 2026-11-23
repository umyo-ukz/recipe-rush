import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { useSavedRecipes } from "./useSavedRecipes";
import { dietTagMeta } from "./dietary";

// ============================================================
// RECIPE DETAIL PAGE
// Displays the full information for a selected recipe,
// including its ingredients, cooking instructions and photo.
// Users can also save or delete their own submitted recipes.
// ============================================================

export function RecipeDetail(props: {
  recipeId: string;
  token: string;
  onBack: () => void;
  onMissing: () => void;
}) {

  // ============================================================
  // RECIPE DATA AND MUTATIONS
  // Retrieves the selected recipe and prepares the functions
  // needed to save or delete it.
  // ============================================================

  // Retrieves the recipe from Convex using its database ID.
  const recipe = useQuery(api.recipes.getRecipe, {
    recipeId: props.recipeId as Id<"recipes">,
  });

  // Checks whether the recipe is saved and provides the save function.
  const { savedIds, toggleSaved } = useSavedRecipes(props.token);

  // Provides the Convex mutation used to delete a recipe.
  const deleteRecipe = useMutation(api.recipes.deleteRecipe);

  // ============================================================
  // DELETE CONFIRMATION STATE
  // Controls the delete popup, loading state and error messages.
  // ============================================================

  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [shareNote, setShareNote] = useState("");

  // ============================================================
  // DELETE RECIPE
  // Deletes the selected community recipe after confirmation.
  // Displays an error if the deletion fails.
  // ============================================================

  async function handleDelete() {
    // Stop if the recipe is unavailable.
    if (!recipe) return;

    // Show the loading state and clear previous errors.
    setIsDeleting(true);
    setDeleteError("");

    try {
      // Sends the user's session token and recipe ID to Convex.
      // The backend checks that the user owns the recipe.
      await deleteRecipe({
        token: props.token,
        recipeId: recipe._id,
      });

      // Close the confirmation popup and return to the previous page.
      setShowDeleteConfirm(false);
      props.onBack();
    } catch (error) {
      // Display an error if the deletion was unsuccessful.
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Something went wrong while deleting the recipe."
      );

      setIsDeleting(false);
    }
  }

  async function handleShare() {
    const url = `${window.location.origin}${window.location.pathname}#/share/${props.recipeId}`;

    try {
      if (navigator.share !== undefined) {
        await navigator.share({
          title: recipe?.title ?? "RecipeRush recipe",
          text: "Take a look at this recipe on RecipeRush",
          url,
        });
        return;
      }

      if (navigator.clipboard !== undefined) {
        await navigator.clipboard.writeText(url);
      } else {
        const field = document.createElement("textarea");
        field.value = url;
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        document.execCommand("copy");
        field.remove();
      }
      setShareNote("Link copied — send it to a friend.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setShareNote(url);
    }
  }

  // ============================================================
  // LOADING AND MISSING RECIPE STATES
  // Handles situations where the recipe is still loading
  // or cannot be found in the database.
  // ============================================================

  // Display a loading message while Convex retrieves the recipe.
  if (recipe === undefined) {
    return (
      <main className="boot">
        <p className="empty-note">Setting the table…</p>
      </main>
    );
  }

  // Display a message and notify the parent if the recipe does not exist.
  if (recipe === null) {
    props.onMissing();

    return (
      <main className="boot">
        <p className="empty-note">Recipe not found.</p>
      </main>
    );
  }

  // Checks whether the current recipe is in the user's saved list.
  const saved = savedIds.has(recipe._id);

  // ============================================================
  // RECIPE DETAIL PAGE LAYOUT
  // ============================================================

  return (
    <article>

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

      {/* ======================================================
          RECIPE INTRODUCTION
          Displays the recipe name, description, category,
          cuisine, preparation information and author.
          ====================================================== */}

      <section className="detail-hero">

        {/* Recipe category and cuisine. */}
        <p className="eyebrow">
          {recipe.category} · {recipe.cuisine}
        </p>

        {/* Recipe title and description. */}
        <h1 className="display-heading">
          {recipe.title}
        </h1>

        <p className="detail-desc">
          {recipe.description}
        </p>

        {/* Displays important recipe information. */}
        <ul className="detail-stats">
          <li>
            <strong>
              {recipe.prepMinutes + recipe.cookMinutes}
            </strong>{" "}
            minutes total
          </li>

          <li>
            <strong>{recipe.servings}</strong> servings
          </li>

          <li>
            <strong>{recipe.difficulty}</strong>
          </li>

          {/* Displays the name of the person who submitted the recipe. */}
          {recipe.authorName !== undefined && (
            <li>
              Suggested by <strong>{recipe.authorName}</strong>
            </li>
          )}
        </ul>

        {/* ====================================================
            RECIPE ACTIONS
            Allows users to save recipes and view their
            dietary tags.
            ==================================================== */}

        <div className="detail-actions">

          {/* Saves or removes the recipe from the user's recipe box. */}
          <button
            type="button"
            className={saved ? "btn btn-primary" : "btn btn-outline"}
            onClick={() => void toggleSaved(recipe._id)}
          >
            {saved
              ? "♥ Saved to your recipe box"
              : "♡ Save to my recipe box"}
          </button>

          <span className="share-wrap">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => void handleShare()}
            >
              ↗ Share recipe
            </button>

            {shareNote !== "" && (
              <span className="share-note" role="status">
                {shareNote}
              </span>
            )}
          </span>

          {/* Displays any dietary tags assigned to the recipe. */}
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

        {/* ====================================================
            DELETE RECIPE OPTION
            Only appears for community-submitted recipes.
            The backend checks whether the current user owns
            the recipe before allowing deletion.
            ==================================================== */}

        {recipe.authorId !== undefined && (
          <div style={{ marginTop: 20 }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                // Clear previous errors and open the confirmation popup.
                setDeleteError("");
                setShowDeleteConfirm(true);
              }}
              disabled={isDeleting}
            >
              Delete My Suggestion
            </button>

            {/* Displays any deletion error outside the popup. */}
            {deleteError && (
              <p role="alert" className="delete-error">
                {deleteError}
              </p>
            )}
          </div>
        )}
      </section>

      {/* ======================================================
          INGREDIENTS AND COOKING METHOD
          Displays the recipe ingredients, photo and
          step-by-step cooking instructions.
          ====================================================== */}

      <div className="section-inner" style={{ paddingBottom: 64 }}>
        <div className="detail-sheet">
          <div className="detail-grid">

            {/* Recipe ingredients. */}
            <section>
              <h2 className="section-heading">Ingredients</h2>

              <p className="band-note">
                Everything you need, list first.
              </p>

              <ul className="ingredient-list">
                {recipe.ingredients.map((ingredient, i) => (
                  <li key={i}>{ingredient}</li>
                ))}
              </ul>
            </section>

            {/* Recipe photo and cooking instructions. */}
            <section>
              <h2 className="section-heading">Method</h2>

              <p className="band-note">
                How to make it, start to finish.
              </p>

              {/* Displays the uploaded photo or the original recipe emoji. */}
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
                  <span aria-hidden="true">
                    {recipe.emoji}
                  </span>
                )}
              </div>

              {/* Displays the cooking instructions in numbered order. */}
              <ol className="step-list">
                {recipe.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </section>

          </div>
        </div>
      </div>

      {/* ======================================================
          DELETE CONFIRMATION POPUP
          Asks the user to confirm before permanently deleting
          their submitted recipe.
          ====================================================== */}

      {showDeleteConfirm && (
        <div
          className="delete-modal-overlay"

          // Clicking outside the popup closes it unless deletion is running.
          onClick={() => {
            if (!isDeleting) setShowDeleteConfirm(false);
          }}
        >
          <div
            className="delete-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            aria-describedby="delete-modal-description"

            // Prevents clicks inside the popup from closing it.
            onClick={(event) => event.stopPropagation()}
          >
            {/* Delete warning icon. */}
            <div className="delete-modal-icon" aria-hidden="true">
              🗑️
            </div>

            <h2 id="delete-modal-title">
              Delete this suggestion?
            </h2>

            {/* Explains what will happen when the recipe is deleted. */}
            <p id="delete-modal-description">
              Are you sure you want to delete{" "}
              <strong>{recipe.title}</strong>?
              Its uploaded picture will also be permanently deleted.
              This action cannot be undone.
            </p>

            {/* Displays an error if the deletion fails. */}
            {deleteError && (
              <p role="alert" className="delete-error">
                {deleteError}
              </p>
            )}

            {/* Confirmation and cancellation buttons. */}
            <div className="delete-modal-actions">

              {/* Closes the popup without deleting the recipe. */}
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
              >
                Cancel
              </button>

              {/* Confirms and performs the recipe deletion. */}
              <button
                type="button"
                className="btn delete-confirm-button"
                onClick={() => void handleDelete()}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Yes, delete"}
              </button>

            </div>
          </div>
        </div>
      )}
    </article>
  );
}
