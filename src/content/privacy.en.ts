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
const termsSentence = TERMS_PUBLISHED ? " It goes with our [Terms of Use](/en/terms)." : "";

const privacyEn: LegalDoc = {
  title: "Privacy Policy",
  note: `This policy is available in French and English. If they differ, the [TO COMPLETE: French?] version prevails.`,
  updated: "[TO COMPLETE: date]",
  numbered: true,
  sections: [
    {
      id: "controller",
      title: `Who is responsible for your data`,
      blocks: [
        { p: `${APP_NAME} is an app and a website (${APP_DOMAIN}; ${APP_ALIAS_DOMAIN} redirects to ${APP_DOMAIN}) published by [TO COMPLETE: publisher's name, status, and address — the previous version read "JB-DG, as an individual"], "we". We are responsible for processing the personal data described in this document, within the meaning of the General Data Protection Regulation (GDPR).` },
        { p: `For any question or request about your data, write to us at ${SUPPORT_EMAIL}.` },
      ],
    },
    {
      id: "scope",
      title: `What this policy covers`,
      blocks: [
        { p: `This policy applies to the ${APP_NAME} mobile app (iOS and Android, identifier \`com.jbdg.weatly\`) and to the ${APP_DOMAIN} website, which give access to the same accounts and the same data.${termsSentence}` },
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
            `**Logging in with Google or Apple**: if you choose this method, we receive your email address and, depending on what the service shares, your name [TO COMPLETE: check in Supabase Auth what is kept, for Google and for Apple]. We never receive or store your Google or Apple password.`,
            `**What you create**: your recipes (title, ingredients, steps, time, difficulty, number of servings, note, source link, photos), your cookbooks, your favorites, your meal plan (lunches, dinners, free notes), and your shopping list.`,
            `**Household**: the household's name, its invite code, the list of its members and their roles, and the email addresses of the people you invite. An invite is kept until it's accepted, declined, or canceled [TO COMPLETE: retention period for invites that have been handled].`,
            `**Importing a recipe from a link**: the address you paste is sent to a function hosted at Supabase, which downloads the page and sends it back to your phone. Your phone reads the page and pulls the recipe text from it. We only keep the recipe you save, with its source link [TO COMPLETE: check that the function's logs don't keep the imported addresses]. The site you point to receives a request from our servers (or from your phone, if the function isn't available).`,
            `**Importing a recipe from pasted text**: the text is read on your phone. It only reaches our servers if you save the recipe.`,
            `**Photos**: the ones you pick from your photo library (the app uses neither the camera nor the microphone): your profile photo and your recipe photos. They're stored at Supabase (a file storage service, separate from the database), and each one has an unlisted web address: anyone who knows that exact address can open it. **Recipe photos are not deleted automatically with your account** (see sections 7 and 8).`,
            `**On your device**: your language, the draft of a recipe in progress, and your login session.`,
            `**App updates**: when it starts, the app asks Expo whether an update is available, which sends it some technical information [TO COMPLETE: specify which, from Expo's documentation].`,
          ],
        },
        { p: `We don't collect your location, your contacts, or any payment, health, or browsing data. Camera and microphone access is turned off in the app. No advertising ID is collected, and no third-party analytics or advertising tool is built into ${APP_NAME} [TO COMPLETE: confirm against the full list of dependencies before publishing].` },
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
        { p: `These uses rest on the contract between us when you use ${APP_NAME} (access to the service), and on our legitimate interest in keeping the app secure. We don't profile you or make automated decisions about you, and we never sell or rent your data.` },
      ],
    },
    {
      id: "processors",
      title: `Who we share your data with`,
      blocks: [
        { p: `${APP_NAME} relies on technical providers that process your data on our behalf, only to run the service:` },
        {
          ul: [
            `**Supabase**: database, authentication, photo storage, and functions (importing a recipe from a link, account deletion). Exchanges with Supabase are encrypted (HTTPS/TLS).`,
            `**O2switch** (a simplified joint-stock company, Chemin des Pardiaux, 63000 Clermont-Ferrand, France): hosting the ${APP_DOMAIN} website, and sending the confirmation and password reset emails from noreply@${APP_DOMAIN}. For sending, O2switch sees the recipient's address and the content of the email.`,
            `**Expo**: app updates.`,
            `**Google and Apple**: only if you use "Continue with Google" or "Continue with Apple". They then act as identity providers, under their own privacy rules.`,
          ],
        },
        { p: `Your household members see your username, your photo, and what you share with the household. When you import a recipe from a link, the site you point to receives a request.` },
        { p: `We don't share your data with any other third party, and in particular with no advertising network. [TO COMPLETE: confirm the data processing agreements with each provider.]` },
      ],
    },
    {
      id: "hosting",
      title: `Where your data is hosted`,
      blocks: [
        { p: `Your database and photos are hosted at Supabase, in the [TO COMPLETE: confirm in the Supabase dashboard — the project configuration shows AWS eu-north-1 (Stockholm, Sweden), within the European Union] region. The ${APP_DOMAIN} website is hosted at O2switch, a company headquartered in France [TO COMPLETE: server location, to confirm with O2switch]. The authentication emails also go through O2switch's servers.` },
        { p: `Some providers (Expo, Google, Apple, and Supabase as a company) are based outside the European Union [TO COMPLETE: exact list and applicable safeguards, for example standard contractual clauses or the EU-US data privacy framework — to be validated by a lawyer]. If this changes, this policy will be updated.` },
      ],
    },
    {
      id: "retention",
      title: `How long we keep your data`,
      blocks: [
        { p: `Your data is kept as long as your account exists. If you erase your data or delete your account (see the next section), your personal data is deleted right away, **with one exception: your recipe photos**. Three caveats:` },
        {
          ul: [
            `What you added in a household with other members stays available to them.`,
            `Copies may remain for a while in our providers' technical backups [TO COMPLETE: Supabase backup retention, to check against the plan in use].`,
            { text: `**Your recipe photos are not deleted automatically.** Here is exactly what that means:`, ul: [
                `*Where they are:* in Supabase's file storage, each with an unlisted web address.`,
                `*What is deleted with your account (or with "Erase all my data"):* your profile photo and its files, and the text of your recipes. The recipes therefore disappear from the app and the website.`,
                `*What is not:* the files of the recipe photos you uploaded. They stay in storage, and anyone who knows a photo's exact address can still open it until we delete it. If you added a photo to a recipe shared with your household, the recipe (and its photo) stays visible to the other members anyway.`,
                `*How to have them deleted:* write to ${SUPPORT_EMAIL} from your account's email address and ask for your recipe photos to be deleted, **preferably before you delete your account**: afterwards, it will be harder for us to find your files. We delete them within [TO COMPLETE: time frame, within one month like your other rights] and confirm by email.`,
            ] },
          ],
        },
      ],
    },
    {
      id: "deletion",
      title: `Deleting your data and your account`,
      blocks: [
        { p: `You stay in control of your data, in the app (**Profile → Settings → Danger zone**) as on the website (**Profile** page, same buttons [TO COMPLETE: exact path on the website, to align with the app in lot 9 of the web migration plan]):` },
        {
          ul: [
            `**"Erase all my data"** deletes your recipes, meal plan, shopping list, drafts, and profile photo, and removes you from your household. Your account stays active: your email address and username are kept.`,
            `**"Delete my account"** deletes your account, your profile (username, email, photo), and your personal data. It can't be undone.`,
          ],
        },
        { p: `Either way, you leave your household: what you added to it stays available to the other members, and if you were the admin, the role passes to another member. The household is only deleted if you're alone in it.` },
        { p: `**What is not deleted automatically:** the files of your recipe photos (see section 7 for how to have them deleted).` },
        { p: `You can also ask us to delete your account by email at ${SUPPORT_EMAIL}, without installing the app.` },
      ],
    },
    {
      id: "rights",
      title: `Your rights`,
      blocks: [
        { p: `Under the GDPR, you have the right to access, rectify, erase, restrict, port, and object to the use of your personal data. In the app, you can change your username and photo, erase your data, and delete your account. For anything else (receiving a copy of your data, restriction, objection, portability), write to us at ${SUPPORT_EMAIL}. We reply within one month at most.` },
        { p: `If you believe your rights aren't being respected, you can file a complaint with the CNIL (www.cnil.fr), the French data protection authority.` },
      ],
    },
    {
      id: "minors",
      title: `Use by minors`,
      blocks: [
        { p: `${APP_NAME} isn't meant for children under 15. We don't knowingly collect data from minors under that age without the consent of a parent or legal guardian.` },
      ],
    },
    {
      id: "cookies",
      title: `Cookies and local storage`,
      blocks: [
        { p: `The ${APP_DOMAIN} website only uses the local storage the service needs, in particular to keep your login session. The app keeps your session, your language, and the draft of a recipe in progress on your device. We use no analytics or advertising cookies, and no third-party trackers.` },
      ],
    },
    {
      id: "changes",
      title: `Changes to this policy`,
      blocks: [
        { p: `We may update this policy, for example if the app changes or the regulations do. The date of the last update is at the top of this page. For an important change, we'll tell you before it takes effect, [TO COMPLETE: by email or in the app — to choose based on what actually exists].` },
      ],
    },
    {
      id: "contact",
      title: `Contact us`,
      blocks: [
        { p: `For any question about this policy or your personal data: ${SUPPORT_EMAIL}.` },
      ],
    },
  ],
};

export default privacyEn;
