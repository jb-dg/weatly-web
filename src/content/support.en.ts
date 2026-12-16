// Help and contact, English — source validée par l'agent marketing :
// cook-planner/marketing/site-web/support-faq-en.md (partie « CONTENT TO PUBLISH »).
// Texte repris à l'identique ; la marque, le domaine et l'e-mail viennent de lib/appConfig.ts.
// Les champs [TO COMPLETE …] sont des demandes de contenu (docs/demandes-contenu.md), jamais inventés.
import { APP_ALIAS_DOMAIN, APP_DOMAIN, APP_NAME, SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/appConfig";

import type { SupportDoc } from "./types";

const contact = `[${SUPPORT_EMAIL}](${SUPPORT_MAILTO})`;

const supportEn: SupportDoc = {
  title: "Help and contact",
  updated: `[TO COMPLETE: publication date]`,
  numbered: false,
  contact: {
    id: "contact",
    title: "Contact us",
    blocks: [
      { p: `A question, a bug, an idea? Write to us at ${contact}. Tell us whether you use the app (iPhone, iPad, or Android) or the ${APP_DOMAIN} website, and give us your account email: it helps us reply faster.` },
    ],
  },
  faqTitle: "Frequently asked questions",
  faq: [
    {
      id: "household",
      q: `How do I create or join a household?`,
      a: [
        { p: `In the app, open the **Profile** tab, then **My household** (on the website, click your photo at the top right). There you can **create a household**, or join one with **"I have a code"**: that's the invite code the household admin gave you. If someone invited you using your email address, their invite shows up in the same place: tap **Accept**.` },
        { p: `An account belongs to one household at a time. When you join a household, the app asks whether you want to add the recipes, cookbooks, shopping items, and meal plans you'd already created. If you say no, they stay private.` },
      ],
    },
    {
      id: "invite",
      q: `How do I invite the other members of my household?`,
      a: [
        { p: `Only the household admin (the person who created it, or who was given the role) can invite people. In **Profile → My household**, tap **Invite a member**, then choose:` },
        {
          ul: [
            `**Share the code**: sends the invite code by text, WhatsApp, and so on. The person enters it in Profile → My household → "I have a code".`,
            `**Invite by email**: the invite is saved for that address. No email is sent: it shows up in the person's app when they log in with that address, even if they don't have an account yet. Let them know yourself.`,
          ],
        },
        { p: `Household members share the same planner, the same recipes, and the same shopping list. For a cookbook, you choose whether it's "Private" or "Shared with household".` },
      ],
    },
    {
      id: "import-recipe",
      q: `How do I import a recipe?`,
      a: [
        { p: `In the **Recipes** tab, tap **+** in the app, or **New recipe** on the website, then choose a source:` },
        {
          ul: [
            `**Web link**: paste the address of a recipe page.`,
            `**Paste text**: paste the text of the recipe.`,
            `**Manual**: you enter the recipe step by step.`,
          ],
        },
        { p: `With a link or a text, ${APP_NAME} fills in what it finds: title, ingredients, steps, time, and number of servings. The result depends on the site or the text, so check and complete it before saving it to the cookbook of your choice. Photos from the page aren't imported: you can add your own. The original link is kept as "Source link".` },
      ],
    },
    {
      id: "shopping-list",
      q: `How does the shared shopping list work?`,
      a: [
        { p: `In the **Shopping** tab, you can fill the list three ways: add an item by hand, **From a recipe** (its ingredients), or **From this week** (the ingredients of the meals in your planner that are linked to a recipe; meals entered as a note have no ingredients).` },
        { p: `When an item already exists with the same name and the same unit, the quantities add up instead of creating a duplicate. Different units (g and kg, for example) stay on two lines: ${APP_NAME} doesn't convert units. Items are sorted by aisle (Produce, Fridge, Pantry, Drinks, Frozen, Other).` },
        { p: `As soon as a household member checks an item, the others see it. "Clear checked items" tidies up the list.` },
      ],
    },
    {
      id: "no-email",
      q: `I'm not getting the confirmation or password reset email`,
      a: [
        { p: `First check your spam folder or the Promotions tab. On the "Check your email" screen, **Resend** sends a new link (wait a few seconds between two sends). Open the link on the device where you made the request. It expires after 1 hour.` },
        { p: `If nothing arrives after a few minutes, check the address you entered, then write to us at ${contact} with your account email.` },
      ],
    },
    {
      id: "delete-account",
      q: `How do I delete my data or my account?`,
      a: [
        { p: `In the app, open **Profile → Settings**, under **Danger zone**:` },
        {
          ul: [
            `**Erase all my data** deletes your recipes, planner, shopping list, and profile photo, and removes you from your household. Your account stays active.`,
            `**Delete my account** deletes your account, your profile, and your personal data.`,
          ],
        },
        { p: `Either way, it's permanent, after two confirmations, and you leave your household. If it has other members, what you added to it stays available to them, and if you were the admin, the role passes to another member. The household is only deleted if you're alone in it.` },
        { p: `Your recipe photos are deleted too. Exception: photos of recipes kept for other household members stay as long as those recipes exist. More details in our [Privacy Policy](/en/privacy).` },
        { p: `You can also ask us by email to delete your account.` },
      ],
    },
    {
      id: "free",
      q: `Is ${APP_NAME} free?`,
      a: [
        { p: `Yes. ${APP_NAME} is free, and there's no imposed recipe catalog: the recipes are yours and your household's.` },
      ],
    },
    {
      id: "devices",
      q: `Which devices is ${APP_NAME} available on?`,
      a: [
        { p: `${APP_NAME} is an app for iPhone, iPad, and Android. The ${APP_DOMAIN} website gives you access to the same account and the same data from a browser.` },
      ],
    },
    {
      id: "cookbooks",
      q: `How do cookbooks work?`,
      a: [
        { p: `A cookbook groups recipes together. In the **Recipes** tab, create one with **New cookbook** (on the website: **Create a cookbook**) and choose "Private" or "Shared with household" (without a household, a cookbook stays private). You can move a recipe from one cookbook to another, or add existing recipes with "Add from my recipes". Deleting a cookbook doesn't delete its recipes.` },
      ],
    },
    {
      id: "planner",
      q: `How do I plan my meals?`,
      a: [
        { p: `In the **Planner** tab, each day has a **Lunch** and a **Dinner**. Tap "Add a meal", then pick one of your recipes, or just type the name of the dish to keep it as a note. Switch between the Day and Week views, and change weeks with the arrows. Everything saves automatically, and your household members see the changes. From a recipe, you can also place it with "Add to planner".` },
      ],
    },
    {
      id: "leave-household",
      q: `How do I leave a household?`,
      a: [
        { p: `In **Profile → My household**, tap **Leave household**. You'll no longer share the household's planner, recipes, or shopping list. If you're the admin and there are other members, you choose who takes over the role before you go. If you're alone, you can delete the household: your recipes and planner stay available to you.` },
      ],
    },
    {
      id: "language",
      q: `How do I change the language?`,
      a: [
        { p: `In **Profile → Settings → Language**, choose **Phone** (the app follows your phone's language) or **Browser** on the website, **Français**, or **English**. If your phone is set to neither French nor English, the app shows in English. This choice stays on the device. Your recipes, notes, and names are never translated.` },
      ],
    },
    {
      id: "social-login",
      q: `Can I log in with Apple or Google?`,
      a: [
        { p: `Yes: "Continue with Apple" (on iPhone and iPad only) or "Continue with Google", in addition to email and password.` },
      ],
    },
  ],
};

export default supportEn;
