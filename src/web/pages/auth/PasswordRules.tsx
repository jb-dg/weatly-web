import { FiCheck } from "react-icons/fi";

import { passwordRules } from "@/lib/validation/auth";

// Règles du mot de passe cochées au fil de la frappe (comme PasswordRules de
// l'app) : ce qui manque se voit avant l'envoi.
export function PasswordRules({ password, id }: { password: string; id: string }) {
  return (
    <ul className="auth-rules" id={id}>
      {passwordRules(password).map((rule) => (
        <li key={rule.label} className="auth-rule" data-met={rule.met || undefined}>
          <span className="auth-rule__mark" aria-hidden="true">
            {rule.met ? <FiCheck /> : null}
          </span>
          {rule.label}
        </li>
      ))}
    </ul>
  );
}
