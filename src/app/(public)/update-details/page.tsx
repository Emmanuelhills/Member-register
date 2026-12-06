import { getAllSettings } from '@/services/settings.service';
import { UpdateDetailsForm } from '@/components/public/update-details-form';

export default async function UpdateDetailsPage() {
  const settings = await getAllSettings().catch(() => null);
  const enabled = settings?.allow_update_requests ?? true;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Update My Details</h1>
        <p className="text-muted-foreground">Enter your registered phone number to request an update. Changes are reviewed by an administrator before they are applied.</p>
      </div>
      {enabled ? (
        <UpdateDetailsForm />
      ) : (
        <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Update requests are currently closed. Please contact a media team administrator.</div>
      )}
    </div>
  );
}
