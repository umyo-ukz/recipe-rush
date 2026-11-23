
import { v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { hashPassword, randomHex } from "./auth";
import type { Doc, Id } from "./_generated/dataModel";

// ----------------------------------------------------
// DIETARY KEYWORDS
// These regular expressions check recipe ingredients
// for foods that belong to different dietary groups.
// The "i" flag makes the matching case-insensitive.
// ----------------------------------------------------

const MEAT_KEYWORDS =
  /\b(chicken|chickens|beef|pork|bacon|ham|sausage|sausages|turkey|lamb|steak|duck|chorizo|salami|meat|pepperoni|oxtail|goat)\b/i;

const FISH_KEYWORDS =
  /\b(salmon|tuna|fish|shrimp|prawn|prawns|anchov|crab|lobster|mussels|sardine|sardines|cod|haddock|octopus|squid)\b/i;

const DAIRY_KEYWORDS =
  /\b(milk|cheese|cheeses|butter|cream|yogurt|yoghurt|mozzarella|parmesan|feta|pecorino|cheddar|whey|ghee|custard)\b/i;

const EGG_KEYWORDS = /\b(eggs?|mayonnaise|mayo|aioli)\b/i;

const GLUTEN_KEYWORDS =
  /\b(flour|pasta|spaghetti|noodle|noodles|bread|tortilla|tortillas|orzo|wheat|soy sauce|couscous|baguette|roti|dumpling|dumplings|cracker|crackers|panko|naan|bulgur|barley|rye|pastry|biscuit|biscuits|oat|oats)\b/i;

const NUT_KEYWORDS =
  /\b(peanuts?|cashews?|almonds?|walnuts?|pecans?|hazelnuts?|pistachios?|macadamia|nut|nuts)\b/i;

const HONEY_KEYWORDS = /\bhoney\b/i;


// ----------------------------------------------------
// RECIPE IMAGE HANDLING
// Checks where a recipe image is stored and retrieves
// its URL so the frontend can display the image.
// Convex Storage is used for uploaded user photos.
// Cloudinary URLs are used for developer-added photos.
// ----------------------------------------------------

export async function withImageUrl(ctx: QueryCtx, recipe: Doc<"recipes">) {
  const imageUrl = recipe.imageStorageId
    ? await ctx.storage.getUrl(recipe.imageStorageId)
    : recipe.imageUrl;

  return {
    ...recipe,
    imageUrl: imageUrl ?? undefined,
  };
}


// ----------------------------------------------------
// AUTOMATIC DIETARY TAGS
// Checks the ingredients and creates dietary tags
// such as Vegetarian, Vegan and Gluten-Free.
// These tags are saved with each recipe.
// ----------------------------------------------------

export function deriveDietTags(ingredients: string[]): string[] {
  // Combine all ingredients into one string for checking.
  const list = ingredients.join("\n");

  // Check whether the ingredients contain restricted foods.
  const hasMeat = MEAT_KEYWORDS.test(list);
  const hasFish = FISH_KEYWORDS.test(list);
  const hasDairy = DAIRY_KEYWORDS.test(list);
  const hasEgg = EGG_KEYWORDS.test(list);
  const hasGluten = GLUTEN_KEYWORDS.test(list);
  const hasNuts = NUT_KEYWORDS.test(list);
  const hasHoney = HONEY_KEYWORDS.test(list);

  // Build the list of dietary tags for this recipe.
  const tags: string[] = [];

  // A recipe without meat or fish can be vegetarian.
  if (!hasMeat && !hasFish) {
    tags.push("Vegetarian");

    // A vegan recipe must also contain no dairy, eggs or honey.
    if (!hasDairy && !hasEgg && !hasHoney) {
      tags.push("Vegan");
    }
  }

  // Add other dietary tags when the ingredients qualify.
  if (!hasGluten) tags.push("Gluten-Free");
  if (!hasDairy) tags.push("Dairy-Free");
  if (!hasNuts) tags.push("Nut-Free");

  return tags;
}


// ----------------------------------------------------
// SEARCH RECIPES
// Retrieves recipes and allows them to be filtered by:
// - Search term
// - Recipe category
// - Dietary preferences
// - Featured or community recipes
// ----------------------------------------------------

export const searchRecipes = query({
  args: {
    search: v.optional(v.string()),
    category: v.optional(v.string()),
    dietaryPreferences: v.optional(v.array(v.string())),
    source: v.optional(v.union(v.literal("featured"), v.literal("community"))),
  },

  handler: async (ctx, { search, category, dietaryPreferences, source }) => {
    let results;

    // Use the category index when a category is selected.
    // Otherwise, retrieve all recipes.
    if (category) {
      results = await ctx.db
        .query("recipes")
        .withIndex("by_category", (q) => q.eq("category", category))
        .collect();
    } else {
      results = await ctx.db.query("recipes").collect();
    }

    // Separate built-in featured recipes from user submissions.
    if (source === "featured") {
      results = results.filter((recipe) => recipe.authorId === undefined);
    } else if (source === "community") {
      results = results.filter((recipe) => recipe.authorId !== undefined);
    }

    // Only show recipes that contain every selected dietary tag.
    const preferences = dietaryPreferences ?? [];
    if (preferences.length > 0) {
      results = results.filter((recipe) =>
        preferences.every((tag) => (recipe.dietTags ?? []).includes(tag)),
      );
    }

    // Apply the search term when one was provided.
    // Search through the title, description and ingredients.
    const term = search?.trim().toLowerCase() ?? "";
    if (term !== "") {
      results = results.filter(
        (recipe) =>
          recipe.title.toLowerCase().includes(term) ||
          recipe.description.toLowerCase().includes(term) ||
          recipe.ingredients.some((ingredient) => ingredient.toLowerCase().includes(term)),
      );
    }

    // Return recipes with their uploaded image URLs.
    return await Promise.all(results.map((recipe) => withImageUrl(ctx, recipe)));
  },
});


// ----------------------------------------------------
// SEARCH BY PANTRY INGREDIENTS
// Finds recipes that contain ingredients entered by
// the user on the My Pantry page.
// Recipes with more matching ingredients appear first.
// ----------------------------------------------------

export const searchByIngredients = query({
  args: {
    ingredients: v.array(v.string()),
    dietaryPreferences: v.optional(v.array(v.string())),
  },

  handler: async (ctx, { ingredients, dietaryPreferences }) => {
    // Retrieve all recipes before checking their ingredients.
    let recipes = await ctx.db.query("recipes").collect();

    // Apply the user's dietary preferences if selected.
    const preferences = dietaryPreferences ?? [];
    if (preferences.length > 0) {
      recipes = recipes.filter((recipe) =>
        preferences.every((tag) => (recipe.dietTags ?? []).includes(tag)),
      );
    }

    // Split ingredient entries when users enter multiple items
    // separated by commas, semicolons or the word "and".
    // Convert everything to lowercase for easier matching.
    const terms = ingredients
      .flatMap((entry) => entry.split(/[,;]|\band\b/i))
      .map((term) => term.trim().toLowerCase())
      .filter((term) => term !== "");

    // Check which recipe ingredients match the user's pantry.
    const matches = recipes
      .map((recipe) => {
        const matched: string[] = [];

        for (const term of terms) {
          const hit = recipe.ingredients.find(
            (line) => line.toLowerCase().includes(term),
          );

          // Add a matching ingredient only once.
          if (hit !== undefined && !matched.includes(hit)) {
            matched.push(hit);
          }
        }

        return {
          recipe,
          matchedCount: matched.length,
          matchedIngredients: matched,
        };
      })

      // Ignore recipes that do not match any pantry ingredients.
      .filter((entry) => entry.matchedCount > 0);

    // Sort recipes by:
    // 1. Most matching ingredients.
    // 2. Fewest total ingredients.
    // 3. Recipe title alphabetically.
    matches.sort(
      (a, b) =>
        b.matchedCount - a.matchedCount ||
        a.recipe.ingredients.length - b.recipe.ingredients.length ||
        a.recipe.title.localeCompare(b.recipe.title),
    );

    // Include each matching recipe's uploaded image URL.
    return await Promise.all(
      matches.map(async (entry) => ({
        ...entry,
        recipe: await withImageUrl(ctx, entry.recipe),
      })),
    );
  },
});


// ----------------------------------------------------
// LIST RECIPE CATEGORIES
// Retrieves all recipe categories, removes duplicates
// and sorts the category names alphabetically.
// ----------------------------------------------------

export const listCategories = query({
  args: {},
  handler: async (ctx) => {
    const recipes = await ctx.db.query("recipes").collect();

    return Array.from(new Set(recipes.map((recipe) => recipe.category))).sort();
  },
});


// ----------------------------------------------------
// GET ONE RECIPE
// Retrieves a single recipe using its database ID.
// Returns null if the recipe does not exist.
// Also retrieves the recipe's image URL.
// ----------------------------------------------------

export const getRecipe = query({
  args: { recipeId: v.id("recipes") },

  handler: async (ctx, { recipeId }) => {
    const recipe = await ctx.db.get(recipeId);

    if (recipe === null) {
      return null;
    }

    return await withImageUrl(ctx, recipe);
  },
});


// ----------------------------------------------------
// GENERATE RECIPE IMAGE UPLOAD URL
// Creates a temporary Convex Storage upload URL.
// The user must be logged in before uploading a photo.
// ----------------------------------------------------

export const generateRecipeUploadUrl = mutation({
  args: { token: v.string() },

  handler: async (ctx, { token }) => {
    // Find the user's active session using their token.
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", token))
      .unique();

    // Retrieve the account connected to that session.
    const user = session === null ? null : await ctx.db.get(session.userId);

    if (user === null) {
      throw new Error("You must be logged in to upload a recipe photo.");
    }

    // Generate a temporary URL for uploading the image.
    return await ctx.storage.generateUploadUrl();
  },
});


// ----------------------------------------------------
// SET RECIPE IMAGE
// Saves an uploaded Convex Storage image against a
// recipe submitted by the currently logged-in user.
// Also removes the previous uploaded image if replaced.
// ----------------------------------------------------

export const setRecipeImage = mutation({
  args: {
    token: v.string(),
    recipeId: v.id("recipes"),
    storageId: v.id("_storage"),
  },

  handler: async (ctx, args) => {
    // Find the user's active session.
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();

    const user = session === null ? null : await ctx.db.get(session.userId);

    if (user === null) {
      throw new Error("You must be logged in to update a recipe photo.");
    }

    // Check that the recipe exists.
    const recipe = await ctx.db.get(args.recipeId);

    if (recipe === null) {
      throw new Error("Recipe not found.");
    }

    // Prevent users from changing photos on recipes submitted by someone else.
    if (recipe.authorId !== user._id) {
      throw new Error("You can only change photos on your own recipes.");
    }

    // Remember the previous image before attaching the new one.
    const previousImageId = recipe.imageStorageId;

    // Update the recipe with the new Convex Storage image ID.
    await ctx.db.patch(args.recipeId, { imageStorageId: args.storageId });

    // Delete the old file after the recipe points to the new image.
    if (previousImageId && previousImageId !== args.storageId) {
      await ctx.storage.delete(previousImageId);
    }

    return { success: true };
  },
});


// ----------------------------------------------------
// CREATE RECIPE
// Allows a logged-in user to submit a new community
// recipe. The function checks the submitted information,
// validates it and saves the recipe in the database.
// ----------------------------------------------------

export const createRecipe = mutation({
  args: {
    token: v.string(),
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
  },

  handler: async (ctx, args) => {
    // Verify the user's session before accepting a suggestion.
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();

    const user = session === null ? null : await ctx.db.get(session.userId);

    if (user === null) {
      return { error: "You must be logged in to suggest a dish." };
    }

    // Remove unnecessary spaces from the submitted information.
    const title = args.title.trim();
    const description = args.description.trim();
    const category = args.category.trim();
    const cuisine = args.cuisine.trim();
    const difficulty = args.difficulty.trim();

    // Use a default food emoji if the user does not provide one.
    let emoji = args.emoji.trim() || "🍲";

    // Clean the ingredient and instruction lists.
    const ingredients = args.ingredients.map((line) => line.trim()).filter((line) => line !== "");
    const steps = args.steps.map((line) => line.trim()).filter((line) => line !== "");

    // Check that the recipe title is long enough.
    if (title.length < 3) {
      return { error: "Please give your dish a name (at least 3 characters)." };
    }

    // A description is required.
    if (description.length === 0) {
      return { error: "Please add a short description." };
    }

    // Both category and cuisine must be provided.
    if (category.length === 0 || cuisine.length === 0) {
      return { error: "Please pick a category and add the cuisine." };
    }

    // Only allow the three supported difficulty levels.
    if (!["Easy", "Medium", "Hard"].includes(difficulty)) {
      return { error: "Difficulty must be Easy, Medium or Hard." };
    }

    // Make sure cooking times and servings are within valid limits.
    if (
      args.prepMinutes < 0 || args.prepMinutes > 600 ||
      args.cookMinutes < 0 || args.cookMinutes > 600 ||
      args.servings < 1 || args.servings > 50
    ) {
      return { error: "Please check the times (0–600 min) and servings (1–50)." };
    }

    // A recipe must contain at least one ingredient and one step.
    if (ingredients.length === 0 || steps.length === 0) {
      return { error: "Please add at least one ingredient and one step." };
    }

    // Limit the emoji field to a maximum of eight characters.
    if (emoji.length > 8) {
      emoji = emoji.slice(0, 8);
    }

    // Save the new recipe in the Convex database.
    const recipeId = await ctx.db.insert("recipes", {
      title,
      description,
      category,
      cuisine,
      difficulty,
      prepMinutes: args.prepMinutes,
      cookMinutes: args.cookMinutes,
      servings: args.servings,
      emoji,
      ingredients,
      steps,

      // Automatically generate dietary tags from the ingredients.
      dietTags: deriveDietTags(ingredients),

      // Record which user submitted the recipe.
      authorId: user._id,
      authorName: user.name,
    });

    // Return the new recipe ID so the frontend can use it.
    return { recipeId };
  },
});


// ----------------------------------------------------
// RECIPE SEED TYPE
// Defines the information required for built-in recipes
// and demo community recipes.
// imageUrl is optional because some recipes have no photo.
// ----------------------------------------------------

type RecipeSeed = {
  title: string;
  description: string;
  category: string;
  cuisine: string;
  difficulty: string;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  emoji: string;
  ingredients: string[];
  steps: string[];
  imageUrl?: string;
};


// ----------------------------------------------------
// FEATURED RECIPES
// These are the built-in recipes supplied with RecipeRush.
// They are not submitted by ordinary users.
// Their imageUrl can contain a Cloudinary image URL.
// ----------------------------------------------------

const featuredRecipes: RecipeSeed[] = [
  {
    title: "Garlic Herb Roast Chicken",
    description: "A whole chicken roasted with garlic, herbs and lemon for a classic Sunday dinner.",
    category: "Main Dish",
    cuisine: "American",
    difficulty: "Medium",
    prepMinutes: 15,
    cookMinutes: 75,
    servings: 4,
    emoji: "🍗",
    ingredients: [
      "1 whole chicken (about 4 lb)",
      "4 cloves garlic, minced",
      "2 tbsp olive oil",
      "1 lemon, halved",
      "1 tsp dried rosemary",
      "1 tsp dried thyme",
      "1 tsp salt",
      "1/2 tsp black pepper",
    ],
    steps: [
      "Preheat the oven to 425°F (220°C).",
      "Pat the chicken dry and rub all over with olive oil, garlic, herbs, salt and pepper.",
      "Stuff the cavity with the lemon halves.",
      "Roast for 70–80 minutes until the internal temperature reaches 165°F (74°C).",
      "Rest for 10 minutes before carving.",
    ],
  },
  {
    title: "Fluffy Buttermilk Pancakes",
    description: "Golden, cloud-like pancakes that stack high and soak up syrup beautifully.",
    category: "Breakfast",
    cuisine: "American",
    difficulty: "Easy",
    prepMinutes: 10,
    cookMinutes: 15,
    servings: 4,
    emoji: "🥞",
    ingredients: [
      "2 cups all-purpose flour",
      "2 tbsp sugar",
      "2 tsp baking powder",
      "1/2 tsp baking soda",
      "1/2 tsp salt",
      "2 cups buttermilk",
      "2 large eggs",
      "3 tbsp melted butter",
    ],
    steps: [
      "Whisk the flour, sugar, baking powder, baking soda and salt together.",
      "In another bowl, whisk the buttermilk, eggs and melted butter.",
      "Combine wet and dry ingredients until just mixed — lumps are fine.",
      "Cook 1/4-cup portions on a greased griddle over medium heat until bubbles form.",
      "Flip and cook until golden, about 2 more minutes.",
    ],
  },
  {
    title: "Avocado Toast with Poached Egg",
    description: "Crunchy sourdough, creamy avocado and a runny poached egg — brunch in ten minutes.",
    category: "Breakfast",
    cuisine: "Modern",
    difficulty: "Easy",
    prepMinutes: 8,
    cookMinutes: 5,
    servings: 2,
    emoji: "🥑",
    ingredients: [
      "2 slices sourdough bread",
      "1 ripe avocado",
      "2 large eggs",
      "1 tsp white vinegar",
      "1/2 tsp red pepper flakes",
      "Olive oil, salt and pepper to taste",
    ],
    steps: [
      "Toast the sourdough until crisp.",
      "Mash the avocado with salt and a drizzle of olive oil.",
      "Poach the eggs in simmering water with vinegar for 3 minutes.",
      "Spread avocado on the toast, top with the eggs and season.",
      "Finish with red pepper flakes.",
    ],
  },
  {
    title: "Mango Passion Smoothie",
    description: "A tropical, vitamin-packed blender breakfast ready in five minutes.",
    category: "Drinks",
    cuisine: "Tropical",
    difficulty: "Easy",
    prepMinutes: 5,
    cookMinutes: 0,
    servings: 2,
    emoji: "🥤",
    ingredients: [
      "2 cups frozen mango chunks",
      "1 cup passion fruit juice",
      "1 banana",
      "1/2 cup Greek yogurt",
      "1 tbsp honey",
    ],
    steps: [
      "Add all ingredients to a blender.",
      "Blend until completely smooth, about 60 seconds.",
      "Pour into glasses and serve immediately.",
    ],
  },
  {
    title: "Honey Garlic Glazed Salmon",
    description: "Seared salmon fillets lacquered in a sticky honey-garlic glaze in under 20 minutes.",
    category: "Main Dish",
    cuisine: "Japanese-inspired",
    difficulty: "Easy",
    prepMinutes: 5,
    cookMinutes: 12,
    servings: 2,
    emoji: "🐟",
    ingredients: [
      "2 salmon fillets",
      "3 tbsp honey",
      "3 tbsp soy sauce",
      "3 cloves garlic, minced",
      "1 tsp olive oil",
      "1 tsp sesame seeds",
      "2 green onions, sliced",
    ],
    steps: [
      "Whisk the honey, soy sauce and garlic together.",
      "Sear the salmon in oil, skin-side up, for 4 minutes.",
      "Flip, pour in the glaze and cook 4–5 more minutes, spooning it over the fillets.",
      "Rest for 2 minutes, then garnish with sesame seeds and green onions.",
    ],
  },
  {
    title: "Chocolate Chip Cookies",
    description: "Chewy-centered, crisp-edged cookies studded with melty chocolate chips.",
    category: "Dessert",
    cuisine: "American",
    difficulty: "Easy",
    prepMinutes: 15,
    cookMinutes: 12,
    servings: 12,
    emoji: "🍪",
    ingredients: [
      "2 1/4 cups all-purpose flour",
      "1 tsp baking soda",
      "1 cup butter, softened",
      "3/4 cup white sugar",
      "3/4 cup brown sugar",
      "2 large eggs",
      "2 tsp vanilla extract",
      "2 cups chocolate chips",
    ],
    steps: [
      "Cream the butter and both sugars until fluffy.",
      "Beat in the eggs and vanilla.",
      "Stir in the flour, baking soda and chocolate chips.",
      "Drop rounded tablespoons onto a lined baking sheet.",
      "Bake at 375°F (190°C) for 10–12 minutes until golden at the edges.",
    ],
  },
  {
    title: "Garden Pasta Salad",
    description: "A colourful, make-ahead pasta salad loaded with crisp garden vegetables.",
    category: "Salad",
    cuisine: "Italian",
    difficulty: "Easy",
    prepMinutes: 15,
    cookMinutes: 10,
    servings: 6,
    emoji: "🥗",
    ingredients: [
      "3 cups rotini pasta",
      "1 cup cherry tomatoes, halved",
      "1 cucumber, diced",
      "1/2 red onion, thinly sliced",
      "1/2 cup Italian dressing",
      "1/4 cup grated parmesan",
      "Fresh basil to taste",
    ],
    steps: [
      "Cook the pasta al dente, then rinse under cold water.",
      "Toss the pasta with the tomatoes, cucumber and onion.",
      "Add the dressing and parmesan; toss to coat.",
      "Chill for 1 hour and garnish with basil before serving.",
    ],
  },
  {
    title: "Cornbread Muffins",
    description: "Tender, lightly sweet cornbread muffins perfect alongside soup or chilli.",
    category: "Snack",
    cuisine: "American",
    difficulty: "Easy",
    prepMinutes: 10,
    cookMinutes: 18,
    servings: 8,
    emoji: "🧁",
    ingredients: [
      "1 cup cornmeal",
      "1 cup all-purpose flour",
      "1/3 cup sugar",
      "1 tbsp baking powder",
      "1/2 tsp salt",
      "1 cup milk",
      "1/4 cup melted butter",
      "1 large egg",
    ],
    steps: [
      "Combine the cornmeal, flour, sugar, baking powder and salt.",
      "Whisk the milk, melted butter and egg together.",
      "Fold the wet ingredients into the dry until just combined.",
      "Divide among 8 muffin cups and bake at 400°F (200°C) for 15–18 minutes.",
    ],
  },
  {
    title: "Grilled Corn & Black Bean Tacos",
    description: "Smoky charred corn and protein-rich black beans folded into warm tacos.",
    category: "Main Dish",
    cuisine: "Mexican",
    difficulty: "Easy",
    prepMinutes: 15,
    cookMinutes: 10,
    servings: 4,
    emoji: "🌮",
    ingredients: [
      "8 small corn tortillas",
      "1 can black beans, drained",
      "2 cups corn kernels",
      "1 tsp chilli powder",
      "1 tsp cumin",
      "1 avocado, sliced",
      "1 lime, cut into wedges",
      "1/4 cup cilantro, chopped",
    ],
    steps: [
      "Char the corn in a hot dry skillet until lightly blackened.",
      "Add the beans, chilli powder and cumin; cook until warmed through.",
      "Warm the tortillas directly over a flame or in a pan.",
      "Fill the tacos, top with avocado, cilantro and a squeeze of lime.",
    ],
  },
  {
    title: "Creamy Thai Red Curry",
    description: "A fragrant coconut curry loaded with vegetables, ready in one pot in half an hour.",
    category: "Main Dish",
    cuisine: "Thai",
    difficulty: "Easy",
    prepMinutes: 10,
    cookMinutes: 20,
    servings: 4,
    emoji: "🍲",
    ingredients: [
      "2 tbsp Thai red curry paste",
      "1 can coconut milk",
      "2 cups mixed vegetables (bell pepper, green beans, carrots)",
      "1 cup firm tofu, cubed",
      "1 tbsp fish sauce or soy sauce",
      "1 tbsp brown sugar",
      "1 cup jasmine rice",
      "Thai basil and lime wedges to serve",
    ],
    steps: [
      "Fry the curry paste in a little oil for 1 minute until fragrant.",
      "Add the coconut milk and bring to a gentle simmer.",
      "Stir in the vegetables, tofu, fish sauce and sugar; simmer 12–15 minutes.",
      "Cook the jasmine rice while the curry simmers.",
      "Serve the curry over rice with Thai basil and lime.",
    ],
  },
  {
    title: "Margherita Flatbread Pizza",
    description: "Blistered flatbread with sweet tomatoes, torn basil and pools of mozzarella.",
    category: "Main Dish",
    cuisine: "Italian",
    difficulty: "Medium",
    prepMinutes: 20,
    cookMinutes: 10,
    servings: 2,
    emoji: "🍕",
    ingredients: [
      "2 store-bought flatbreads or naan",
      "3/4 cup canned crushed tomatoes",
      "1 ball fresh mozzarella, torn",
      "Handful fresh basil leaves",
      "1 tbsp olive oil",
      "1 clove garlic, grated",
      "Salt and pepper",
    ],
    steps: [
      "Preheat the oven to 475°F (245°C) with a baking sheet inside.",
      "Mix the tomatoes with garlic, oil, salt and pepper.",
      "Spread the sauce on the flatbreads and scatter over the mozzarella.",
      "Bake directly on the hot sheet for 8–10 minutes until blistered.",
      "Top with basil, slice and serve.",
    ],
  },
  {
    title: "Sesame Ginger Noodle Bowl",
    description: "Chilled noodles tossed in a tangy sesame-ginger dressing with crisp vegetables.",
    category: "Salad",
    cuisine: "Japanese",
    difficulty: "Easy",
    prepMinutes: 12,
    cookMinutes: 8,
    servings: 3,
    emoji: "🍜",
    ingredients: [
      "10 oz soba or ramen noodles",
      "3 tbsp soy sauce",
      "2 tbsp rice vinegar",
      "1 tbsp sesame oil",
      "1 tbsp grated ginger",
      "1 tsp honey",
      "1 carrot, julienned",
      "1 cucumber, julienned",
      "2 green onions, sliced",
      "1 tbsp toasted sesame seeds",
    ],
    steps: [
      "Cook the noodles according to the package, then rinse under cold water.",
      "Whisk the soy sauce, vinegar, sesame oil, ginger and honey together.",
      "Toss the noodles with the carrot, cucumber and green onion.",
      "Pour over the dressing and toss well.",
      "Chill 20 minutes and finish with sesame seeds.",
    ],
  },
  {
    title: "Lemon Chicken Orzo Soup",
    description: "Bright Greek-style chicken soup with orzo, dill and plenty of lemon.",
    category: "Soup",
    cuisine: "Greek",
    difficulty: "Easy",
    prepMinutes: 10,
    cookMinutes: 30,
    servings: 4,
    emoji: "🍋",
    ingredients: [
      "2 chicken breasts",
      "1 cup orzo pasta",
      "1 onion, diced",
      "2 carrots, diced",
      "2 cloves garlic, minced",
      "6 cups chicken stock",
      "1/4 cup lemon juice (about 2 lemons)",
      "2 tbsp chopped dill",
      "2 tbsp olive oil",
    ],
    steps: [
      "Sauté the onion, carrot and garlic in oil until softened.",
      "Add the chicken and stock; simmer 20 minutes.",
      "Lift out the chicken, shred it, and return it to the pot.",
      "Stir in the orzo and cook 8 minutes until tender.",
      "Finish with lemon juice and dill, then season to taste.",
    ],
  },
  {
    title: "Chana Masala",
    description: "Chickpeas simmered in a warmly spiced tomato gravy — an Indian vegetarian classic.",
    category: "Main Dish",
    cuisine: "Indian",
    difficulty: "Easy",
    prepMinutes: 10,
    cookMinutes: 25,
    servings: 4,
    emoji: "🍛",
    ingredients: [
      "2 cans chickpeas, drained",
      "1 can crushed tomatoes",
      "1 onion, finely diced",
      "3 cloves garlic, minced",
      "1 tbsp ginger, grated",
      "1 tbsp garam masala",
      "1 tsp ground cumin",
      "1/2 tsp turmeric",
      "1 cup water",
      "2 tbsp vegetable oil",
      "Cilantro and lemon to serve",
    ],
    steps: [
      "Cook the onion in oil until golden, about 6 minutes.",
      "Add garlic, ginger and the dry spices; toast for 1 minute.",
      "Pour in the tomatoes and water; simmer 10 minutes.",
      "Add the chickpeas and simmer 10 more minutes, mashing some to thicken.",
      "Finish with cilantro and a squeeze of lemon; serve with rice or naan.",
    ],
  },
];


// ----------------------------------------------------
// DEMO COOK ACCOUNTS
// These accounts are used as the authors of the sample
// community recipes that appear when demo data is seeded.
// ----------------------------------------------------

const demoCooks = [
  { name: "Maya Wong", email: "maya.wong@reciperush.test" },
  { name: "Lena Rossi", email: "lena.rossi@reciperush.test" },
  { name: "Omar Haddad", email: "omar.haddad@reciperush.test" },
];

// Password used when creating the sample demo accounts.
const demoCookPassword = "secret123";


// ----------------------------------------------------
// COMMUNITY SEED RECIPES
// These are example recipes that appear as community
// submissions. The author number links each recipe
// to one of the demo cooks above.
// ----------------------------------------------------

const communitySeeds: (RecipeSeed & { author: number })[] = [
  {
    author: 1,
    title: "Chicken Tikka Masala",
    description: "Charred chicken thighs in a glossy tomato-cream sauce — my Friday-night curry.",
    category: "Main Dish",
    cuisine: "Indian",
    difficulty: "Medium",
    prepMinutes: 20,
    cookMinutes: 35,
    servings: 4,
    emoji: "🍛",
    ingredients: [
      "1.5 lb boneless chicken thighs, cut in chunks",
      "1 cup plain yogurt",
      "2 tsp garam masala",
      "1 tsp ground cumin",
      "1 tsp paprika",
      "3 cloves garlic, minced",
      "1 tbsp ginger, grated",
      "1 can crushed tomatoes",
      "1 cup heavy cream",
      "1 onion, diced",
      "2 tbsp butter",
      "Cilantro to garnish",
    ],
    steps: [
      "Marinate the chicken in yogurt, half the spices, garlic and ginger for 30 minutes.",
      "Sear the chicken in a hot pan until charred at the edges, then set aside.",
      "Melt the butter and cook the onion until soft; add the remaining spices.",
      "Pour in the tomatoes and simmer 10 minutes, then stir in the cream.",
      "Return the chicken, simmer 5 minutes and serve over rice with cilantro.",
    ],
  },
  {
    author: 0,
    title: "Kimchi Fried Rice",
    description: "A 20-minute Korean diner classic — tangy kimchi, crispy rice edges and a runny egg.",
    category: "Main Dish",
    cuisine: "Korean",
    difficulty: "Easy",
    prepMinutes: 10,
    cookMinutes: 15,
    servings: 2,
    emoji: "🍚",
    ingredients: [
      "2 cups leftover cooked rice",
      "1 cup chopped kimchi",
      "2 tbsp kimchi juice",
      "2 tbsp vegetable oil",
      "2 tsp soy sauce",
      "1 tsp sesame oil",
      "2 large eggs",
      "2 green onions, sliced",
      "1/2 cup Korean pork or tofu (optional)",
      "Sesame seeds to finish",
    ],
    steps: [
      "Fry the kimchi in oil over medium-high heat for 3 minutes until caramelised.",
      "Add the pork or tofu if using and cook through.",
      "Add the rice, breaking up clumps, and fry until the edges crisp.",
      "Season with kimchi juice, soy sauce and sesame oil.",
      "Fry the eggs sunny-side up and serve one per bowl with green onions.",
    ],
  },
  {
    author: 2,
    title: "Shakshuka",

    // This is a developer-added Cloudinary image URL.
    imageUrl: "https://res.cloudinary.com/u38xmy3y/image/upload/f_auto,q_auto/image_2026-11-19_161931938",

    description: "Eggs poached in smoky spiced tomato and pepper sauce — scoop it up with warm bread.",
    category: "Breakfast",
    cuisine: "Middle Eastern",
    difficulty: "Easy",
    prepMinutes: 10,
    cookMinutes: 20,
    servings: 4,
    emoji: "🥘",
    ingredients: [
      "1 tbsp olive oil",
      "1 onion, diced",
      "1 red bell pepper, diced",
      "3 cloves garlic, minced",
      "1 tsp ground cumin",
      "1 tsp smoked paprika",
      "1 can crushed tomatoes",
      "4 large eggs",
      "1/2 cup crumbled feta",
      "Parsley and warm flatbread to serve",
    ],
    steps: [
      "Cook the onion and pepper in oil until soft, about 8 minutes.",
      "Add garlic, cumin and paprika; cook 1 minute until fragrant.",
      "Pour in the tomatoes and simmer until slightly thickened, 10 minutes.",
      "Make 4 wells and crack an egg into each; cover and cook 5–6 minutes.",
      "Crumble feta over top, scatter parsley and serve from the pan.",
    ],
  },
  {
    author: 1,
    title: "Cacio e Pepe",
    description: "Four ingredients, no sauce pan — Roman pasta that clings with pepper and pecorino.",
    category: "Main Dish",
    cuisine: "Italian",
    difficulty: "Easy",
    prepMinutes: 5,
    cookMinutes: 10,
    servings: 2,
    emoji: "🍝",
    ingredients: [
      "8 oz spaghetti or tonnarelli",
      "3 tbsp butter",
      "1 1/2 cups finely grated pecorino romano",
      "2 tsp coarsely cracked black pepper",
      "Salt for the pasta water",
    ],
    steps: [
      "Boil the spaghetti in lightly salted water until just al dente.",
      "Meanwhile, toast the pepper in butter with splash of pasta water for 1 minute.",
      "Toss the drained pasta into the pan with a ladle of starchy pasta water.",
      "Off the heat, add the pecorino in batches, tossing hard until creamy.",
      "Add a bit more pasta water if needed and serve immediately.",
    ],
  },
  {
    author: 0,
    title: "Miso-Glazed Eggplant",
    description: "Sweet savoury miso caramelised over silky eggplant — a Japanese izakaya favourite.",
    category: "Main Dish",
    cuisine: "Japanese",
    difficulty: "Easy",
    prepMinutes: 10,
    cookMinutes: 20,
    servings: 3,
    emoji: "🍆",
    ingredients: [
      "3 small Japanese eggplants",
      "2 tbsp neutral oil",
      "3 tbsp white miso paste",
      "2 tbsp mirin",
      "1 tbsp sake or water",
      "1 tbsp sugar",
      "1 tbsp toasted sesame seeds",
      "Sliced green onion to garnish",
    ],
    steps: [
      "Halve the eggplants and score the flesh in a diamond pattern.",
      "Brush with oil and roast cut-side down at 425°F (220°C) for 15 minutes.",
      "Whisk the miso, mirin, sake and sugar into a glaze.",
      "Flip the eggplant, brush thickly with glaze and broil 2–3 minutes until bubbling.",
      "Garnish with sesame seeds and green onion; serve warm.",
    ],
  },
  {
    author: 2,
    title: "Party Jollof Rice",
    description: "Smoky West African rice cooked in a rich blended pepper base — built for crowds.",
    category: "Main Dish",
    cuisine: "Nigerian",
    difficulty: "Medium",
    prepMinutes: 15,
    cookMinutes: 40,
    servings: 6,
    emoji: "🍅",
    ingredients: [
      "2 1/2 cups long-grain parboiled rice",
      "4 large roma tomatoes",
      "2 red bell peppers",
      "1 scotch bonnet or habanero",
      "1 onion, plus 1 sliced onion",
      "1/3 cup vegetable oil",
      "2 tbsp tomato paste",
      "2 tsp curry powder + 1 tsp dried thyme",
      "2 1/2 cups chicken stock",
      "Salt to taste",
    ],
    steps: [
      "Blend the tomatoes, bell peppers, scotch bonnet and onion until smooth.",
      "Fry the sliced onion in oil, add the paste and dried spices; cook 2 minutes.",
      "Add the blended sauce and simmer 15 minutes until reduced and deep red.",
      "Stir in the rinsed rice and stock; bring to a boil.",
      "Cover with foil and a lid; steam on low 25–30 minutes until fluffy.",
    ],
  },
  {
    author: 0,
    title: "Chicken Adobo",
    description: "Philippines' comfort food — chicken braised in vinegar, soy and garlic until glossy.",
    category: "Main Dish",
    cuisine: "Filipino",
    difficulty: "Easy",
    prepMinutes: 10,
    cookMinutes: 35,
    servings: 4,
    emoji: "🍗",
    ingredients: [
      "2 lb chicken thighs (bone-in)",
      "1/2 cup soy sauce",
      "1/2 cup white vinegar",
      "1 whole head garlic, cloves smashed",
      "2 bay leaves",
      "1 tsp whole black peppercorns",
      "1 cup water",
      "1 tbsp sugar",
      "Steamed white rice to serve",
    ],
    steps: [
      "Combine the chicken, soy, vinegar, garlic, bay leaves and pepper in a pot.",
      "Bring to a boil, then cover and simmer 20 minutes.",
      "Uncover, add the water and sugar, and simmer 10 more minutes.",
      "Raise the heat to reduce the sauce until glossy and dark.",
      "Serve over rice with plenty of sauce spooned on.",
    ],
  },
  {
    author: 1,
    title: "Lemongrass Chicken Banh Mi",
    description: "A crusty baguette packed with lemongrass chicken, quick pickles and fresh herbs.",
    category: "Main Dish",
    cuisine: "Vietnamese",
    difficulty: "Medium",
    prepMinutes: 20,
    cookMinutes: 10,
    servings: 4,
    emoji: "🥖",
    ingredients: [
      "4 baguette portions or small rolls",
      "1 lb chicken thighs, sliced thin",
      "2 stalks lemongrass, minced",
      "2 cloves garlic, minced",
      "2 tbsp fish sauce",
      "1 tbsp sugar",
      "1 cup julienned carrot",
      "1/2 cup julienned daikon or cucumber",
      "1/4 cup rice vinegar + 1 tsp sugar for pickles",
      "Cilantro, sliced jalapeño and mayo to assemble",
    ],
    steps: [
      "Marinate the chicken in lemongrass, garlic, fish sauce and sugar for 20 minutes.",
      "Toss the carrot and daikon with vinegar-sugar water; let pickle 20 minutes.",
      "Grill or pan-sear the chicken over high heat until lightly charred.",
      "Split and toast the rolls, then spread mayo inside.",
      "Layer chicken, pickles, cilantro and jalapeño; press closed and serve.",
    ],
  },
  {
    author: 2,
    title: "Misir Wot (Spiced Red Lentils)",
    description: "Ethiopian lentils stewed in berbere until deeply red — scoop with soft injera.",
    category: "Main Dish",
    cuisine: "Ethiopian",
    difficulty: "Easy",
    prepMinutes: 10,
    cookMinutes: 35,
    servings: 4,
    emoji: "🥣",
    ingredients: [
      "2 cups red lentils, rinsed",
      "1/4 cup niter kibbeh or olive oil",
      "1 onion, finely diced",
      "4 cloves garlic, minced",
      "1 tbsp ginger, grated",
      "2 tbsp berbere spice blend",
      "1 can diced tomatoes",
      "4 cups water or vegetable stock",
      "1 tsp salt",
      "Injera or flatbread to serve",
    ],
    steps: [
      "Cook the onion in oil until translucent, about 5 minutes.",
      "Add garlic, ginger and berbere; stir constantly for 1 minute.",
      "Add the tomatoes and lentils with the water and simmer, uncovered, 30 minutes.",
      "Stir now and then; add water if it thickens too fast.",
      "Season and simmer until the lentils are soft and the sauce is thick. Serve on injera.",
    ],
  },
];


// ----------------------------------------------------
// ENSURE DEMO COOK
// Checks whether a demo cook account already exists.
// If not, creates the account and securely hashes its
// password before saving it in the users table.
// ----------------------------------------------------

async function ensureCook(
  ctx: MutationCtx,
  email: string,
  name: string,
): Promise<Id<"users">> {
  // Search for an existing demo account using its email.
  const existing = await ctx.db
    .query("users")
    .withIndex("by_email", (q) => q.eq("email", email))
    .unique();

  // Reuse the account if it already exists.
  if (existing !== null) {
    return existing._id;
  }

  // Generate a salt and hash the demo password.
  const salt = randomHex(16);

  // Create the demo user and return its database ID.
  return ctx.db.insert("users", {
    email,
    name,
    passwordHash: await hashPassword(demoCookPassword, salt),
    salt,
  });
}


// ----------------------------------------------------
// SEED DEMO CONTENT
// Adds all built-in featured recipes and sample
// community recipes to the database.
// Returns the total number of recipes inserted.
// ----------------------------------------------------

async function seedDemoContent(ctx: MutationCtx): Promise<number> {
  // Insert the featured recipes.
  // These recipes do not have a community author.
  for (const recipe of featuredRecipes) {
    await ctx.db.insert("recipes", {
      ...recipe,

      // Automatically generate dietary tags for each recipe.
      dietTags: deriveDietTags(recipe.ingredients),
    });
  }

  // Insert the community recipes.
  for (const seed of communitySeeds) {
    // Find the demo cook assigned to this sample recipe.
    const cook = demoCooks[seed.author];

    await ctx.db.insert("recipes", {
      title: seed.title,
      description: seed.description,
      category: seed.category,
      cuisine: seed.cuisine,
      difficulty: seed.difficulty,
      prepMinutes: seed.prepMinutes,
      cookMinutes: seed.cookMinutes,
      servings: seed.servings,
      emoji: seed.emoji,
      ingredients: seed.ingredients,
      steps: seed.steps,

      // Save the Cloudinary image URL with the recipe.
      imageUrl: seed.imageUrl,

      // Generate dietary tags from the recipe ingredients.
      dietTags: deriveDietTags(seed.ingredients),

      // Connect the recipe to its demo cook.
      authorId: await ensureCook(ctx, cook.email, cook.name),
      authorName: cook.name,
    });
  }

  // Return the total number of featured and community recipes.
  return featuredRecipes.length + communitySeeds.length;
}


// ----------------------------------------------------
// SEED RECIPES IF EMPTY
// Checks whether the recipes table already contains data.
// If it is empty, the sample recipes are inserted.
// This prevents the same demo recipes being added again
// whenever the mutation is called.
// ----------------------------------------------------

export const seedRecipesIfEmpty = mutation({
  args: {},

  handler: async (ctx) => {
    // Check how many recipes currently exist.
    const existing = await ctx.db.query("recipes").collect();

    // Do not seed again if recipes are already present.
    if (existing.length > 0) {
      return { seeded: false, count: existing.length };
    }

    // Insert the initial demo content.
    const count = await seedDemoContent(ctx);

    return { seeded: true, count };
  },
});


// ----------------------------------------------------
// RESEED DEMO CONTENT
// Deletes all existing recipe records and inserts the
// featured and community sample recipes again.
// Use carefully because this removes existing recipes.
// ----------------------------------------------------

export const reseedDemoContent = mutation({
  args: {},

  handler: async (ctx) => {
    // Retrieve all recipes currently stored in the database.
    const existing = await ctx.db.query("recipes").collect();

    // Delete every existing recipe record.
    for (const recipe of existing) {
      await ctx.db.delete(recipe._id);
    }

    // Insert the demo recipes again.
    const count = await seedDemoContent(ctx);

    // Return the number of deleted and inserted recipes.
    return { cleared: existing.length, seeded: count };
  },
});


// ----------------------------------------------------
// DELETE RECIPE
// Allows a logged-in user to delete their own recipe
// suggestion. It also deletes the uploaded Convex image
// and removes saved/favourite references to the recipe.
// ----------------------------------------------------

export const deleteRecipe = mutation({
  args: {
    token: v.string(),
    recipeId: v.id("recipes"),
  },

  handler: async (ctx, args) => {
    // Find the logged-in user's session.
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();

    // Retrieve the user connected to the session.
    const user = session === null
      ? null
      : await ctx.db.get(session.userId);

    if (user === null) {
      throw new Error("You must be logged in to delete a suggestion.");
    }

    // Find the recipe that the user wants to delete.
    const recipe = await ctx.db.get(args.recipeId);

    if (recipe === null) {
      throw new Error("Recipe not found.");
    }

    // Only the person who submitted the recipe can delete it.
    if (recipe.authorId !== user._id) {
      throw new Error("You can only delete your own suggestions.");
    }

    // Delete the uploaded photo from Convex Storage.
    // Cloudinary images are external URLs and are not deleted here.
    if (recipe.imageStorageId) {
      await ctx.storage.delete(recipe.imageStorageId);
    }

    // Find all saved/favourite entries connected to this recipe.
    const savedEntries = await ctx.db
      .query("savedRecipes")
      .withIndex("by_recipe", (q) => q.eq("recipeId", args.recipeId))
      .collect();

    // Remove those saved/favourite references.
    for (const entry of savedEntries) {
      await ctx.db.delete(entry._id);
    }

    // Finally, delete the recipe itself from the database.
    await ctx.db.delete(args.recipeId);

    return { success: true };
  },
});


// ----------------------------------------------------
// UPDATE SHAKSHUKA IMAGE
// Finds the existing Shakshuka recipe and replaces its
// image URL with the selected Cloudinary image URL.
// ----------------------------------------------------

export const updateShakshukaImage = mutation({
  args: {},

  handler: async (ctx) => {
    // Find the existing Shakshuka recipe.
    const recipes = await ctx.db.query("recipes").collect();

    const recipe = recipes.find(
      (item) => item.title === "Shakshuka"
    );

    if (!recipe) {
      throw new Error("Shakshuka recipe was not found.");
    }

    // Attach the Cloudinary image URL to the recipe.
    await ctx.db.patch(recipe._id, {
      imageUrl:
        "https://res.cloudinary.com/u38xmy3y/image/upload/f_auto,q_auto/image_2026-11-19_161931938",
    });

    return {
      success: true,
      message: "Shakshuka image updated successfully.",
    };
  },
});


// ----------------------------------------------------
// UPDATE RECIPE IMAGE
// Allows a developer to update the image URL of an
// existing recipe by supplying its title and new URL.
// This is used for developer-managed Cloudinary images.
// ----------------------------------------------------

export const updateRecipeImage = mutation({
  args: {
    title: v.string(),
    imageUrl: v.string(),
  },

  handler: async (ctx, { title, imageUrl }) => {
    // Retrieve the recipes and find the requested title.
    const recipes = await ctx.db.query("recipes").collect();

    // Compare titles without considering uppercase/lowercase.
    const recipe = recipes.find(
      (item) => item.title.toLowerCase() === title.toLowerCase(),
    );

    if (!recipe) {
      throw new Error(`Recipe "${title}" was not found.`);
    }

    // Replace the recipe's existing image URL.
    await ctx.db.patch(recipe._id, {
      imageUrl,
    });

    return `Image updated for ${recipe.title}`;
  },
});
