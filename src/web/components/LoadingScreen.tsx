// Écran d'attente plein écran. Sans libellé, il reste un indicateur muet (HTML
// de repli pré-rendu, dont la langue n'est pas connue).
export function LoadingScreen({ label }: { label?: string }) {
  return (
    <main className="loading-screen" aria-busy="true">
      <div className="spinner" role={label ? undefined : "presentation"} />
      {label ? <p role="status">{label}</p> : null}
    </main>
  );
}
