import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { RecipeId } from "./types";

export function useSavedRecipes(token: string) {
  const savedIds = useQuery(api.userData.listSavedIds, { token });
  const saveRecipe = useMutation(api.userData.saveRecipe);
  const unsaveRecipe = useMutation(api.userData.unsaveRecipe);

  const toggleSaved = async (recipeId: RecipeId) => {
    if (savedIds === undefined || !savedIds.includes(recipeId)) {
      await saveRecipe({ token, recipeId });
    } else {
      await unsaveRecipe({ token, recipeId });
    }
  };

  return {
    savedIds: new Set(savedIds ?? []),
    toggleSaved,
  };
}