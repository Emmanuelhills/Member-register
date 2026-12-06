import Link from 'next/link';
import { ResetPasswordForm } from '@/components/admin/reset-password-form';

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <p className="text-sm font-medium text-primary">Church Media Team</p>
          <h1 className="text-2xl font-semibold tracking-tight">Set a new password</h1>
        </div>
        {token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Reset link is missing or invalid.</div>
        )}
        <p className="text-xs text-center text-muted-foreground"><Link href="/admin/login" className="hover:underline">Back to sign in</Link></p>
      </div>
    </div>
  );
}
