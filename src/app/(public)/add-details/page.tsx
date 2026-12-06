import { getAllSettings } from '@/services/settings.service';
import { RegistrationForm } from '@/components/public/registration-form';

export default async function AddDetailsPage() {
  const settings = await getAllSettings().catch(() => null);
  const enabled = settings?.allow_registration_requests ?? true;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Add your Details</h1>
        <p className="text-muted-foreground">Submit your membership details for administrator review. Your information will not appear publicly until approved.</p>
      </div>
      {enabled ? (
        <RegistrationForm />
      ) : (
        <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Registration requests are currently closed. Please contact a media team administrator.</div>
      )}
    </div>
  );
}
