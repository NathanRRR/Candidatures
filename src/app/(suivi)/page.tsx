export default function Accueil() {
  return (
    <div className="flex h-full items-center justify-center p-8 text-center">
      <p className="text-slate-600">
        Choisis une candidature dans la liste,
        <br />
        ou appuie sur <kbd className="rounded border border-slate-300 bg-white px-1.5">N</kbd> pour en ajouter une.
      </p>
    </div>
  );
}
