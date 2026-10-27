import { useEffect, useState } from "react";
import { AuthPage } from "./AuthPage";
import { HomePage } from "./HomePage";
import { RecipeDetail } from "./RecipeDetail";
import { SuggestPage } from "./SuggestPage";
import { SavedPage } from "./SavedPage";
import { PantryPage } from "./PantryPage";
import { PreferencesPage } from "./PreferencesPage";
import { useSession } from "./session";

type Route =
  | { name: "home" }
  | { name: "recipe"; recipeId: string }
  | { name: "suggest" }
  | { name: "saved" }
  | { name: "pantry" }
  | { name: "preferences" };

function parseHash(): Route {
  if (window.location.hash.startsWith("#/suggest")) {
    return { name: "suggest" };
  }
  if (window.location.hash.startsWith("#/saved")) {
    return { name: "saved" };
  }
  if (window.location.hash.startsWith("#/pantry")) {
    return { name: "pantry" };
  }
  if (window.location.hash.startsWith("#/preferences")) {
    return { name: "preferences" };
  }
  const match = /^#\/recipe\/(.+)$/.exec(window.location.hash);
  if (match !== null) {
    return { name: "recipe", recipeId: match[1] };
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
    if (session === null && route.name !== "home") {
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
    return (
      <SavedPage
        token={session.token}
        onBack={goHome}
      />
    );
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