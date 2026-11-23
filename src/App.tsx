import { useEffect, useState } from "react";
import { AuthPage } from "./AuthPage";
import { HomePage } from "./HomePage";
import { RecipeDetail } from "./RecipeDetail";
import { SuggestPage } from "./SuggestPage";
import { SavedPage } from "./SavedPage";
import { PantryPage } from "./PantryPage";
import { PreferencesPage } from "./PreferencesPage";
import { MealPlannerPage } from "./MealPlannerPage";
import { ShoppingPage } from "./ShoppingPage";
import { RecommendationsPage } from "./RecommendationsPage";
import { SharedRecipePage } from "./SharedRecipePage";
import { useSession } from "./session";
import { isWeekKey, weekStartKey } from "./week";

type Route =
  | { name: "home" }
  | { name: "recipe"; recipeId: string }
  | { name: "suggest" }
  | { name: "saved" }
  | { name: "pantry" }
  | { name: "preferences" }
  | { name: "planner"; week: string }
  | { name: "shopping"; week: string }
  | { name: "recommendations" }
  | { name: "share"; recipeId: string };

function hashWeek(): string {
  const hash = window.location.hash;
  const queryIndex = hash.indexOf("?");
  const params = new URLSearchParams(
    queryIndex === -1 ? "" : hash.slice(queryIndex + 1),
  );
  const value = params.get("week");
  return isWeekKey(value) ? value : weekStartKey();
}

function parseHash(): Route {
  const hash = window.location.hash;

  if (hash.startsWith("#/suggest")) {
    return { name: "suggest" };
  }
  if (hash.startsWith("#/saved")) {
    return { name: "saved" };
  }
  if (hash.startsWith("#/pantry")) {
    return { name: "pantry" };
  }
  if (hash.startsWith("#/preferences")) {
    return { name: "preferences" };
  }
  if (hash.startsWith("#/planner")) {
    return { name: "planner", week: hashWeek() };
  }
  if (hash.startsWith("#/shopping")) {
    return { name: "shopping", week: hashWeek() };
  }
  if (hash.startsWith("#/recommendations")) {
    return { name: "recommendations" };
  }

  const shareMatch = /^#\/share\/([^?]+)/.exec(hash);
  if (shareMatch !== null) {
    return { name: "share", recipeId: shareMatch[1] };
  }

  const recipeMatch = /^#\/recipe\/(.+)$/.exec(hash);
  if (recipeMatch !== null) {
    return { name: "recipe", recipeId: recipeMatch[1].split("?")[0] };
  }
  return { name: "home" };
}

function goHome() {
  window.location.hash = "";
}

export default function App() {
  const { session, loading, signIn, signUp, signOut } = useSession();
  const [route, setRoute] = useState<Route>(parseHash);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (session === null && route.name !== "home" && route.name !== "share") {
      window.location.hash = "";
    }
  }, [session, route]);

  if (loading) {
    return (
      <main className="boot">
        <p className="eyebrow">RecipeRush</p>
        <p className="meta-note">Loading…</p>
      </main>
    );
  }

  if (route.name === "share") {
    return <SharedRecipePage recipeId={route.recipeId} />;
  }

  if (session === null) {
    return <AuthPage signIn={signIn} signUp={signUp} />;
  }

  if (route.name === "suggest") {
    return (
      <SuggestPage
        token={session.token}
        onDone={goHome}
        onBack={goHome}
      />
    );
  }

  if (route.name === "saved") {
    return <SavedPage token={session.token} onBack={goHome} />;
  }

  if (route.name === "pantry") {
    return (
      <PantryPage
        token={session.token}
        preferences={session.user.preferences}
        onBack={goHome}
      />
    );
  }

  if (route.name === "preferences") {
    return (
      <PreferencesPage
        token={session.token}
        preferences={session.user.preferences}
        onBack={goHome}
      />
    );
  }

  if (route.name === "planner") {
    return (
      <MealPlannerPage
        token={session.token}
        week={route.week}
        onBack={goHome}
        onWeekChange={(week) => {
          window.location.hash = `#/planner?week=${week}`;
        }}
      />
    );
  }

  if (route.name === "shopping") {
    return (
      <ShoppingPage
        token={session.token}
        week={route.week}
        onBack={goHome}
        onWeekChange={(week) => {
          window.location.hash = `#/shopping?week=${week}`;
        }}
      />
    );
  }

  if (route.name === "recommendations") {
    return (
      <RecommendationsPage token={session.token} onBack={goHome} />
    );
  }

  if (route.name === "recipe") {
    return (
      <RecipeDetail
        recipeId={route.recipeId}
        token={session.token}
        onBack={goHome}
        onMissing={goHome}
      />
    );
  }
  return (
    <HomePage
      userName={session.user.name}
      token={session.token}
      preferences={session.user.preferences}
      onSignOut={() => void signOut()}
      onSuggest={() => {
        window.location.hash = "#/suggest";
      }}
      openRecipe={(recipeId: string) => {
        window.location.hash = `#/recipe/${recipeId}`;
      }}
    />
  );
}
