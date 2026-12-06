import { redirect } from 'next/navigation';
import { getCurrentAdmin } from '@/lib/auth/session';
import { LoginForm } from '@/components/admin/login-form';

export default async function AdminLoginPage() {
  const admin = await getCurrentAdmin();
  if (admin) redirect('/admin/dashboard');

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <p className="text-sm font-medium text-primary">Church Media Team</p>
          <h1 className="text-2xl font-semibold tracking-tight">Media Team Register</h1>
        </div>
        <LoginForm />
        <p className="text-xs text-center text-muted-foreground">Authorized administrators only.</p>
      </div>
    </div>
  );
}
