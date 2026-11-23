import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { DatabaseReader } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { withImageUrl } from "./recipes";

const slotValidator = v.union(
  v.literal("Breakfast"),
  v.literal("Lunch"),
  v.literal("Dinner"),
);

type MealSlot = "Breakfast" | "Lunch" | "Dinner";

type PlanEntry = {
  entryId: Id<"mealPlanEntries">;
  day: number;
  slot: MealSlot;
  recipe: Doc<"recipes"> & { imageUrl?: string };
};

type ShoppingItem = {
  key: string;
  label: string;
  amount: string;
  usedIn: string[];
  checked: boolean;
};

const UNIT_ALIASES: Record<string, string> = {
  tsp: "tsp",
  tsps: "tsp",
  teaspoon: "tsp",
  teaspoons: "tsp",
  tbsp: "tbsp",
  tbsps: "tbsp",
  tablespoon: "tbsp",
  tablespoons: "tbsp",
  cup: "cup",
  cups: "cup",
  g: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  kilogram: "kg",
  kilograms: "kg",
  ml: "ml",
  l: "l",
  oz: "oz",
  ounce: "oz",
  ounces: "oz",
  lb: "lb",
  lbs: "lb",
  pound: "lb",
  pounds: "lb",
  clove: "clove",
  cloves: "clove",
  slice: "slice",
  slices: "slice",
  can: "can",
  cans: "can",
  piece: "piece",
  pieces: "piece",
  pinch: "pinch",
  pinches: "pinch",
};

async function userIdForToken(
  db: DatabaseReader,
  token: string,
): Promise<Id<"users"> | null> {
  const session = await db
    .query("sessions")
    .withIndex("by_token", (q) => q.eq("token", token))
    .unique();
  return session === null ? null : session.userId;
}

function isValidWeek(weekStart: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(weekStart) &&
    !Number.isNaN(new Date(`${weekStart}T12:00:00`).getTime())
  );
}

async function planForWeek(
  db: DatabaseReader,
  userId: Id<"users">,
  weekStart: string,
) {
  return await db
    .query("mealPlans")
    .withIndex("by_user_week", (q) =>
      q.eq("userId", userId).eq("weekStart", weekStart),
    )
    .unique();
}

function parseQuantity(value: string): number | null {
  let total = 0;
  for (const part of value.split(/\s+/)) {
    if (part.includes("/")) {
      const [whole, fraction] = part.split("/");
      const numerator = Number(whole);
      const denominator = Number(fraction);
      if (
        !Number.isFinite(numerator) ||
        !Number.isFinite(denominator) ||
        denominator === 0
      ) {
        return null;
      }
      total += numerator / denominator;
    } else {
      const amount = Number(part);
      if (!Number.isFinite(amount)) {
        return null;
      }
      total += amount;
    }
  }
  return total;
}

