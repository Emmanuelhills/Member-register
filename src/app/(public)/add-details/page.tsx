export default function AddDetailsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Add your Details</h1>
        <p className="text-muted-foreground">Submit your membership details for administrator review. Your information will not appear publicly until approved.</p>
      </div>
      <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        Registration form will be implemented in Phase 5 (server-validated submission, duplicate checks, pending approval workflow).
      </div>
    </div>
  );
}
