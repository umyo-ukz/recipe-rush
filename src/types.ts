import type { Doc, Id } from "../convex/_generated/dataModel";

export type Recipe = Doc<"recipes">;
export type RecipeId = Id<"recipes">;

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  preferences: string[];
};