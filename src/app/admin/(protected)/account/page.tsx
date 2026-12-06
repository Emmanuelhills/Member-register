import { requireAdmin } from '@/lib/auth/guards';
import { ChangePasswordForm } from '@/components/admin/change-password-form';

export default async function AccountPage() {
  await requireAdmin();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
        <p className="text-muted-foreground">Manage your administrator account security.</p>
      </div>
      <ChangePasswordForm />
    </div>
  );
}
