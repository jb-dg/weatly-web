import { useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";

import { IconButton, TextField, type TextFieldProps } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";

type Props = Omit<Extract<TextFieldProps, { multiline?: false }>, "type" | "trailing">;

// Champ mot de passe avec afficher / masquer (auth:fields.showPassword).
export function PasswordField(props: Props) {
  const { t } = useT();
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <IconButton
          variant="text"
          label={visible ? t("auth:fields.hidePassword") : t("auth:fields.showPassword")}
          aria-pressed={visible}
          icon={visible ? <FiEyeOff /> : <FiEye />}
          onClick={() => setVisible((value) => !value)}
        />
      }
    />
  );
}
