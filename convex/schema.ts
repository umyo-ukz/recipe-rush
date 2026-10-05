import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    email: v.string(), // stored lowercase and trimmed
    name: v.string(),
    passwordHash: v.string(), // PBKDF2-SHA256 hex hash
    salt: v.string(), // PBKDF2 salt, hex
  })
    .index("by_email", ["email"]),

  sessions: defineTable({
    userId: v.id("users"),
    token: v.string(), // random 32-byte hex token, given to the client
    createdAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_user", ["userId"]),

  recipes: defineTable({
    title: v.string(),
    description: v.string(),
    category: v.string(), // e.g. Breakfast, Main Dish, Dessert, Drinks, Salad, Snack, Soup
    cuisine: v.string(),
    difficulty: v.string(), // Easy | Medium | Hard
    prepMinutes: v.number(),
    cookMinutes: v.number(),
    servings: v.number(),
    emoji: v.string(), // placeholder image for the card
    ingredients: v.array(v.string()),
    steps: v.array(v.string()),
    // User uploads carry an author; built-in (featured) dishes have none.
    authorId: v.optional(v.id("users")),
    authorName: v.optional(v.string()),
  })
    .index("by_category", ["category"]),
});