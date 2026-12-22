// Corrected Privacy Policy, English — source : cook-planner/marketing/site-web/privacy-ecarts.md §3
// (agent marketing). Texte repris à l'identique ; la marque, le domaine et l'e-mail viennent de lib/appConfig.ts.
// Les champs [TO COMPLETE …] sont des faits que seul l'éditeur peut fournir (docs/demandes-contenu.md) :
// ils s'affichent en surbrillance dans la page, jamais remplacés par une valeur inventée. À faire relire par un juriste.
import {
  APP_ALIAS_DOMAIN,
  APP_DOMAIN,
  APP_NAME,
  SUPPORT_EMAIL,
  TERMS_PUBLISHED,
} from "@/lib/appConfig";

import type { LegalDoc } from "./types";

// Les conditions d'utilisation ne sont citées (et liées) que lorsqu'elles sont publiées.
const termsSentence = TERMS_PUBLISHED
  ? " It goes with our [Terms of Use](/en/terms)."
  : "";

const privacyEn: LegalDoc = {
  title: "Privacy Policy",
  note: `This policy is available in French and English. If they differ, the French version prevails.`,
  updated: "22/12/2026",
  numbered: true,
  sections: [
    {
      id: "controller",
      title: `Who is responsible for your data`,
      blocks: [
        {
          p: `${APP_NAME} is an app and a website (${APP_DOMAIN}; ${APP_ALIAS_DOMAIN} redirects to ${APP_DOMAIN}) published by Jean-Baptiste DE GENNARO, a private individual (non-professional) and publication director, "we". His personal address is not published: he has provided his identity to the website host, o2switch (SAS), Chemin des Pardiaux, 63000 Clermont-Ferrand, France, phone 04 44 44 60 40; contact is by email at ${SUPPORT_EMAIL}. We are responsible for processing the personal data described in this document, within the meaning of the General Data Protection Regulation (GDPR).`,
        },
        {
          p: `For any question or request about your data, write to us at ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    {
      id: "scope",
      title: `What this policy covers`,
      blocks: [
        {
          p: `This policy applies to the ${APP_NAME} mobile app (iOS and Android, identifier \`com.jbdg.weatly\`) and to the ${APP_DOMAIN} website, which give access to the same accounts and the same data.${termsSentence}`,
        },
      ],
    },
    {
      id: "data",
      title: `The data we collect`,
      blocks: [
        { p: `We only collect what ${APP_NAME} needs to work:` },
        {
          ul: [
            `**Account**: your email address, your password (kept in a form we can't read), and a unique ID created with the account.`,
            `**Profile**: a username, which you choose; until you do, ${APP_NAME} creates one from the part of your email before the "@". An optional profile photo. A copy of your email address is also kept in your profile. Your household members see your username and your photo.`,
            `**Logging in with Google or Apple**: if you choose this method, the authentication service (Supabase Auth) keeps what the provider shares. For Google: your email address, your name, your profile photo (a link provided by Google), your account ID at Google, and email address verification flags. For Apple: depending on what Apple shares (for example an email address, which Apple may hide behind a private relay, and a name). We never receive or store your Google or Apple password.`,
            `**What you create**: your recipes (title, ingredients, steps, time, difficulty, number of servings, note, source link, photos), your cookbooks, your favorites, your meal plan (lunches, dinners, free notes), and your shopping list.`,
            `**Household**: the household's name, its invite code, the list of its members and their roles, and the email addresses of the people you invite. An invite is kept with its status, the date of your reply, and the invited person's email address, including once it has been handled, as long as the household exists and the person who sent it has an account; it is deleted with the household or with that person's account. We don't purge them automatically. When you enter an invite code, we record your account ID, the number of rejected codes and the time this count started, to limit abusive attempts. This information is kept until your account is deleted.`,
            `**Importing a recipe from a link**: the address you paste is sent to a function hosted at Supabase, which downloads the page and sends it back to your phone. Your phone reads the page and pulls the recipe text from it. We only keep the recipe you save, with its original address (the source link). The function logs nothing and stores neither the address nor the page. The Supabase platform's own logs do, however, keep technical metadata about the request (time, status, headers, probably including your IP address), without the imported address or the page content, for a period that depends on the Supabase plan, on the order of a few days at most. The site you point to sees Supabase's servers, not your IP address. If the function fails, the app (the website has no such fallback) downloads the page directly from your phone: the site then sees your IP address. Photos from the page aren't imported.`,
            `**Importing a recipe from pasted text**: the text is read on your phone. It only reaches our servers if you save the recipe.`,
            `**Photos**: the ones you pick from your photo library (the app uses neither the camera nor the microphone): your profile photo and your recipe photos. They're stored at Supabase (a file storage service, separate from the database), and each one has an unlisted web address: anyone who knows that exact address can open it. Recipe photos are deleted from storage along with their recipe (see sections 7 and 8).`,
            `**On your device**: your language, the draft of a recipe in progress, and your login session.`,
            `**App updates**: when it starts, the mobile app asks Expo (u.expo.dev) whether an update is available. Expo then receives a random ID specific to your installation of the app, the platform (iOS or Android), the app's runtime version, the update channel, update IDs, and your IP address. After a crash at startup, the (truncated) error message may also be sent to it.`,
          ],
        },
        {
          p: `We don't collect your location, your contacts, or any payment, health, or browsing data. Camera and microphone access is turned off in the app. No advertising ID is collected, and no third-party analytics, advertising, or crash-tracking tool is built into ${APP_NAME}, in the app or on the website. The app doesn't send push notifications. The website hosts its own fonts: your browser contacts no third-party font service.`,
        },
      ],
    },
    {
      id: "purposes",
      title: `Why we use this data`,
      blocks: [
        {
          ul: [
            `Create and secure your account, and let you log in.`,
            `Run the planner, the cookbooks, and the shopping list, including sharing them between the members of a household.`,
            `Read a recipe's page when you import it from a link.`,
            `Personalize your profile (username, photo).`,
            `Send you the emails that are strictly necessary: account confirmation and password reset. ${APP_NAME} doesn't send emails for household invites.`,
            `Keep the app up to date and keep the service secure.`,
          ],
        },
        {
          p: `These uses rest on the contract between us when you use ${APP_NAME} (access to the service), and on our legitimate interest in keeping the app secure. We don't profile you or make automated decisions about you, and we never sell or rent your data.`,
        },
      ],
    },
    {
      id: "processors",
      title: `Who we share your data with`,
      blocks: [
        {
          p: `${APP_NAME} relies on technical providers that process your data on our behalf, only to run the service:`,
        },
        {
          ul: [
            `**Supabase**: database, authentication, photo storage, and functions (importing a recipe from a link, account deletion, deleting recipe photos). Exchanges with Supabase are encrypted (HTTPS/TLS).`,
            `**O2switch** (a simplified joint-stock company, Chemin des Pardiaux, 63000 Clermont-Ferrand, France): hosting the ${APP_DOMAIN} website, and sending the confirmation and password reset emails from noreply@${APP_DOMAIN}. For sending, O2switch sees the recipient's address and the content of the email.`,
            `**Expo**: updates of the mobile app (see section 3).`,
            `**Google and Apple**: only if you use "Continue with Google" or "Continue with Apple". They then act as identity providers, under their own privacy rules.`,
          ],
        },
        {
          p: `Your household members see your username, your photo, and what you share with the household. When you import a recipe from a link, the site you point to receives a request from our servers (see section 3).`,
        },
        {
          p: `We don't share your data with any other third party, and in particular with no advertising network. Supabase acts as a processor within the meaning of Article 28 of the GDPR for hosting the database, in an EU region (Stockholm, Sweden: AWS eu-north-1), and its data processing agreement (DPA), incorporated into its terms of service, governs this processing.`,
        },
      ],
    },
    {
      id: "hosting",
      title: `Where your data is hosted`,
      blocks: [
        {
          p: `Your database and photos are hosted at Supabase, in the AWS eu-north-1 region (Stockholm, Sweden), within the European Union. The ${APP_DOMAIN} website is hosted at O2switch, a company headquartered in France, with its servers in France. The authentication emails also go through O2switch's servers.`,
        },
        {
          p: `Some providers (Expo, Google, Apple, and Supabase as a company) may process or transfer data outside the European Union: Supabase transfers some data to Singapore and the United States; Expo and Google are based in the United States. These transfers rely on safeguards such as standard contractual clauses or the EU-US Data Privacy Framework. If this changes, this policy will be updated.`,
        },
      ],
    },
    {
      id: "retention",
      title: `How long we keep your data`,
      blocks: [
        {
          p: `Your data is kept as long as your account exists. If you erase your data or delete your account (see the next section), your personal data is deleted right away, including your recipe photos. Three points:`,
        },
        {
          ul: [
            `What you added in a household with other members stays available to them.`,
            `As of today, we don't run any scheduled backup of the database. If this changes, this policy will be updated.`,
            {
              text: `**Your recipe photos** are kept in Supabase's file storage, each with an unlisted web address. They are deleted from storage:`,
              ul: [
                `when you delete the recipe;`,
                `when you delete your account;`,
                `when you use "Erase all my data".`,
                `*One exception:* a photo still used by another recipe isn't deleted as long as that recipe exists. This is the case for photos of recipes kept for the other members of your household: they are deleted along with those recipes. If a recipe photo seems to remain anyway, write to ${SUPPORT_EMAIL} from your account's email address: we delete it within 30 days and confirm by email.`,
              ],
            },
          ],
        },
      ],
    },
    {
      id: "deletion",
      title: `Deleting your data and your account`,
      blocks: [
        {
          p: `You stay in control of your data, in the app (**Profile → Settings → Danger zone**) as on the website (**Profile → Settings → Danger zone**, same buttons):`,
        },
        {
          ul: [
            `**"Erase all my data"** deletes your recipes and their photos, meal plan, shopping list, drafts, and profile photo, and removes you from your household. Your account stays active: your email address and username are kept.`,
            `**"Delete my account"** deletes your account, your profile (username, email, photo), your recipes with their photos, and your other personal data. It can't be undone.`,
          ],
        },
        {
          p: `Either way, you leave your household: what you added to it stays available to the other members, and if you were the admin, the role passes to another member. The household is only deleted if you're alone in it.`,
        },
        {
          p: `**Recipe photos:** they are deleted along with their recipes. Only the photos of recipes kept for the other members of your household remain, until those recipes are deleted (see section 7).`,
        },
        {
          p: `You can also ask us to delete your account by email at ${SUPPORT_EMAIL}, without installing the app.`,
        },
        {
          p: `If your account is linked to Apple, the iPhone and iPad app asks you to sign in with Apple when you delete it: we send Apple the single-use code it gives us, to remove Weatly’s access to your Apple Account. We don't keep that code or any Apple token. From the website or the Android app, you can remove this access in your Apple Account settings.`,
        },
      ],
    },
    {
      id: "rights",
      title: `Your rights`,
      blocks: [
        {
          p: `Under the GDPR, you have the right to access, rectify, erase, restrict, port, and object to the use of your personal data. In the app, you can change your username and photo, erase your data, and delete your account. For anything else (receiving a copy of your data, restriction, objection, portability), write to us at ${SUPPORT_EMAIL}. We reply within one month at most.`,
        },
        {
          p: `If you believe your rights aren't being respected, you can file a complaint with the CNIL (www.cnil.fr), the French data protection authority.`,
        },
      ],
    },
    {
      id: "minors",
      title: `Use by minors`,
      blocks: [
        {
          p: `${APP_NAME} isn't meant for children under 15. We don't knowingly collect data from minors under that age without the consent of a parent or legal guardian.`,
        },
      ],
    },
    {
      id: "cookies",
      title: `Cookies and local storage`,
      blocks: [
        {
          p: `The ${APP_DOMAIN} website only uses the local storage the service needs, in particular to keep your login session. The app keeps your session, your language, and the draft of a recipe in progress on your device. We use no analytics or advertising cookies, and no third-party trackers. The website's fonts are served by the website itself: no call to a third-party font service, so no data is sent to a third party for this.`,
        },
      ],
    },
    {
      id: "changes",
      title: `Changes to this policy`,
      blocks: [
        {
          p: `We may update this policy, for example if the app changes or the regulations do. The date of the last update is at the top of this page. For an important change, we'll tell you before it takes effect, by email at your account's address and through a notice on the website.`,
        },
      ],
    },
    {
      id: "contact",
      title: `Contact us`,
      blocks: [
        {
          p: `For any question about this policy or your personal data: ${SUPPORT_EMAIL}.`,
        },
      ],
    },
  ],
};

export default privacyEn;