function normalizeKey(value: string): string {
  let key = value
    .split(",")[0]
    .replace(/\(.*?\)/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (key.endsWith("ies") && key.length > 4) {
    key = `${key.slice(0, -3)}y`;
  } else if (
    key.endsWith("s") &&
    !key.endsWith("ss") &&
    !key.endsWith("us") &&
    key.length > 3
  ) {
    key = key.slice(0, -1);
  }
  return key;
}

function parseIngredient(line: string) {
  const trimmed = line.trim();
  const match = /^(\d+(?:\s+\d+\/\d+|\/\d+|\.\d+)?)\s+(\S+)\s*(.*)$/.exec(
    trimmed,
  );

  if (match === null) {
    const label = trimmed.split(",")[0].trim();
    return {
      key: normalizeKey(trimmed),
      label,
      quantity: null,
      unit: "",
      note: trimmed.includes(",")
        ? trimmed.slice(trimmed.indexOf(",") + 1).trim()
        : null,
    };
  }

  const quantity = parseQuantity(match[1]);
  const word = match[2].toLowerCase().replace(/[.,]$/, "");
  const unit = UNIT_ALIASES[word] ?? "";
  const item = (unit === "" ? `${match[2]} ${match[3]}` : match[3]).trim();
  const note = item.includes(",")
    ? item.slice(item.indexOf(",") + 1).trim()
    : null;

  return {
    key: normalizeKey(item),
    label: item.split(",")[0].trim(),
    quantity,
    unit,
    note,
  };
}

function formatQuantity(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export const getPlan = query({
  args: { token: v.string(), weekStart: v.string() },
  handler: async (ctx, { token, weekStart }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null || !isValidWeek(weekStart)) {
      return { plan: null, entries: [] as PlanEntry[] };
    }

    const plan = await planForWeek(ctx.db, userId, weekStart);
    if (plan === null) {
      return { plan: null, entries: [] as PlanEntry[] };
    }

    const rows = await ctx.db
      .query("mealPlanEntries")
      .withIndex("by_plan", (q) => q.eq("planId", plan._id))
      .collect();

    const entries: PlanEntry[] = [];
    for (const row of rows) {
      const recipe = await ctx.db.get(row.recipeId);
      if (recipe === null) {
        continue;
      }
      entries.push({
        entryId: row._id,
        day: row.day,
        slot: row.slot,
        recipe: await withImageUrl(ctx, recipe),
      });
    }

    return { plan, entries };
  },
});

export const createPlan = mutation({
  args: { token: v.string(), weekStart: v.string() },
  handler: async (ctx, { token, weekStart }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null) {
      return { error: "You must be logged in to create a meal plan." };
    }
    if (!isValidWeek(weekStart)) {
      return { error: "Choose a valid week for your meal plan." };
    }

    const existing = await planForWeek(ctx.db, userId, weekStart);
    if (existing !== null) {
      return {};
    }

    await ctx.db.insert("mealPlans", {
      userId,
      weekStart,
      createdAt: Date.now(),
    });
    return {};
  },
});

export const assignMeal = mutation({
  args: {
    token: v.string(),
    weekStart: v.string(),
    day: v.number(),
    slot: slotValidator,
    recipeId: v.id("recipes"),
  },
  handler: async (ctx, { token, weekStart, day, slot, recipeId }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null) {
      return { error: "You must be logged in to plan meals." };
    }
    if (!isValidWeek(weekStart) || day < 0 || day > 6) {
      return { error: "Choose a valid day for this meal." };
    }
    if ((await ctx.db.get(recipeId)) === null) {
      return { error: "That recipe no longer exists." };
    }

    const plan = await planForWeek(ctx.db, userId, weekStart);
    const planId =
      plan === null
        ? await ctx.db.insert("mealPlans", {
            userId,
            weekStart,
            createdAt: Date.now(),
          })
        : plan._id;

    const existing = await ctx.db
      .query("mealPlanEntries")
      .withIndex("by_plan_slot", (q) =>
        q.eq("planId", planId).eq("day", day).eq("slot", slot),
      )
      .unique();

    if (existing === null) {
      await ctx.db.insert("mealPlanEntries", {
        planId,
        userId,
        weekStart,
        day,
        slot,
        recipeId,
        createdAt: Date.now(),
      });
    } else {
      await ctx.db.patch(existing._id, { recipeId, createdAt: Date.now() });
    }
    return {};
  },
});

export const removeMeal = mutation({
  args: {
    token: v.string(),
    weekStart: v.string(),
    day: v.number(),
    slot: slotValidator,
  },
  handler: async (ctx, { token, weekStart, day, slot }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null) {
      return { error: "You must be logged in to change a meal plan." };
    }

    const plan = await planForWeek(ctx.db, userId, weekStart);
    if (plan === null) {
      return {};
    }

    const existing = await ctx.db
      .query("mealPlanEntries")
      .withIndex("by_plan_slot", (q) =>
        q.eq("planId", plan._id).eq("day", day).eq("slot", slot),
      )
      .unique();

    if (existing !== null) {
      await ctx.db.delete(existing._id);
    }
    return {};
  },
});

