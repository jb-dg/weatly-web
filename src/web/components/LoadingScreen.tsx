export function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="loading-screen">
      <div className="spinner" />
      <p>{label}</p>
    </main>
  );
}
