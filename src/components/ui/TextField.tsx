import { useId, type ComponentPropsWithRef, type ReactNode } from "react";

import { cx } from "./cx";
import { Spinner } from "./Spinner";

type CommonProps = {
  label: string;
  hint?: string;
  /** Message d'erreur : passe le champ en erreur (aria-invalid, aria-describedby). */
  error?: string;
  /** Chargement (vérification asynchrone, par exemple la disponibilité d'un pseudo). */
  loading?: boolean;
  /** Contenu à droite du champ (bouton, icône). */
  trailing?: ReactNode;
  className?: string;
};

export type TextFieldProps = CommonProps &
  (
    | ({ multiline?: false } & Omit<ComponentPropsWithRef<"input">, "className">)
    | ({ multiline: true } & Omit<ComponentPropsWithRef<"textarea">, "className">)
  );

export function TextField(props: TextFieldProps) {
  const { label, hint, error, loading = false, trailing, className, id, multiline, ...rest } = props;
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy =
    [(rest as { "aria-describedby"?: string })["aria-describedby"], errorId, hintId]
      .filter(Boolean)
      .join(" ") || undefined;
  const shared = {
    id: fieldId,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    "aria-busy": loading || undefined,
    className: "ui-field__control",
  };

  return (
    <div className={cx("ui-field", error && "is-error", loading && "is-loading", className)}>
      <label className="ui-field__label" htmlFor={fieldId}>
        {label}
      </label>
      <div className="ui-field__box">
        {multiline ? (
          <textarea {...(rest as ComponentPropsWithRef<"textarea">)} {...shared} />
        ) : (
          <input {...(rest as ComponentPropsWithRef<"input">)} {...shared} />
        )}
        {loading ? <Spinner decorative size="sm" /> : null}
        {trailing}
      </div>
      {error ? (
        <p className="ui-field__error" id={errorId}>
          {error}
        </p>
      ) : null}
      {hint ? (
        <p className="ui-field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
