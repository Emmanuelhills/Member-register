'use client';

import { useActionState } from 'react';
import { createAdminAction, type AdminActionState } from '@/app/admin/(protected)/administrators/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const initial: AdminActionState = { ok: false };

export function CreateAdminForm() {
  const [state, formAction, pending] = useActionState(createAdminAction, initial);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Create administrator</CardTitle>
        <CardDescription>Super Admin only. The new admin will receive a password setup/reset link by email (or server log in dev when email is not configured).</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" name="fullName" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="role">Role</Label>
            <select id="role" name="role" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" defaultValue="ADMIN">
              <option value="ADMIN">ADMIN</option>
              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
            </select>
          </div>
          {state?.message ? <p className={`text-sm sm:col-span-2 ${state.ok ? 'text-emerald-700' : 'text-destructive'}`}>{state.message}</p> : null}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={pending}>{pending ? 'Creating...' : 'Create admin'}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
