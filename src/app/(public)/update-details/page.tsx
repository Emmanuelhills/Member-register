export default function UpdateDetailsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Update My Details</h1>
        <p className="text-muted-foreground">Enter your registered phone number to request an update. Changes are reviewed by an administrator before they are applied.</p>
      </div>
      <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        Phone verification and update request workflow will be implemented in Phase 6 (no OTP, no data exposure, pending approval).
      </div>
    </div>
  );
}
