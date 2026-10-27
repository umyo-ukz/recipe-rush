export type DietaryTagMeta = {
  tag: string;
  emoji: string;
  blurb: string;
};

export const DIETARY_TAG_META: DietaryTagMeta[] = [
  {
    tag: "Vegetarian",
    emoji: "🥕",
    blurb: "No meat or fish on the plate.",
  },
  {
    tag: "Vegan",
    emoji: "🌿",
    blurb: "Skip animal products entirely — no dairy, eggs or honey.",
  },
  {
    tag: "Gluten-Free",
    emoji: "🌾",
    blurb: "Watch out for flour, pasta, bread and wheat.",
  },
  {
    tag: "Dairy-Free",
    emoji: "🥛",
    blurb: "No milk, cheese, butter or cream.",
  },
  {
    tag: "Nut-Free",
    emoji: "🥜",
    blurb: "Keep peanuts and tree nuts out of the bowl.",
  },
];

export function dietTagMeta(tag: string): DietaryTagMeta {
  const found = DIETARY_TAG_META.find((meta) => meta.tag === tag);
  if (found !== undefined) {
    return found;
  }
  return { tag, emoji: "🍽️", blurb: "" };
}