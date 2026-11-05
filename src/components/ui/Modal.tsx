import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

import { useT } from "@/lib/i18n/useT";

import { cx } from "./cx";
import { IconButton } from "./Button";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const focusableIn = (root: HTMLElement): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute("hidden") && el.getAttribute("aria-hidden") !== "true",
  );

// Plusieurs modales empilées : le défilement n'est rétabli qu'à la dernière fermeture.
let scrollLocks = 0;
let previousOverflow = "";

export type ModalProps = {
  open: boolean;
  onClose: () => void;
  /** Titre visible, nom accessible de la boîte de dialogue. */
  title: string;
  children?: ReactNode;
  /** Actions (boutons) alignées en bas. */
  footer?: ReactNode;
  /** `dialog` centré, ou `sheet` : feuille qui monte du bas sur mobile. */
  variant?: "dialog" | "sheet";
  /** `alertdialog` pour une confirmation qui exige une réponse. */
  role?: "dialog" | "alertdialog";
  /** Élément à focaliser à l'ouverture (sinon le premier élément focalisable). */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Clic sur le fond = fermeture (désactiver pendant un envoi). */
  dismissOnBackdrop?: boolean;
  /** Nom accessible du bouton de fermeture (`common:actions.close` par défaut). */
  closeLabel?: string;
  /** Masque la croix (les actions du pied suffisent). */
  hideCloseButton?: boolean;
  className?: string;
};

/**
 * Modale / feuille accessible : Échap, focus initial, piège de focus, retour du
 * focus à l'élément déclencheur, défilement du fond bloqué, rendu dans le body.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  variant = "dialog",
  role = "dialog",
  initialFocusRef,
  dismissOnBackdrop = true,
  closeLabel,
  hideCloseButton = false,
  className,
}: ModalProps) {
  const { t } = useT();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    if (!dialog) return;

    (initialFocusRef?.current ?? focusableIn(dialog)[0] ?? dialog).focus();

    if (scrollLocks++ === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.stopPropagation();
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (--scrollLocks === 0) document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [open, initialFocusRef]);

  if (!open || typeof document === "undefined") return null;

  // Piège de focus : Tab / Maj+Tab bouclent dans la boîte.
  const trapFocus = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const items = focusableIn(dialog);
    if (items.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div
      className={cx("ui-modal-backdrop", `ui-modal-backdrop--${variant}`)}
      onMouseDown={(event) => {
        if (dismissOnBackdrop && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx("ui-modal", `ui-modal--${variant}`, className)}
        onKeyDown={trapFocus}
      >
        <header className="ui-modal__header">
          <h2 id={titleId} className="ui-modal__title">
            {title}
          </h2>
          {hideCloseButton ? null : (
            <IconButton
              variant="text"
              label={closeLabel ?? t("common:actions.close")}
              icon="×"
              onClick={onClose}
            />
          )}
        </header>
        <div className="ui-modal__body">{children}</div>
        {footer ? <footer className="ui-modal__footer">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
}
