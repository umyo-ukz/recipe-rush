import { useEffect, useState } from "react";
import { AuthPage } from "./AuthPage";
import { HomePage } from "./HomePage";
import { RecipeDetail } from "./RecipeDetail";
import { SuggestPage } from "./SuggestPage";
import { useSession } from "./session";

type Route =
  | { name: "home" }
  | { name: "recipe"; recipeId: string }
  | { name: "suggest" };

function parseHash(): Route {
  if (window.location.hash.startsWith("#/suggest")) {
    return { name: "suggest" };
  }
  const match = /^#\/recipe\/(.+)$/.exec(window.location.hash);
  if (match !== null) {
    return { name: "recipe", recipeId: match[1] };
  }
  return { name: "home" };
}

export default function App() {
  const { session, loading, signIn, signUp, signOut } = useSession();
  const [route, setRoute] = useState<Route>(parseHash);

  // Hash-based routing keeps sprint 1 dependency-free (no router library yet).
  useEffect(() => {
    const onHashChange = () => setRoute(parseHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  // Not logged in: only the auth screen is reachable; reset any deep link.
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
        onDone={() => {
          window.location.hash = "";
        }}
        onBack={() => {
          window.location.hash = "";
        }}
      />
    );
  }

  if (route.name === "recipe") {
    return (
      <RecipeDetail
        recipeId={route.recipeId}
        onBack={() => {
          window.location.hash = "";
        }}
        onMissing={() => {
          window.location.hash = "";
        }}
      />
    );
  }
  return (
    <HomePage
      userName={session.user.name}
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