/** Délai avant de pouvoir renvoyer un e-mail (écran « Vérifie tes mails »), comme l'app. */
export const RESEND_DELAY_S = 60;

/** 42 -> "0:42" (clé auth:mailSent.resendIn). */
export const formatCountdown = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
};
