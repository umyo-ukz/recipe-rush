
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Defines the structure of the RecipeRush database.
// Each table specifies the information that can be stored.
export default defineSchema({

  // ----------------------------------------------------
  // USERS TABLE
  // Stores registered user account information.
  // ----------------------------------------------------
  users: defineTable({
    email: v.string(), // User's email address.
    name: v.string(), // User's display name.
    passwordHash: v.string(), // Hashed password for account security.
    salt: v.string(), // Random value used when hashing the password.

    // Stores the user's selected dietary preferences.
    dietaryPreferences: v.optional(v.array(v.string())),
  })
    // Allows users to be found using their email address.
    .index("by_email", ["email"]),


  // ----------------------------------------------------
  // SESSIONS TABLE
  // Stores login sessions so the application can
  // identify authenticated users.
  // ----------------------------------------------------
  sessions: defineTable({
    userId: v.id("users"), // ID of the user who owns the session.
    token: v.string(), // Unique authentication token.
    createdAt: v.number(), // Time when the session was created.
  })
    // Finds a session using its authentication token.
    .index("by_token", ["token"])

    // Finds all sessions belonging to a particular user.
    .index("by_user", ["userId"]),


  // ----------------------------------------------------
  // RECIPES TABLE
  // Stores featured recipes and community-submitted
  // recipes, including their ingredients and instructions.
  // ----------------------------------------------------
  recipes: defineTable({
    title: v.string(), // Name of the recipe.
    description: v.string(), // Short description of the dish.
    category: v.string(), // Recipe category, such as Breakfast or Dessert.
    cuisine: v.string(), // Cuisine associated with the recipe.
    difficulty: v.string(), // Preparation difficulty: Easy, Medium or Hard.
    prepMinutes: v.number(), // Preparation time in minutes.
    cookMinutes: v.number(), // Cooking time in minutes.
    servings: v.number(), // Number of servings the recipe makes.
    emoji: v.string(), // Emoji displayed when no recipe photo is available.
    ingredients: v.array(v.string()), // List of ingredients required.
    steps: v.array(v.string()), // Cooking instructions in order.

    // Optional dietary tags such as Vegetarian or Vegan.
    dietTags: v.optional(v.array(v.string())),

    // User ID of the person who submitted the recipe.
    // This is optional because built-in featured recipes
    // do not belong to a registered user.
    authorId: v.optional(v.id("users")),

    // Name of the user who submitted the recipe.
    authorName: v.optional(v.string()),

    // Stores an external image URL, such as a Cloudinary URL.
    // Used for developer-added recipe photos.
    imageUrl: v.optional(v.string()),

    // Stores the uploaded recipe photo in Convex File Storage.
    // Used for photos uploaded by users when suggesting dishes.
    imageStorageId: v.optional(v.id("_storage")),
  })
    // Allows recipes to be searched by their category.
    .index("by_category", ["category"]),


  // ----------------------------------------------------
  // SAVED RECIPES TABLE
  // Stores the recipes that users have saved or
  // added to their favourites.
  // ----------------------------------------------------
  savedRecipes: defineTable({
    userId: v.id("users"), // ID of the user who saved the recipe.
    recipeId: v.id("recipes"), // ID of the saved recipe.
    createdAt: v.number(), // Time when the recipe was saved.
  })
    // Finds all saved recipes belonging to a user.
    .index("by_user", ["userId"])

    // Finds a specific saved recipe for a particular user.
    // Helps prevent duplicate favourites.
    .index("by_user_recipe", ["userId", "recipeId"])

    // Finds all users who saved a particular recipe.
    // Also helps remove saved references when a recipe is deleted.
    .index("by_recipe", ["recipeId"]),


  mealPlans: defineTable({
    userId: v.id("users"),
    weekStart: v.string(),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_week", ["userId", "weekStart"]),


  mealPlanEntries: defineTable({
    planId: v.id("mealPlans"),
    userId: v.id("users"),
    weekStart: v.string(),
    day: v.number(),
    slot: v.union(
      v.literal("Breakfast"),
      v.literal("Lunch"),
      v.literal("Dinner"),
    ),
    recipeId: v.id("recipes"),
    createdAt: v.number(),
  })
    .index("by_plan", ["planId"])
    .index("by_plan_slot", ["planId", "day", "slot"])
    .index("by_user_week", ["userId", "weekStart"]),


  shoppingChecks: defineTable({
    userId: v.id("users"),
    weekStart: v.string(),
    itemKey: v.string(),
    checked: v.boolean(),
    updatedAt: v.number(),
  })
    .index("by_user_week", ["userId", "weekStart"])
    .index("by_user_week_item", ["userId", "weekStart", "itemKey"]),
});
