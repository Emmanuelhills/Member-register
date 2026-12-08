import Link from 'next/link';
import { requireAdmin } from '@/lib/auth/guards';
import { listActiveSubUnits } from '@/services/member-admin.service';
import { createMemberAction } from '../actions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

export default async function NewMemberPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const subUnits = await listActiveSubUnits();

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Add Member</h1>
        <p className="text-muted-foreground">Create a member record directly (admin-managed). Phone number must be unique.</p>
      </div>
      {sp.error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{sp.error}</p> : null}
      <Card>
        <CardHeader><CardTitle>Member details</CardTitle></CardHeader>
        <CardContent>
          <form action={createMemberAction} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="fullName">Full name *</Label>
              <Input id="fullName" name="fullName" required minLength={2} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone number *</Label>
              <Input id="phoneNumber" name="phoneNumber" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email (optional)</Label>
              <Input id="email" name="email" type="email" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="subUnitId">Sub-unit *</Label>
              <select id="subUnitId" name="subUnitId" required className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" defaultValue="">
                <option value="" disabled>Select sub-unit</option>
                {subUnits.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="birthMonth">Birth month *</Label>
                <Input id="birthMonth" name="birthMonth" type="number" min={1} max={12} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="birthDay">Birth day *</Label>
                <Input id="birthDay" name="birthDay" type="number" min={1} max={31} required />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="birthdayEmailEnabled" defaultChecked className="h-4 w-4" /> Birthday email enabled</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked className="h-4 w-4" /> Active member</label>
            <div className="sm:col-span-2 flex gap-2">
              <Button type="submit">Create member</Button>
              <Button type="button" variant="outline" asChild><Link href="/admin/members">Cancel</Link></Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

