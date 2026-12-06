'use client';

import { useActionState } from 'react';
import { forgotPasswordAction, type ActionState } from '@/app/admin/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const initialState: ActionState = { ok: false };

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, initialState);
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Reset your password</CardTitle>
        <CardDescription>Enter your admin email and we&apos;ll send a reset link if the account exists.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          {state?.message ? <p className={`text-sm ${state.ok ? 'text-emerald-700' : 'text-destructive'}`}>{state.message}</p> : null}
          <Button type="submit" className="w-full" disabled={pending}>{pending ? 'Sending...' : 'Send reset link'}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
