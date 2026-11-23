# RecipeRush

RecipeRush is a recipe discovery and meal planning web app built by team CyberSword for
CPTR361 (Software Engineering) at the University of the Southern Caribbean.

## Tech Stack

- **Frontend:** React + TypeScript + Vite
- **Backend / Database:** [Convex](https://convex.dev) (realtime queries + serverless functions)

## Sprint 1 Features

| # | Story | Status |
|---|-------|--------|
| 1 | Create account | ✅ |
| 2 | Log in | ✅ |
| 3 | Log out | ✅ |
| 4 | Search for recipes | ✅ |
| 5 | Filter recipes by category | ✅ |
| 6 | View recipe details | ✅ |

**Beyond sprint 1** (the "meal suggestions" page from the design sketches):

- Home displays two sections: **Featured Meals** (built into the app) and **Community Uploads** (recipes users contribute)
- Logged-in cooks can add a dish via **"Suggest a Dish"** — name, description, category, cuisine, difficulty, times, servings, emoji tile, ingredients and steps — validated server-side, credited to their account, and searchable immediately

- Accounts are stored in Convex; passwords are hashed with PBKDF2-SHA256 and never stored in plain text.
- Sessions use rotating random tokens; "Log Out" terminates the session server-side, invalidating the token even on other devices.
- Search matches recipe titles, descriptions and ingredients; category filtering uses a chip bar; a friendly empty state appears with no matches.

## Sprint 2 Features

| # | Story | Status |
|---|-------|--------|
| 7 | Save recipes | ✅ |
| 8 | View saved recipes | ✅ |
| 9 | Set dietary preferences | ✅ |
| 10 | Search by available ingredients | ✅ |

- **Save recipes (US-7):** every recipe card and detail view has a ♥ toggle; saves persist per account in Convex, survive logouts, and the heart state updates everywhere in real time (reactive queries).
- **View saved recipes (US-8):** the **Saved ♥** page ("Your Recipe Box") lists saved dishes newest-first, with view/remove actions and a friendly empty state.
- **Dietary preferences (US-9):** pick tags (Vegetarian, Vegan, Gluten-Free, Dairy-Free, Nut-Free) on the **Preferences** page; they're stored on the profile and filter Home automatically, with a yellow strip showing what's applied (pausable per visit). Home and pantry search both respect them.
- **Search by ingredients (US-10):** the **My Pantry** page collects the ingredients you have as chips and ranks recipes by how many they use ("3 of your items"), best match first.
- Every seeded and uploaded recipe derives diet tags from its ingredient list server-side (`deriveDietTags`), so preference filtering needs no manual curation of content.
- User data is authorized per account: saved lists and preferences are keyed behind the session token server-side.

## Sprint 3 Features

| # | Story | Status |
|---|-------|--------|
| 11 | Create a meal plan | ✅ |
| 12 | Add recipes to specific days and meal slots | ✅ |
| 13 | Remove or change planned recipes | ✅ |
| 14 | View the weekly plan at a glance | ✅ |

- **Meal plans (US-11):** the **Meal Plan** page creates a plan for the selected week and stores it against the signed-in account. Week navigation moves backward and forward seven days at a time.
- **Planned meals (US-12):** each day has Breakfast, Lunch and Dinner slots. The recipe picker searches the whole recipe box and assigns the chosen dish to that exact day and slot.
- **Changes (US-13):** every assigned meal has **Change** and **Remove** actions; changes overwrite the slot and persist immediately in Convex.
- **Weekly view (US-14):** all seven days are shown together, and empty slots are clearly marked with an **Add meal** button.

## Sprint 4 Features

| # | Story | Status |
|---|-------|--------|
| 15 | Generate a shopping list | ✅ |
| 16 | Receive recipe recommendations | ✅ |
| 17 | Share recipes | ✅ |

- **Shopping list (US-15):** the **Shopping List** page aggregates ingredients from every recipe in the week's plan. Repeated items are combined (quantities and units are added up), duplicates appear only once, and checked items persist per account and week.
- **Recommendations (US-16):** the **For You** page ranks recipes using saved recipes and dietary preferences, explains why each dish was suggested, and excludes dishes already saved.
- **Sharing (US-17):** the recipe detail page has a **Share recipe** button that opens the native share sheet where supported and otherwise copies a link. Shared links open a public, read-only recipe view (`#/share/<recipeId>`), so recipients can read the recipe without signing in.

## Getting Started

1. Install dependencies:

   ```sh
   npm install
   ```

2. Configure your Convex deployment (ask the team for the dev deployment, or create
   your own with `npx convex dev`) — copy `.env.example` to `.env.local` and set the URL:

   ```sh
   cp .env.example .env.local
   ```

3. Push the backend schema/functions to Convex (once, and any time `convex/` changes):

   ```sh
   npx convex dev --once
   ```

   Then seed the recipe database (idempotent — only inserts if empty):

   ```sh
   npx convex run recipes:seedRecipesIfEmpty
   ```

4. Start the dev server:

   ```sh
   npm run dev
   ```

## Project Structure

```
convex/                 Backend functions (schema, auth, recipes, user data, seed data)
  schema.ts             Tables: users, sessions, recipes, savedRecipes, mealPlans, mealPlanEntries, shoppingChecks
  auth.ts               createAccount, login, logout, me
  recipes.ts            searchRecipes, searchByIngredients, getRecipe, createRecipe, seed
  userData.ts           Saved recipes + dietary preferences (per-account, token-authorized)
  planning.ts           Meal plans, planned meals, aggregated shopping lists and check-offs
  recommendations.ts    Personalised recipe ranking from saved recipes and preferences
src/                    Frontend (React)
  App.tsx               Routing (hash-based): home, recipe, suggest, saved, pantry, preferences, planner, shopping, recommendations, share
  AuthPage.tsx          Sign in / create account
  HomePage.tsx          Featured + community grids, search + category filter, diet strip, hearts
  SavedPage.tsx         "Your Recipe Box" — saved list with view/remove
  PantryPage.tsx        Ingredient ("what's in my fridge") search
  PreferencesPage.tsx   Dietary preferences saved to profile
  SuggestPage.tsx       Community recipe upload form
  MealPlannerPage.tsx   Seven-day planner with day/meal slots and a recipe picker
  ShoppingPage.tsx      Aggregated, checkable shopping list for a planned week
  RecommendationsPage.tsx "For You" recipe suggestions with reasons
  SharedRecipePage.tsx  Public read-only view for shared recipe links
  RecipeDetail.tsx      Ingredients + steps view, save/share buttons, diet tags
  week.ts               Week keys, week navigation and date labels
  dietary.ts            Dietary tag metadata (mirrors DIETARY_TAGS in convex/userData.ts)
  useSavedRecipes.ts    Saved-state hook shared by all recipe cards
  SaveHeart.tsx         ♥ toggle used inside recipe cards
  session.ts            Session token storage + auth state hook
```

## Lint & Type Check

```sh
npm run lint
npm run build   # runs tsc then vite build
```