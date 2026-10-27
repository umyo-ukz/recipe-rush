import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    email: v.string(),
    name: v.string(),
    passwordHash: v.string(),
    salt: v.string(),
    dietaryPreferences: v.optional(v.array(v.string())),
  })
    .index("by_email", ["email"]),

  sessions: defineTable({
    userId: v.id("users"),
    token: v.string(),
    createdAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_user", ["userId"]),

  recipes: defineTable({
    title: v.string(),
    description: v.string(),
    category: v.string(),
    cuisine: v.string(),
    difficulty: v.string(),
    prepMinutes: v.number(),
    cookMinutes: v.number(),
    servings: v.number(),
    emoji: v.string(),
    ingredients: v.array(v.string()),
    steps: v.array(v.string()),
    dietTags: v.optional(v.array(v.string())),
    authorId: v.optional(v.id("users")),
    authorName: v.optional(v.string()),
  })
    .index("by_category", ["category"]),

  savedRecipes: defineTable({
    userId: v.id("users"),
    recipeId: v.id("recipes"),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_recipe", ["userId", "recipeId"]),
});