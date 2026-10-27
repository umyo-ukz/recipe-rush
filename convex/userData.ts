import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { DatabaseReader } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

export const DIETARY_TAGS = [
  "Vegetarian",
  "Vegan",
  "Gluten-Free",
  "Dairy-Free",
  "Nut-Free",
] as const;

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

export const listSavedIds = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null) {
      return [];
    }
    const saved = await ctx.db
      .query("savedRecipes")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const ids: Id<"recipes">[] = [];
    for (const row of [...saved].sort((a, b) => b.createdAt - a.createdAt)) {
      const recipe = await ctx.db.get(row.recipeId);
      if (recipe !== null) {
        ids.push(row.recipeId);
      }
    }
    return ids;
  },
});

export const listSavedRecipes = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null) {
      return { error: "You must be logged in to see your saved recipes." };
    }
    const saved = await ctx.db
      .query("savedRecipes")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const entries: {
      savedId: Id<"savedRecipes">;
      createdAt: number;
      recipe: Doc<"recipes">;
    }[] = [];
    for (const row of [...saved].sort((a, b) => b.createdAt - a.createdAt)) {
      const recipe = await ctx.db.get(row.recipeId);
      if (recipe !== null) {
        entries.push({ savedId: row._id, createdAt: row.createdAt, recipe });
      }
    }
    return { entries };
  },
});

export const saveRecipe = mutation({
  args: { token: v.string(), recipeId: v.id("recipes") },
  handler: async (ctx, { token, recipeId }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null) {
      return { error: "You must be logged in to save recipes." };
    }
    const recipe = await ctx.db.get(recipeId);
    if (recipe === null) {
      return { error: "That recipe no longer exists." };
    }

    const stale = await ctx.db
      .query("savedRecipes")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    for (const row of stale) {
      if ((await ctx.db.get(row.recipeId)) === null) {
        await ctx.db.delete(row._id);
      }
    }

    const existing = await ctx.db
      .query("savedRecipes")
      .withIndex("by_user_recipe", (q) =>
        q.eq("userId", userId).eq("recipeId", recipeId),
      )
      .unique();
    if (existing === null) {
      await ctx.db.insert("savedRecipes", {
        userId,
        recipeId,
        createdAt: Date.now(),
      });
    }
    return {};
  },
});

export const unsaveRecipe = mutation({
  args: { token: v.string(), recipeId: v.id("recipes") },
  handler: async (ctx, { token, recipeId }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null) {
      return { error: "You must be logged in to manage saved recipes." };
    }
    const existing = await ctx.db
      .query("savedRecipes")
      .withIndex("by_user_recipe", (q) =>
        q.eq("userId", userId).eq("recipeId", recipeId),
      )
      .unique();
    if (existing !== null) {
      await ctx.db.delete(existing._id);
    }
    return {};
  },
});

export const updateDietaryPreferences = mutation({
  args: { token: v.string(), tags: v.array(v.string()) },
  handler: async (ctx, { token, tags }) => {
    const userId = await userIdForToken(ctx.db, token);
    if (userId === null) {
      return { error: "You must be logged in to set dietary preferences." };
    }
    const allowed = new Set<string>(DIETARY_TAGS);
    const preferences: string[] = [];
    for (const tag of tags) {
      if (!allowed.has(tag)) {
        return { error: `"${tag}" is not a dietary preference we support.` };
      }
      if (!preferences.includes(tag)) {
        preferences.push(tag);
      }
    }
    await ctx.db.patch(userId, { dietaryPreferences: preferences });
    return { preferences };
  },
});