export const shoppingList = query({
  args: { token: v.string(), weekStart: v.string() },
  handler: async (ctx, { token, weekStart }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null || !isValidWeek(weekStart)) {
      return { items: [] as ShoppingItem[] };
    }

    const plan = await planForWeek(ctx.db, userId, weekStart);
    if (plan === null) {
      return { items: [] as ShoppingItem[] };
    }

    const rows = await ctx.db
      .query("mealPlanEntries")
      .withIndex("by_plan", (q) => q.eq("planId", plan._id))
      .collect();

    const grouped = new Map<
      string,
      {
        key: string;
        label: string;
        amounts: Map<string, number>;
        notes: Set<string>;
        usedIn: Set<string>;
      }
    >();

    for (const row of rows) {
      const recipe = await ctx.db.get(row.recipeId);
      if (recipe === null) {
        continue;
      }
      for (const line of recipe.ingredients) {
        const parsed = parseIngredient(line);
        if (parsed.key === "") {
          continue;
        }
        let group = grouped.get(parsed.key);
        if (group === undefined) {
          group = {
            key: parsed.key,
            label: parsed.label,
            amounts: new Map<string, number>(),
            notes: new Set<string>(),
            usedIn: new Set<string>(),
          };
          grouped.set(parsed.key, group);
        }
        if (parsed.quantity !== null) {
          group.amounts.set(
            parsed.unit,
            (group.amounts.get(parsed.unit) ?? 0) + parsed.quantity,
          );
        } else if (parsed.note !== null) {
          group.notes.add(parsed.note);
        }
        group.usedIn.add(recipe.title);
      }
    }

    const checks = await ctx.db
      .query("shoppingChecks")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", userId).eq("weekStart", weekStart),
      )
      .collect();
    const checkedKeys = new Set(
      checks.filter((check) => check.checked).map((check) => check.itemKey),
    );

    const items: ShoppingItem[] = Array.from(grouped.values())
      .map((group) => {
        const amounts: string[] = [];
        for (const [unit, quantity] of group.amounts) {
          amounts.push(
            `${formatQuantity(quantity)}${unit === "" ? "" : ` ${unit}`}`,
          );
        }
        amounts.push(...group.notes);
        const label =
          group.label.charAt(0).toUpperCase() + group.label.slice(1);
        return {
          key: group.key,
          label,
          amount: amounts.join(", "),
          usedIn: Array.from(group.usedIn).sort(),
          checked: checkedKeys.has(group.key),
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));

    return { items };
  },
});

export const setItemChecked = mutation({
  args: {
    token: v.string(),
    weekStart: v.string(),
    itemKey: v.string(),
    checked: v.boolean(),
  },
  handler: async (ctx, { token, weekStart, itemKey, checked }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null || !isValidWeek(weekStart) || itemKey.trim() === "") {
      return { error: "You must be logged in to update your shopping list." };
    }

    const existing = await ctx.db
      .query("shoppingChecks")
      .withIndex("by_user_week_item", (q) =>
        q
          .eq("userId", userId)
          .eq("weekStart", weekStart)
          .eq("itemKey", itemKey),
      )
      .unique();

    if (checked) {
      if (existing === null) {
        await ctx.db.insert("shoppingChecks", {
          userId,
          weekStart,
          itemKey,
          checked: true,
          updatedAt: Date.now(),
        });
      } else if (!existing.checked) {
        await ctx.db.patch(existing._id, { checked: true, updatedAt: Date.now() });
      }
    } else if (existing !== null) {
      await ctx.db.delete(existing._id);
    }
    return {};
  },
});

export const clearChecks = mutation({
  args: { token: v.string(), weekStart: v.string() },
  handler: async (ctx, { token, weekStart }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null) {
      return { error: "You must be logged in to update your shopping list." };
    }

    const checks = await ctx.db
      .query("shoppingChecks")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", userId).eq("weekStart", weekStart),
      )
      .collect();
    for (const check of checks) {
      await ctx.db.delete(check._id);
    }
    return {};
  },
});
