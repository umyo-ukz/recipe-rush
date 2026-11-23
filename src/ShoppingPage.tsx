import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { addDays, weekRangeLabel, weekStartKey } from "./week";

export function ShoppingPage(props: {
  token: string;
  week: string;
  onBack: () => void;
  onWeekChange: (week: string) => void;
}) {
  const list = useQuery(api.planning.shoppingList, {
    token: props.token,
    weekStart: props.week,
  });
  const setItemChecked = useMutation(api.planning.setItemChecked);
  const clearChecks = useMutation(api.planning.clearChecks);

  const [localChecks, setLocalChecks] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");

  const items = list?.items ?? [];
  const stateKey = (key: string) => `${props.week}|${key}`;
  const checkedFor = (key: string, checked: boolean) =>
    localChecks[stateKey(key)] ?? checked;
  const remaining = items.filter(
    (item) => !checkedFor(item.key, item.checked),
  ).length;

  const toggleItem = async (key: string, checked: boolean) => {
    const keyForState = stateKey(key);
    const next = !checked;
    setLocalChecks((current) => ({ ...current, [keyForState]: next }));
    setError("");

    try {
      const result = await setItemChecked({
        token: props.token,
        weekStart: props.week,
        itemKey: key,
        checked: next,
      });
      if ("error" in result) {
        setError(result.error ?? "We couldn't update that item.");
        setLocalChecks((current) => {
          const copy = { ...current };
          delete copy[keyForState];
          return copy;
        });
      }
    } catch {
      setError("We couldn't update that item. Please try again.");
      setLocalChecks((current) => {
        const copy = { ...current };
        delete copy[keyForState];
        return copy;
      });
    }
  };

  const handleClear = async () => {
    setLocalChecks({});
    setError("");
    const result = await clearChecks({
      token: props.token,
      weekStart: props.week,
    });
    if ("error" in result) {
      setError(result.error ?? "We couldn't reset the list.");
    }
  };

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

      <div className="section-inner shopping-page">
        <header className="page-header">
          <p className="eyebrow">One trip, everything you need</p>
          <h1 className="display-heading">
            Your <span className="tone">shopping list</span>
          </h1>
          <p className="hero-sub">
            Ingredients from every meal you planned this week, combined so the
            same item only appears once. Tick things off as you pick them up.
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
            <p className="eyebrow">Shopping for</p>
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
          <a className="btn btn-outline" href={`#/planner?week=${props.week}`}>
            ← Back to meal plan
          </a>
        </div>

        {error !== "" && (
          <p role="alert" className="form-error planner-error">
            {error}
          </p>
        )}

        {list === undefined && (
          <p className="empty-note">Adding up your ingredients…</p>
        )}

        {list !== undefined && items.length === 0 && (
          <div className="empty-state">
            <h3>Nothing to buy yet</h3>
            <p>
              Add at least one recipe to a meal plan for this week and its
              ingredients will appear here, combined automatically.
            </p>
            <a
              className="btn btn-primary"
              href={`#/planner?week=${props.week}`}
            >
              Plan some meals
            </a>
          </div>
        )}

        {list !== undefined && items.length > 0 && (
          <>
            <div className="shopping-summary">
              <p className="meta-note" aria-live="polite">
                {remaining === 0
                  ? "All done — you're ready to cook."
                  : `${remaining} of ${items.length} ${
                      items.length === 1 ? "item" : "items"
                    } left to pick up`}
              </p>
              <button
                type="button"
                className="remove-link"
                onClick={() => void handleClear()}
              >
                Uncheck all
              </button>
            </div>

            <div className="shopping-card soft-card">
              <ul className="shopping-list">
                {items.map((item) => {
                  const isChecked = checkedFor(item.key, item.checked);
                  return (
                    <li
                      key={item.key}
                      className={isChecked ? "shopping-item is-checked" : "shopping-item"}
                    >
                      <label>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => void toggleItem(item.key, isChecked)}
                        />
                        <span className="shopping-item-copy">
                          <strong>{item.label}</strong>
                          <span className="recipe-meta">
                            {item.amount === "" ? "As needed" : item.amount}
                            {" · "}
                            {item.usedIn.length === 1
                              ? `for ${item.usedIn[0]}`
                              : `in ${item.usedIn.length} meals`}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
