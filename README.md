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
convex/            Backend functions (schema, auth, recipes, seed data)
  schema.ts        Database tables: users, sessions, recipes
  auth.ts          createAccount, login, logout, me
  recipes.ts       searchRecipes, listCategories, getRecipe, createRecipe, seed
src/               Frontend (React)
  App.tsx          Routing (hash-based): home ↔ recipe detail ↔ suggest, auth gate
  AuthPage.tsx     Sign in / create account
  HomePage.tsx     Featured + community recipe grids, search + category filter, logout
  SuggestPage.tsx  Community recipe upload form
  RecipeDetail.tsx Ingredients + steps view
  session.ts       Session token storage + auth state hook
```

## Lint & Type Check

```sh
npm run lint
npm run build   # runs tsc then vite build
```