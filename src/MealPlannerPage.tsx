import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import {
  DAY_NAMES,
  MEAL_SLOTS,
  addDays,
  dayLabel,
  dayNumberLabel,
  todayKey,
  weekRangeLabel,
  weekStartKey,
  type MealSlot,
} from "./week";

export function MealPlannerPage(props: {
  token: string;
  week: string;
  onBack: () => void;
  onWeekChange: (week: string) => void;
}) {
  const planData = useQuery(api.planning.getPlan, {
    token: props.token,
    weekStart: props.week,
  });
  const createPlan = useMutation(api.planning.createPlan);
  const assignMeal = useMutation(api.planning.assignMeal);
  const removeMeal = useMutation(api.planning.removeMeal);

  const [picking, setPicking] = useState<{
    day: number;
    slot: MealSlot;
  } | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const pickerRecipes = useQuery(
    api.recipes.searchRecipes,
    picking === null
      ? "skip"
      : { search: search.trim() === "" ? undefined : search },
  );

  const openPicker = (day: number, slot: MealSlot) => {
    setSearch("");
    setError("");
    setPicking({ day, slot });
  };

  const handleCreate = async () => {
    setBusy(true);
    setError("");
    const result = await createPlan({
      token: props.token,
      weekStart: props.week,
    });
    setBusy(false);
    if ("error" in result) {
      setError(result.error ?? "We couldn't create that plan.");
    }
  };

  const handleAssign = async (recipeId: Id<"recipes">) => {
    if (picking === null) {
      return;
    }
    setBusy(true);
    setError("");
    const result = await assignMeal({
      token: props.token,
      weekStart: props.week,
      day: picking.day,
      slot: picking.slot,
      recipeId,
    });
    setBusy(false);
    if ("error" in result) {
      setError(result.error ?? "We couldn't add that meal.");
      return;
    }
    setPicking(null);
  };

  const handleRemove = async (day: number, slot: MealSlot) => {
    setBusy(true);
    setError("");
    const result = await removeMeal({
      token: props.token,
      weekStart: props.week,
      day,
      slot,
    });
    setBusy(false);
    if ("error" in result) {
      setError(result.error ?? "We couldn't remove that meal.");
    }
  };

  const entryFor = (day: number, slot: MealSlot) =>
    planData?.entries.find((entry) => entry.day === day && entry.slot === slot);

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

      <div className="section-inner planner-page">
        <header className="page-header">
          <p className="eyebrow">Week by week</p>
          <h1 className="display-heading">
            Plan your <span className="tone">week</span>
          </h1>
          <p className="hero-sub">
            Put a dish in each slot, swap it when plans change, then turn the
            whole week into one shopping list.
          </p>
        </header>

        <div className="planner-toolbar">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => props.onWeekChange(addDays(props.week, -7))}
          >
            ← Previous week
          </button>

          <div className="planner-toolbar-title">
            <p className="eyebrow">Meal plan</p>
            <strong>{weekRangeLabel(props.week)}</strong>
          </div>

          <div className="planner-toolbar-actions">
            <button
              type="button"
              className="btn btn-outline"
              disabled={props.week === weekStartKey()}
              onClick={() => props.onWeekChange(weekStartKey())}
            >
              This week
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => props.onWeekChange(addDays(props.week, 7))}
            >
              Next week →
            </button>
          </div>
        </div>

        <div className="planner-links">
          <a className="btn btn-primary" href={`#/shopping?week=${props.week}`}>
            🛒 Generate shopping list
          </a>
          <a className="btn btn-outline" href="#/recommendations">
            ✨ Recipe ideas for you
          </a>
        </div>

        {error !== "" && (
          <p role="alert" className="form-error planner-error">
            {error}
          </p>
        )}

        {planData === undefined && (
          <p className="empty-note">Opening your planner…</p>
        )}

        {planData !== undefined && planData.plan === null && (
          <div className="empty-state">
            <h3>No plan for this week yet</h3>
            <p>
              Start a plan and every breakfast, lunch and dinner slot will be
              waiting for you — empty slots stay visible so nothing gets
              forgotten.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleCreate()}
              disabled={busy}
            >
              {busy ? "Setting the table…" : "Create this week's plan"}
            </button>
          </div>
        )}

        {planData !== undefined && planData.plan !== null && (
          <div className="planner-board soft-card">
            <div className="planner-grid">
              {DAY_NAMES.map((name, day) => {
                const date = addDays(props.week, day);
                return (
                  <section
                    key={name}
                    className="planner-day"
                    aria-label={`${name}, ${dayNumberLabel(props.week, day)}`}
                  >
                    <header
                      className={
                        date === todayKey()
                          ? "planner-day-title is-today"
                          : "planner-day-title"
                      }
                    >
                      <span>{dayLabel(props.week, day)}</span>
                      <strong>{dayNumberLabel(props.week, day)}</strong>
                    </header>

                    {MEAL_SLOTS.map((slot) => {
                      const entry = entryFor(day, slot);
                      return (
                        <div key={slot} className="planner-slot">
                          <span className="planner-slot-label">{slot}</span>

                          {entry === undefined ? (
                            <button
                              type="button"
                              className="planner-add"
                              onClick={() => openPicker(day, slot)}
                              disabled={busy}
                            >
                              + Add meal
                            </button>
                          ) : (
                            <>
                              <a
                                className="planner-meal"
                                href={`#/recipe/${entry.recipe._id}`}
                              >
                                <span aria-hidden="true">
                                  {entry.recipe.emoji}
                                </span>{" "}
                                {entry.recipe.title}
                              </a>
                              <span className="planner-slot-actions">
                                <button
                                  type="button"
                                  className="text-link"
                                  onClick={() => openPicker(day, slot)}
                                  disabled={busy}
                                >
                                  Change
                                </button>
                                <button
                                  type="button"
                                  className="remove-link"
                                  onClick={() => void handleRemove(day, slot)}
                                  disabled={busy}
                                >
                                  Remove
                                </button>
                              </span>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {picking !== null && (
        <div
          className="picker-overlay"
          onClick={() => setPicking(null)}
          role="presentation"
        >
          <div
            className="picker-panel soft-card"
            role="dialog"
            aria-modal="true"
            aria-label={`Choose a recipe for ${DAY_NAMES[picking.day]}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="picker-heading">
              <div>
                <p className="eyebrow">{DAY_NAMES[picking.day]}</p>
                <h2 className="section-heading">
                  Pick {picking.slot.toLowerCase()}
                </h2>
              </div>
              <button
                type="button"
                className="picker-close"
                onClick={() => setPicking(null)}
                aria-label="Close recipe picker"
              >
                ✕
              </button>
            </div>

            <div className="searchbar">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search recipes…"
                aria-label="Search recipes to add to your plan"
              />
            </div>

            <div className="picker-list">
              {pickerRecipes === undefined && (
                <p className="empty-note">Finding dishes…</p>
              )}

              {pickerRecipes !== undefined && pickerRecipes.length === 0 && (
                <p className="empty-note">
                  No dishes match that search. Try another name or ingredient.
                </p>
              )}

              {pickerRecipes?.map((recipe) => (
                <button
                  key={recipe._id}
                  type="button"
                  className="picker-result"
                  onClick={() => void handleAssign(recipe._id)}
                  disabled={busy}
                >
                  <span className="picker-emoji" aria-hidden="true">
                    {recipe.emoji}
                  </span>
                  <span className="picker-result-copy">
                    <strong>{recipe.title}</strong>
                    <span>
                      {recipe.category} ·{" "}
                      {recipe.prepMinutes + recipe.cookMinutes} minutes
                    </span>
                  </span>
                  <span className="arrow" aria-hidden="true">
                    →
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
