import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";

import type { Block } from "./types";

// **gras**, *italique*, `code`, [texte](url) — sans HTML brut. Liens internes
// (/…) par le routeur, mailto: tels quels, liens externes dans un nouvel
// onglet. Un champ « [À COMPLÉTER : …] » / « [TO COMPLETE: …] » est une demande
// de contenu : il est rendu visible (<mark>), jamais masqué.
export const PLACEHOLDER = /\[(?:À COMPLÉTER|TO COMPLETE)[^\]]*\]/g;
const TOKEN = new RegExp(
  [
    `(${PLACEHOLDER.source})`,
    "\\*\\*(.+?)\\*\\*",
    "(?<!\\*)\\*([^*\\s][^*]*?)\\*(?!\\*)",
    "`([^`]+)`",
    "\\[([^\\]]+)\\]\\(([^)\\s]+)\\)",
  ].join("|"),
  "g",
);

const renderLink = (label: string, href: string, key: number): ReactNode => {
  if (href.startsWith("/") && !href.startsWith("//")) {
    return (
      <Link key={key} to={href}>
        {label}
      </Link>
    );
  }
  if (/^https?:\/\//.test(href)) {
    return (
      <a key={key} href={href} target="_blank" rel="noreferrer">
        {label}
      </a>
    );
  }
  return (
    <a key={key} href={href}>
      {label}
    </a>
  );
};

export function renderInline(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    if (match[1] !== undefined) {
      parts.push(
        <mark className="placeholder" key={key++}>
          {match[1]}
        </mark>,
      );
    } else if (match[2] !== undefined) {
      parts.push(<strong key={key++}>{renderInline(match[2])}</strong>);
    } else if (match[3] !== undefined) {
      parts.push(<em key={key++}>{renderInline(match[3])}</em>);
    } else if (match[4] !== undefined) {
      parts.push(<code key={key++}>{match[4]}</code>);
    } else {
      parts.push(renderLink(match[5], match[6], key++));
    }
    last = index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.length === 1 ? parts[0] : <Fragment>{parts}</Fragment>;
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((block, index) =>
        "p" in block ? (
          <p key={index}>{renderInline(block.p)}</p>
        ) : (
          <ul key={index}>
            {block.ul.map((item, itemIndex) =>
              typeof item === "string" ? (
                <li key={itemIndex}>{renderInline(item)}</li>
              ) : (
                <li key={itemIndex}>
                  {renderInline(item.text)}
                  <ul>
                    {item.ul.map((sub, subIndex) => (
                      <li key={subIndex}>{renderInline(sub)}</li>
                    ))}
                  </ul>
                </li>
              ),
            )}
          </ul>
        ),
      )}
    </>
  );
}
