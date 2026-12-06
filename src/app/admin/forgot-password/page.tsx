import Link from 'next/link';
import { ForgotPasswordForm } from '@/components/admin/forgot-password-form';

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <p className="text-sm font-medium text-primary">Church Media Team</p>
          <h1 className="text-2xl font-semibold tracking-tight">Admin password reset</h1>
        </div>
        <ForgotPasswordForm />
        <p className="text-xs text-center text-muted-foreground"><Link href="/admin/login" className="hover:underline">Back to sign in</Link></p>
      </div>
    </div>
  );
}
