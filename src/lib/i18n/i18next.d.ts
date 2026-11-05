import "i18next";

import type { defaultNS, resources } from "@/locales";

// Comme l'app : chaque clé de t() est vérifiée contre les fichiers français.
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: typeof defaultNS;
    resources: (typeof resources)["fr"];
  }
}
