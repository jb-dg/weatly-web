import { useT } from "@/lib/i18n/useT";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { Modal } from "@/components/ui/Modal";

// Confirmation (alertdialog) construite sur le kit : Échap, focus initial sur
// la croix de fermeture, piège de focus, focus rendu au déclencheur.
// `busy` : action en cours (bouton en chargement, fermeture bloquée) ;
// `error` : échec de l'action, annoncé dans la boîte qui reste ouverte.
export function ConfirmModal({
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = false,
  busy = false,
  error,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useT();
  return (
    <Modal
      open
      role="alertdialog"
      title={title}
      onClose={busy ? () => {} : onCancel}
      dismissOnBackdrop={!busy}
      footer={
        <>
          <Button variant="secondary" disabled={busy} onClick={onCancel}>
            {cancelLabel ?? t("common:actions.cancel")}
          </Button>
          <Button variant={danger ? "danger" : "primary"} loading={busy} onClick={onConfirm}>
            {confirmLabel ?? t("web:common.confirm")}
          </Button>
        </>
      }
    >
      <p className="confirm-modal-message">{message}</p>
      {error ? <ErrorBanner message={error} /> : null}
    </Modal>
  );
}
