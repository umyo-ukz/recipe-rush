import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";

const EMOJI_CHOICES = ["🍲", "🥘", "🍛", "🥗", "🍜", "🍗", "🥞", "🍰", "🥤", "🐟", "🌮", "🧁"];

export function SuggestPage(props: {
  token: string;
  onDone: () => void;
  onBack: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [difficulty, setDifficulty] = useState("Easy");
  const [prepMinutes, setPrepMinutes] = useState("10");
  const [cookMinutes, setCookMinutes] = useState("15");
  const [servings, setServings] = useState("2");
  const [emoji, setEmoji] = useState("🍲");
  const [ingredients, setIngredients] = useState("");
  const [steps, setSteps] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const categories = useQuery(api.recipes.listCategories, {}) ?? [];
  const createRecipe = useMutation(api.recipes.createRecipe);

  const splitLines = (text: string) =>
    text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "");

  const parseMinutes = (value: string) => {
    const parsed = Number(value);
    return Number.isInteger(parsed) ? parsed : -1;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);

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

    if ("error" in result) {
      setError(result.error ?? "Something went wrong. Please try again.");
      setBusy(false);
      return;
    }
    props.onDone();
  };

  return (
    <main>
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

      <section className="page-band">
        <div className="form-inner" style={{ textAlign: "center" }}>
          <h1 className="display-heading">
            <span className="tone">Suggest</span> a Dish
          </h1>
          <p className="hero-sub">
            Share a meal with the RecipeRush community — it will appear under
            Community Uploads, searchable right away.
          </p>

          <div className="form-card soft-card" style={{ marginTop: 32, textAlign: "left" }}>
          <span className="card-tab">New recipe card</span>
          <form onSubmit={handleSubmit}>
            <label className="field">
              <span>Dish name</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Curry Duck and Rice"
                minLength={3}
                required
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
              />
            </label>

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
                />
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
                />
              </label>

              <label>
                <span>Difficulty</span>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                >
                  {["Easy", "Medium", "Hard"].map((level) => (
                    <option key={level} value={level}>{level}</option>
                  ))}
                </select>
              </label>
            </div>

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
                />
              </label>
            </div>

            <span className="emoji-label" id="dish-emoji-label">Pick a dish image</span>
            <div className="emoji-pick" role="radiogroup" aria-labelledby="dish-emoji-label">
              {EMOJI_CHOICES.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  role="radio"
                  aria-checked={emoji === choice}
                  className={emoji === choice ? "picked" : ""}
                  onClick={() => setEmoji(choice)}
                >
                  {choice}
                </button>
              ))}
            </div>

            <label>
              <span>Ingredients — one per line</span>
              <textarea
                value={ingredients}
                onChange={(e) => setIngredients(e.target.value)}
                placeholder={"2 cups rice\n1 onion, chopped\n…"}
                rows={4}
                required
              />
            </label>

            <label>
              <span>Steps — one per line</span>
              <textarea
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
                placeholder={"Season and brown the meat\nAdd liquid and simmer for 30 minutes\n…"}
                rows={4}
                required
              />
            </label>

            {error !== null && <p className="form-error">{error}</p>}

            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Plating up…" : "Suggest this dish"}
            </button>
          </form>
          </div>
        </div>
      </section>
    </main>
  );
}