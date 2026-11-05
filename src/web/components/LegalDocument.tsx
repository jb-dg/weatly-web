import type { ReactNode } from "react";
import { Link } from "react-router";
import { useT } from "@/lib/i18n/useT";

import { Blocks, renderInline } from "@/content/renderInline";
import type { LegalDoc, SupportDoc } from "@/content/types";
import { APP_NAME } from "@/lib/appConfig";
import type { AppLanguage } from "@/lib/i18n/language";
import { publicPath } from "@/seo/publicPages";

// En-tête commun (kicker, titre, date, retour) des pages Confidentialité,
// Conditions et Aide. `contentLanguage` : langue réelle du texte (le français
// si la version anglaise manque).
function DocumentHeader({
  doc,
  pageLanguage,
}: {
  doc: Pick<LegalDoc, "title" | "note" | "updated">;
  pageLanguage: AppLanguage;
}) {
  const { t } = useT();
  return (
    <header className="privacy-header">
      <p className="kicker">{t("web:public.kicker", { appName: APP_NAME })}</p>
      <h1>{doc.title}</h1>
      {doc.note ? <p className="privacy-updated">{renderInline(doc.note)}</p> : null}
      <p className="privacy-updated">
        {t("web:public.updated")} {renderInline(doc.updated)}
      </p>
      <Link className="privacy-back-link" to={publicPath("landing", pageLanguage)}>
        {t("web:public.back", { appName: APP_NAME })}
      </Link>
    </header>
  );
}

function Wrapper({
  contentLanguage,
  pageLanguage,
  children,
}: {
  contentLanguage: AppLanguage;
  pageLanguage: AppLanguage;
  children: ReactNode;
}) {
  return (
    <div className="privacy-page" lang={contentLanguage !== pageLanguage ? contentLanguage : undefined}>
      {children}
    </div>
  );
}

export function LegalDocument({
  doc,
  contentLanguage,
  pageLanguage,
}: {
  doc: LegalDoc;
  contentLanguage: AppLanguage;
  pageLanguage: AppLanguage;
}) {
  return (
    <Wrapper contentLanguage={contentLanguage} pageLanguage={pageLanguage}>
      <DocumentHeader doc={doc} pageLanguage={pageLanguage} />
      {doc.intro ? (
        <article className="soft-panel privacy-section">
          <Blocks blocks={doc.intro} />
        </article>
      ) : null}
      {doc.sections.map((section, index) => (
        <article className="soft-panel privacy-section" id={section.id} key={section.id}>
          <h2>{doc.numbered ? `${index + 1}. ${section.title}` : section.title}</h2>
          <Blocks blocks={section.blocks} />
        </article>
      ))}
    </Wrapper>
  );
}

export function SupportDocument({
  doc,
  contentLanguage,
  pageLanguage,
}: {
  doc: SupportDoc;
  contentLanguage: AppLanguage;
  pageLanguage: AppLanguage;
}) {
  return (
    <Wrapper contentLanguage={contentLanguage} pageLanguage={pageLanguage}>
      <DocumentHeader doc={doc} pageLanguage={pageLanguage} />
      <article className="soft-panel privacy-section" id={doc.contact.id}>
        <h2>{doc.contact.title}</h2>
        <Blocks blocks={doc.contact.blocks} />
      </article>
      <article className="soft-panel privacy-section" id="faq">
        <h2>{doc.faqTitle}</h2>
        {doc.faq.map((item) => (
          <section key={item.id} id={item.id}>
            <h3>{item.q}</h3>
            <Blocks blocks={item.a} />
          </section>
        ))}
      </article>
    </Wrapper>
  );
}
