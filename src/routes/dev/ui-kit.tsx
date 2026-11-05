import type { MetaFunction } from "react-router";

import { UiKitDemo } from "@/components/ui/demo/UiKitDemo";

// Démonstration du kit : route enregistrée seulement hors production (src/routes.ts).
export const meta: MetaFunction = () => [
  { title: "UI kit" },
  { name: "robots", content: "noindex, nofollow" },
];

export default UiKitDemo;
