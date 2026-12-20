import { CATEGORIES } from "./core.mjs";

function localDatePlus(days, now = new Date()) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function makeDemoItems(now = new Date()) {
  return [
    { id: "demo-tomato", name: "Tomatoes", category: "produce", dueDate: localDatePlus(1, now) },
    { id: "demo-spinach", name: "Spinach", category: "produce", dueDate: localDatePlus(2, now) },
    { id: "demo-eggs", name: "Eggs", category: "protein", dueDate: localDatePlus(4, now) },
    { id: "demo-yogurt", name: "Yogurt", category: "dairy", dueDate: localDatePlus(6, now) },
    { id: "demo-rice", name: "Cooked rice", category: "pantry", dueDate: localDatePlus(0, now) },
    { id: "demo-carrots", name: "Carrots", category: "produce", dueDate: localDatePlus(9, now) },
  ].map((item) => ({ ...item, icon: CATEGORIES[item.category].emoji }));
}

export const MEALS = Object.freeze([
  Object.freeze({
    id: "tomato-egg-toast", title: "Tomato & egg toast", time: 12, emoji: "🍅",
    ingredients: Object.freeze([
      Object.freeze({ label: "bread", aliases: ["bread", "toast", "sourdough"] }),
      Object.freeze({ label: "eggs", aliases: ["egg", "eggs"] }),
      Object.freeze({ label: "tomatoes", aliases: ["tomato", "tomatoes"] }),
    ]),
    steps: "Toast bread; cook the egg; warm chopped tomato with a pinch of salt; pile it all together.",
  }),
  Object.freeze({
    id: "green-omelette", title: "Greens & cheese omelette", time: 15, emoji: "🥚",
    ingredients: Object.freeze([
      Object.freeze({ label: "eggs", aliases: ["egg", "eggs"] }),
      Object.freeze({ label: "greens", aliases: ["spinach", "kale", "greens", "lettuce"] }),
      Object.freeze({ label: "cheese", aliases: ["cheese", "cheddar", "feta"] }),
    ]),
    steps: "Wilt chopped greens, pour in beaten eggs, add cheese, and cook until set to your usual safe standard.",
  }),
  Object.freeze({
    id: "quick-fried-rice", title: "Use-it-up fried rice", time: 18, emoji: "🍚",
    ingredients: Object.freeze([
      Object.freeze({ label: "cooked rice", aliases: ["rice"] }),
      Object.freeze({ label: "eggs", aliases: ["egg", "eggs"] }),
      Object.freeze({ label: "vegetables", aliases: ["carrot", "carrots", "peas", "pepper", "broccoli", "vegetable", "vegetables"] }),
    ]),
    steps: "Stir-fry chopped vegetables, add rice, then fold in egg. Season with a sauce you already like.",
  }),
  Object.freeze({
    id: "tomato-pasta", title: "Tomato & greens pasta", time: 20, emoji: "🍝",
    ingredients: Object.freeze([
      Object.freeze({ label: "pasta", aliases: ["pasta", "spaghetti", "penne"] }),
      Object.freeze({ label: "tomatoes", aliases: ["tomato", "tomatoes"] }),
      Object.freeze({ label: "greens", aliases: ["spinach", "kale", "greens"] }),
    ]),
    steps: "Cook pasta; soften chopped tomato in a pan; stir in greens and drained pasta with a splash of pasta water.",
  }),
  Object.freeze({
    id: "carrot-yogurt-bowl", title: "Crunchy carrot yogurt bowl", time: 10, emoji: "🥕",
    ingredients: Object.freeze([
      Object.freeze({ label: "carrots", aliases: ["carrot", "carrots"] }),
      Object.freeze({ label: "yogurt", aliases: ["yogurt", "yoghurt"] }),
      Object.freeze({ label: "bread or grains", aliases: ["bread", "rice", "quinoa", "grain"] }),
    ]),
    steps: "Grate or ribbon carrots; spoon yogurt over toast or grains; add salt, pepper, and any herbs you have.",
  }),
  Object.freeze({
    id: "tomato-rice-bowl", title: "Tomato egg rice bowl", time: 15, emoji: "🍲",
    ingredients: Object.freeze([
      Object.freeze({ label: "rice", aliases: ["rice"] }),
      Object.freeze({ label: "eggs", aliases: ["egg", "eggs"] }),
      Object.freeze({ label: "tomatoes", aliases: ["tomato", "tomatoes"] }),
    ]),
    steps: "Warm rice; cook tomato until soft; top with a cooked egg and any herbs or sauce you enjoy.",
  }),
]);
