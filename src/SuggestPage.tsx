import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";

// ============================================================
// EMOJI CHOICES
// Available emoji options when a user does not upload a
// photograph for their suggested recipe.
// ============================================================

const EMOJI_CHOICES = [
  "🍲", "🥘", "🍛", "🥗", "🍜", "🍗",
  "🥞", "🍰", "🥤", "🐟", "🌮", "🧁",
];

// ============================================================
// SUGGEST RECIPE PAGE
// Allows users to submit their own recipes to the RecipeRush
// community, including ingredients, cooking instructions
// and an optional food photograph.
// ============================================================

export function SuggestPage(props: {
  token: string;
  onDone: () => void;
  onBack: () => void;
}) {

  // ============================================================
  // RECIPE FORM STATE
  // Stores the information entered by the user.
  // ============================================================

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [difficulty, setDifficulty] = useState("Easy");

  // Preparation time, cooking time and servings are stored
  // as strings because they come from form input fields.
  const [prepMinutes, setPrepMinutes] = useState("10");
  const [cookMinutes, setCookMinutes] = useState("15");
  const [servings, setServings] = useState("2");

  // Default emoji displayed when no photo is uploaded.
  const [emoji, setEmoji] = useState("🍲");

  // Stores the ingredients and cooking instructions.
  const [ingredients, setIngredients] = useState("");
  const [steps, setSteps] = useState("");

  // ============================================================
  // IMAGE UPLOAD STATE
  // Stores the selected image file and its temporary preview URL.
  // ============================================================

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // ============================================================
  // FORM STATUS
  // Stores error messages and controls the submission loading state.
  // ============================================================

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Keeps the created recipe ID if its photo upload fails.
  // This allows the user to retry the photo upload without
  // creating another copy of the recipe.
  const [createdRecipeId, setCreatedRecipeId] =
    useState<Id<"recipes"> | null>(null);

  // ============================================================
  // CONVEX DATA AND MUTATIONS
  // Retrieves available categories and prepares the backend
  // functions needed to create recipes and upload photographs.
  // ============================================================

  // Retrieves existing recipe categories for the category suggestions.
  const categories = useQuery(api.recipes.listCategories, {}) ?? [];

  // Creates a new community recipe.
  const createRecipe = useMutation(api.recipes.createRecipe);

  // Generates a temporary upload URL for the selected photograph.
  const generateUploadUrl = useMutation(api.recipes.generateRecipeUploadUrl);

  // Attaches the uploaded photograph to the created recipe.
  const setRecipeImage = useMutation(api.recipes.setRecipeImage);

  // ============================================================
  // IMAGE PREVIEW EFFECT
  // Creates a temporary URL so the selected photograph can
  // be displayed before the recipe is submitted.
  // ============================================================

  useEffect(() => {
    // Clear the preview if no image has been selected.
    if (!imageFile) {
      setImagePreview(null);
      return;
    }

    // Creates a temporary browser URL for the selected image.
    const previewUrl = URL.createObjectURL(imageFile);
    setImagePreview(previewUrl);

    // Releases the temporary URL when the image changes
    // or the component is removed.
    return () => URL.revokeObjectURL(previewUrl);
  }, [imageFile]);

  // ============================================================
  // FORM HELPER FUNCTIONS
  // Converts the entered information into the format
  // expected by the Convex backend.
  // ============================================================

  // Splits multiline text into individual, trimmed entries.
  // Empty lines are removed.
  const splitLines = (text: string) =>
    text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== "");

  // Converts a number entered in the form into an integer.
  // Returns -1 if the value is not a whole number.
  const parseMinutes = (value: string) => {
    const parsed = Number(value);
    return Number.isInteger(parsed) ? parsed : -1;
  };

  // ============================================================
  // IMAGE SELECTION AND VALIDATION
  // Checks that the selected file is an image and does not
  // exceed the maximum allowed file size of 5 MB.
  // ============================================================

  const handleImageChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    // Retrieves the selected file from the file input.
    const file = event.target.files?.[0];

    // Stop if the user did not select a file.
    if (!file) return;

    // Only allow image files.
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      event.target.value = "";
      return;
    }

    // Reject images larger than 5 MB.
    if (file.size > 5 * 1024 * 1024) {
      setError("Please choose an image smaller than 5 MB.");
      event.target.value = "";
      return;
    }

    // Clear previous errors and store the selected image.
    setError(null);
    setImageFile(file);
  };

  // ============================================================
  // FORM SUBMISSION
  // Creates the recipe in Convex and uploads its optional
  // photograph to Convex Storage.
  // ============================================================

  const handleSubmit = async (event: React.FormEvent) => {
    // Prevent the browser from refreshing the page.
    event.preventDefault();

    // Prevent multiple submissions while an operation is running.
    if (busy) return;

    // Start the loading state and clear previous errors.
    setBusy(true);
    setError(null);

    try {
      // Reuse an existing recipe ID if the previous photo upload failed.
      let recipeId = createdRecipeId;

      // ========================================================
      // STEP 1: CREATE THE RECIPE
      // Only creates a recipe if one has not already been created.
      // ========================================================

      if (!recipeId) {
        const result = await createRecipe({
          token: props.token,
          title,
          description,
          category,
          cuisine,
          difficulty,
          prepMinutes: parseMinutes(prepMinutes),
          cookMinutes: parseMinutes(cookMinutes),
          servings: parseMinutes(servings),
          emoji,
          ingredients: splitLines(ingredients),
          steps: splitLines(steps),
        });

        // Display any error returned by the Convex mutation.
        if ("error" in result) {
          setError(
            result.error ?? "Something went wrong. Please try again."
          );
          return;
        }

        // Store the new recipe ID for the photo upload.
        setCreatedRecipeId(result.recipeId);
        recipeId = result.recipeId;
      }

      // ========================================================
      // STEP 2: UPLOAD THE PHOTO
      // Uploads the selected photograph to Convex Storage
      // and attaches it to the newly created recipe.
      // ========================================================

      if (imageFile) {

        // Requests a temporary upload URL from Convex.
        const uploadUrl = await generateUploadUrl({
          token: props.token,
        });

        // Sends the selected image file to Convex Storage.
        const response = await fetch(uploadUrl, {
          method: "POST",
          headers: {
            "Content-Type": imageFile.type,
          },
          body: imageFile,
        });

        // Stop if the upload request was unsuccessful.
        if (!response.ok) {
          throw new Error(
            "The photo could not be uploaded. Please try again."
          );
        }

        // Retrieves the Storage ID returned by Convex.
        const uploaded = (await response.json()) as {
          storageId: Id<"_storage">;
        };

        // Attaches the uploaded photograph to the recipe.
        await setRecipeImage({
          token: props.token,
          recipeId,
          storageId: uploaded.storageId,
        });
      }

      // ========================================================
      // STEP 3: COMPLETE SUBMISSION
      // Returns the user to the previous page after the
      // recipe and optional photograph have been saved.
      // ========================================================

      props.onDone();

    } catch (err) {
      // Displays an error if recipe creation or photo upload fails.
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      // Stop the loading state after submission finishes.
      setBusy(false);
    }
  };

  // ============================================================
  // SUGGEST RECIPE PAGE LAYOUT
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

      {/* ======================================================
          PAGE INTRODUCTION
          Explains the purpose of the recipe suggestion page.
          ====================================================== */}

      <section className="page-band">
        <div className="form-inner" style={{ textAlign: "center" }}>

          <h1 className="display-heading">
            <span className="tone">Suggest</span> a Dish
          </h1>

          <p className="hero-sub">
            Share a meal with the RecipeRush community — it will appear under
            Community Uploads, searchable right away.
          </p>

          {/* Main recipe submission form card. */}
          <div
            className="form-card soft-card"
            style={{ marginTop: 32, textAlign: "left" }}
          >
            <span className="card-tab">New recipe card</span>

            <form onSubmit={handleSubmit}>

              {/* ==================================================
                  BASIC RECIPE INFORMATION
                  Collects the recipe name and description.
                  ================================================== */}

              <label className="field">
                <span>Dish name</span>

                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Curry Duck and Rice"
                  minLength={3}
                  required
                  disabled={createdRecipeId !== null}
                />
              </label>

              <label>
                <span>Description</span>

                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="One or two sentences to sell your dish"
                  required
                  disabled={createdRecipeId !== null}
                />
              </label>

              {/* ==================================================
                  RECIPE CATEGORY, CUISINE AND DIFFICULTY
                  Allows users to describe the type and origin
                  of their dish and select its difficulty level.
                  ================================================== */}

              <div className="field-row">

                <label>
                  <span>Category</span>

                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Pick or type one"
                    list="category-options"
                    required
                    disabled={createdRecipeId !== null}
                  />

                  {/* Suggestions from existing recipe categories. */}
                  <datalist id="category-options">
                    {categories.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </label>

                <label>
                  <span>Cuisine</span>

                  <input
                    type="text"
                    value={cuisine}
                    onChange={(e) => setCuisine(e.target.value)}
                    placeholder="e.g. Trinidadian"
                    required
                    disabled={createdRecipeId !== null}
                  />
                </label>

                <label>
                  <span>Difficulty</span>

                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    disabled={createdRecipeId !== null}
                  >
                    {["Easy", "Medium", "Hard"].map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </select>
                </label>

              </div>

              {/* ==================================================
                  PREPARATION TIME, COOKING TIME AND SERVINGS
                  Collects the time needed to prepare and cook
                  the recipe and the number of servings.
                  ================================================== */}

              <div className="field-row">

                <label>
                  <span>Prep (min)</span>

                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={prepMinutes}
                    onChange={(e) => setPrepMinutes(e.target.value)}
                    required
                    disabled={createdRecipeId !== null}
                  />
                </label>

                <label>
                  <span>Cook (min)</span>

                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={cookMinutes}
                    onChange={(e) => setCookMinutes(e.target.value)}
                    required
                    disabled={createdRecipeId !== null}
                  />
                </label>

                <label>
                  <span>Servings</span>

                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={servings}
                    onChange={(e) => setServings(e.target.value)}
                    required
                    disabled={createdRecipeId !== null}
                  />
                </label>

              </div>

              {/* ==================================================
                  RECIPE EMOJI SELECTION
                  Lets the user choose an emoji to represent
                  the dish when no photograph is provided.
                  ================================================== */}

              <span className="emoji-label" id="dish-emoji-label">
                Pick a dish image
              </span>

              <div
                className="emoji-pick"
                role="radiogroup"
                aria-labelledby="dish-emoji-label"
              >
                {EMOJI_CHOICES.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    role="radio"
                    aria-checked={emoji === choice}
                    className={emoji === choice ? "picked" : ""}
                    onClick={() => setEmoji(choice)}
                    disabled={createdRecipeId !== null}
                  >
                    {choice}
                  </button>
                ))}
              </div>

              {/* ==================================================
                  OPTIONAL FOOD PHOTO UPLOAD
                  Allows the user to select a photograph from
                  their computer. The image is uploaded to
                  Convex Storage when the form is submitted.
                  ================================================== */}

              <label className="field">
                <span>Upload a food photo (optional)</span>

                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  disabled={busy}
                />

                <small>Choose an image file up to 5 MB.</small>
              </label>

              {/* Displays a preview of the selected photograph. */}
              {imagePreview && (
                <div style={{ margin: "12px 0" }}>

                  <img
                    src={imagePreview}
                    alt="Preview of your selected dish"
                    style={{
                      display: "block",
                      width: "100%",
                      maxWidth: 320,
                      maxHeight: 240,
                      objectFit: "cover",
                      borderRadius: 12,
                    }}
                  />

                  {/* Allows the user to remove the selected photo. */}
                  <button
                    type="button"
                    className="nav-link"
                    onClick={() => setImageFile(null)}
                    disabled={busy}
                    style={{ marginTop: 8 }}
                  >
                    Remove photo
                  </button>

                </div>
              )}

              {/* ==================================================
                  RECIPE INGREDIENTS
                  Users enter each ingredient on a separate line.
                  ================================================== */}

              <label>
                <span>Ingredients — one per line</span>

                <textarea
                  value={ingredients}
                  onChange={(e) => setIngredients(e.target.value)}
                  placeholder={"2 cups rice\n1 onion, chopped\n…"}
                  rows={4}
                  required
                  disabled={createdRecipeId !== null}
                />
              </label>

              {/* ==================================================
                  COOKING INSTRUCTIONS
                  Users enter each cooking step on a separate line.
                  ================================================== */}

              <label>
                <span>Steps — one per line</span>

                <textarea
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                  placeholder={
                    "Season and brown the meat\nAdd liquid and simmer for 30 minutes\n…"
                  }
                  rows={4}
                  required
                  disabled={createdRecipeId !== null}
                />
              </label>

              {/* Displays any validation, creation or upload errors. */}
              {error !== null && (
                <p className="form-error">{error}</p>
              )}

              {/* ==================================================
                  SUBMIT BUTTON
                  Creates the recipe and uploads its photo.
                  Shows different text while submitting or retrying.
                  ================================================== */}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy}
              >
                {busy
                  ? "Plating up…"
                  : createdRecipeId !== null
                    ? "Retry photo upload"
                    : "Suggest this dish"}
              </button>

            </form>
          </div>
        </div>
      </section>
    </main>
  );
}
