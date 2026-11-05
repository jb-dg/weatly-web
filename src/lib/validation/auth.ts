import i18n from "@/lib/i18n";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateEmail = (value: string) => {
  if (!value.trim()) {
    return i18n.t("auth:validation.emailRequired");
  }
  if (!emailPattern.test(value.trim())) {
    return i18n.t("auth:validation.emailInvalid");
  }
  return null;
};

// The rules validatePassword enforces, one by one — shown as a live
// checklist under the password field (sign-up, new password) so it's clear
// what's missing before submitting.
export const passwordRules = (value: string) => [
  { label: i18n.t("auth:validation.ruleMinLength"), met: value.length >= 8 },
  {
    label: i18n.t("auth:validation.ruleLettersDigits"),
    met: /[a-zA-Z]/.test(value) && /\d/.test(value),
  },
];

export const allPasswordRulesMet = (value: string) =>
  passwordRules(value).every((rule) => rule.met);

export const validatePassword = (value: string) => {
  if (!value) {
    return i18n.t("auth:validation.passwordRequired");
  }
  if (value.length < 8) {
    return i18n.t("auth:validation.passwordTooShort");
  }
  if (!/[a-zA-Z]/.test(value) || !/\d/.test(value)) {
    return i18n.t("auth:validation.passwordLettersDigits");
  }
  return null;
};

// Used at sign-in: the server is the source of truth for whether a password
// is correct, so the client only needs to prevent an empty submission —
// applying the full complexity rules here would lock out accounts whose
// (valid, already-registered) password predates those rules.
export const validatePasswordPresence = (value: string) => {
  if (!value) {
    return i18n.t("auth:validation.passwordRequired");
  }
  return null;
};

export const validateConfirmPassword = (
  password: string,
  confirm: string
) => {
  if (!confirm) {
    return i18n.t("auth:validation.confirmRequired");
  }
  if (password !== confirm) {
    return i18n.t("auth:validation.confirmMismatch");
  }
  return null;
};
