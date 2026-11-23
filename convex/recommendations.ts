import { v } from "convex/values";
import { query } from "./_generated/server";
import type { DatabaseReader } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { withImageUrl } from "./recipes";

type Recommendation = {
  recipe: Doc<"recipes"> & { imageUrl?: string };
  reason: string;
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

function ingredientWords(line: string): string[] {
  return line
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word.length > 3);
}

export const forUser = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null) {
      return [] as Recommendation[];
    }

    const user = await ctx.db.get(userId);
    if (user === null) {
      return [] as Recommendation[];
    }

    const preferences = user.dietaryPreferences ?? [];
    const savedRows = await ctx.db
      .query("savedRecipes")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const savedRecipes: Doc<"recipes">[] = [];
    for (const row of savedRows) {
      const recipe = await ctx.db.get(row.recipeId);
      if (recipe !== null) {
        savedRecipes.push(recipe);
      }
    }

    if (savedRecipes.length === 0 && preferences.length === 0) {
      return [] as Recommendation[];
    }

    const savedIds = new Set(savedRecipes.map((recipe) => recipe._id));
    const categories = new Map<string, number>();
    const cuisines = new Map<string, number>();
    const savedWords = new Set<string>();

    for (const recipe of savedRecipes) {
      categories.set(recipe.category, (categories.get(recipe.category) ?? 0) + 1);
      cuisines.set(recipe.cuisine, (cuisines.get(recipe.cuisine) ?? 0) + 1);
      for (const line of recipe.ingredients) {
        for (const word of ingredientWords(line)) {
          savedWords.add(word);
        }
      }
    }

    const allRecipes = await ctx.db.query("recipes").collect();
    const scored: { recipe: Doc<"recipes">; score: number; reason: string }[] = [];

    for (const recipe of allRecipes) {
      if (savedIds.has(recipe._id)) {
        continue;
      }

      const tags = recipe.dietTags ?? [];
      const matchedPreferences = preferences.filter((tag) => tags.includes(tag));
      if (matchedPreferences.length !== preferences.length) {
        continue;
      }

      const categoryCount = categories.get(recipe.category) ?? 0;
      const cuisineCount = cuisines.get(recipe.cuisine) ?? 0;
      let overlap = 0;
      for (const line of recipe.ingredients) {
        for (const word of ingredientWords(line)) {
          if (savedWords.has(word)) {
            overlap += 1;
          }
        }
      }

      const score =
        matchedPreferences.length * 6 +
        categoryCount * 4 +
        cuisineCount * 3 +
        Math.min(overlap, 8);
      if (score === 0) {
        continue;
      }

      let reason: string;
      if (matchedPreferences.length > 0 && categoryCount > 0) {
        reason = `Fits ${matchedPreferences.join(", ")} and close to meals you saved`;
      } else if (matchedPreferences.length > 0 && cuisineCount > 0) {
        reason = `Fits ${matchedPreferences.join(", ")} and matches your taste`;
      } else if (matchedPreferences.length > 0) {
        reason = `Fits your ${matchedPreferences.join(", ")} preferences`;
      } else if (categoryCount > 0) {
        reason = `You've saved other ${recipe.category.toLowerCase()} dishes`;
      } else if (cuisineCount > 0) {
        reason = `Similar to the ${recipe.cuisine.toLowerCase()} dishes you saved`;
      } else {
        reason = "Uses ingredients from dishes you saved";
      }

      scored.push({ recipe, score, reason });
    }

    scored.sort(
      (a, b) => b.score - a.score || a.recipe.title.localeCompare(b.recipe.title),
    );

    const top = scored.slice(0, 8);
    return await Promise.all(
      top.map(async (entry) => ({
        recipe: await withImageUrl(ctx, entry.recipe),
        reason: entry.reason,
      })),
    );
  },
});
