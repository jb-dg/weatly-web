// Terms of Use, English — source : cook-planner/marketing/site-web/terms-en.md
// (partie « CONTENT TO PUBLISH »). BROUILLON À FAIRE RELIRE PAR UN JURISTE : la page n'est
// publiée (sitemap, indexation, lien du pied de page) que si TERMS_PUBLISHED est vrai
// (lib/appConfig.ts), ce que tests/legalContent.test.ts interdit tant qu'un champ
// [TO COMPLETE …] subsiste. Aucune identité, adresse ni numéro n'est inventé.
import { APP_ALIAS_DOMAIN, APP_DOMAIN, APP_NAME, SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/appConfig";

import type { LegalDoc } from "./types";

const contact = `[${SUPPORT_EMAIL}](${SUPPORT_MAILTO})`;

const termsEn: LegalDoc = {
  title: "Terms of Use",
  updated: `[TO COMPLETE: date]`,
  numbered: true,
  intro: [
    { p: `These terms explain how to use the app. By creating an account, you accept them. If you don't agree, don't use the app.` },
  ],
  sections: [
    {
      id: "purpose",
      title: `What the app is for`,
      blocks: [
        { p: `${APP_NAME} ("the app") is a mobile app, with a website at ${APP_DOMAIN}, for planning meals together: a meal plan for the week (lunch and dinner), your cookbooks, and a shopping list, shared in real time with the members of your household. It is free for now. The app doesn't offer a recipe catalog: the recipes are the ones you add yourself.` },
      ],
    },
    {
      id: "account",
      title: `Your account and your household`,
      blocks: [
        {
          ul: [
            `You can log in with Apple (on iPhone, iPad, and the website), Google, or your email. The information you give must be accurate, and you keep your login details to yourself.`,
            `The app isn't meant for children under 15 (see the [Privacy Policy](/en/privacy)).`,
            `You're responsible for what happens with your account. If you think it was used without your permission, change your password and write to us (see "Publisher and contact").`,
            `A **household** brings together the people who share a meal plan, recipes, and a shopping list. You can create one or join one with an invite code, or with an invite saved for your email address. An account belongs to one household at a time.`,
            `There are two roles. The **Admin** (the person who created the household, or who was given the role) invites members, can remove them, renames the household, and can pass the role to another member; they can delete the household when they're the only one in it. **Members** use the household's planner, cookbooks, and shopping list and can leave at any time.`,
            `Your username and photo are visible to the members of your household. Choose them so they don't harm others.`,
            `When you add a cookbook, a recipe, or a meal to the household, the other members can see it and, depending on the screen, edit it. Think about it before you share.`,
          ],
        },
      ],
    },
    {
      id: "content",
      title: `Your content`,
      blocks: [
        {
          ul: [
            `**What belongs to you.** Your recipes, photos, notes, and lists remain yours. You only allow us to store and display them to make the app work (for example, showing them to your household members when you share them).`,
            `**What you can add.** Your own recipes, those of your family or friends with their permission, and content you have the right to use.`,
            `**What you must not add.** Content that belongs to someone else (text, photo, cookbook, website) if you don't have the right to use it; illegal, hateful, or misleading content, or content that violates a person's privacy; photos of people without their consent.`,
            `**If it's reported to us.** We may remove content that doesn't follow these terms, or suspend an account in case of repeated abuse.`,
          ],
        },
      ],
    },
    {
      id: "import",
      title: `Importing a recipe from a link`,
      blocks: [
        { p: `You can add a recipe by pasting a link, pasting text, or entering it by hand. With a link, the app downloads the page that **you** point to, reads it on your phone, and pulls the recipe text from it to pre-fill your recipe. Photos from the page aren't imported. The original link is kept in the recipe ("Source link").` },
        {
          ul: [
            `You choose the pages you import; **you're responsible for what you import and how you use it**. Make sure you have the right to keep this content for your personal use.`,
            `The app doesn't check a site's rights over its content and doesn't give any permission to reuse someone else's content.`,
            `Don't import content to republish it, sell it, or share it outside your household. If a site asks you to remove its content, remove it from your recipes.`,
            `If you hold rights and you notice that content belonging to you has been imported, write to us (see "Publisher and contact"): we'll look into your request.`,
          ],
        },
      ],
    },
    {
      id: "availability",
      title: `Availability of the service`,
      blocks: [
        { p: `We do our best to keep the app working, but we can't promise it will always be available, error-free, or uninterrupted (maintenance, outage, store or device updates, no network). The app may evolve, and some features may change or disappear. Keep a copy of your important recipes if they matter a lot to you.` },
      ],
    },
    {
      id: "deletion",
      title: `Deleting your account`,
      blocks: [
        {
          ul: [
            `In **Profile → Settings → Danger zone**, you can erase your data (recipes, meal plan, shopping list, and your place in the household) and keep your account, or delete your account entirely. Either way, deletion is **permanent**.`,
            `Either way, you leave your household. If it has other members, what you added to it stays available to them, and if you're its Admin, the role passes to another member. The household is only deleted if you're alone in it.`,
            `**Your recipe photos are not deleted automatically** with your account: your recipes disappear, but the photo files stay stored until you ask us to delete them, at ${SUPPORT_EMAIL} (ideally before you delete your account). Details in the [Privacy Policy](/en/privacy).`,
            `The information kept after deletion, and for how long, is described in the [Privacy Policy](/en/privacy).`,
            `We may suspend or close an account that doesn't follow these terms, after warning you when possible.`,
          ],
        },
      ],
    },
    {
      id: "ip",
      title: `Intellectual property of the app`,
      blocks: [
        { p: `The app's name, logo, illustrations, texts, design, and code belong to Jean-Baptiste DE GENNARO or its licensors. You may use it for your personal use and your household's. You may not copy, resell, or modify it, or use its name or logo, without written permission. Third-party fonts and components remain subject to their own licenses.` },
      ],
    },
    {
      id: "liability",
      title: `Limitation of liability`,
      blocks: [
        { p: `The app is provided "as is". It helps you organize your meals, but it doesn't replace your judgment: recipes are the users', and we don't check their accuracy, quantities, cooking, or allergens and dietary needs. Always check these yourself.` },
        { p: `To the extent permitted by law, we aren't liable for indirect damages, for loss of data or of content added by users, or for any use of the app that goes against these terms. Nothing in these terms limits the rights the law gives you, in particular as a consumer, or our liability where the law doesn't allow it to be limited. [TO COMPLETE: wording to be validated by a lawyer.]` },
      ],
    },
    {
      id: "changes",
      title: `Changes to these terms`,
      blocks: [
        { p: `We may update these terms, for example if the app changes. For an important change, we'll tell you before it takes effect, by email to the address of your account and by a notice on the website; the update date at the top of this page will change. If you keep using the app after that date, you accept the new version; otherwise, you can delete your account.` },
      ],
    },
    {
      id: "law",
      title: `Governing law`,
      blocks: [
        { p: `These terms are governed by **French law**. In case of a dispute, we'll first try to find an amicable solution. Since the service is free for now, no consumer mediator applies at this time. Failing an agreement, the competent courts are those determined by law. [TO COMPLETE: to be confirmed by a lawyer, including for users outside France.]` },
      ],
    },
    {
      id: "publisher",
      title: `Publisher and contact`,
      blocks: [
        {
          ul: [
            `Publisher: Jean-Baptiste DE GENNARO`,
            `Status and number (SIRET or equivalent): private individual (non-professional); SIRET: [TO COMPLETE: SIRET]`,
            `Publication director: Jean-Baptiste DE GENNARO`,
            `The publisher is a non-professional private individual, so his personal address is not published; he has provided his identity to the website host, which can pass it on to the competent authorities.`,
            `Website host: o2switch (SAS), Chemin des Pardiaux, 63000 Clermont-Ferrand, France; phone: 04 44 44 60 40. The app also uses Supabase for its data (see the [Privacy Policy](/en/privacy)).`,
            `Contact: ${contact} or the [Help and contact](/en/support) page`,
          ],
        },
      ],
    },
  ],
};

export default termsEn;
