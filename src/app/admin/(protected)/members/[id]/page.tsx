import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/guards';
import { getAdminMemberById, listActiveSubUnits } from '@/services/member-admin.service';
import { updateMemberAction } from '../actions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

export default async function EditMemberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const [member, subUnits] = await Promise.all([getAdminMemberById(id), listActiveSubUnits()]);
  if (!member) notFound();

  const subUnitOptions = subUnits.some((s) => s.id === member.subUnitId)
    ? subUnits
    : [{ id: member.subUnitId, name: `${member.subUnitName} (inactive)` }, ...subUnits];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Edit Member</h1>
        <p className="text-muted-foreground">Update member details. Phone number must remain unique.</p>
      </div>
      {sp.ok ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{sp.ok}</p> : null}
      {sp.error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{sp.error}</p> : null}
      <Card>
        <CardHeader><CardTitle>{member.fullName}</CardTitle></CardHeader>
        <CardContent>
          <form action={updateMemberAction} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={member.id} />
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="fullName">Full name *</Label>
              <Input id="fullName" name="fullName" required minLength={2} defaultValue={member.fullName} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone number *</Label>
              <Input id="phoneNumber" name="phoneNumber" required defaultValue={member.phoneNumber} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email (optional)</Label>
              <Input id="email" name="email" type="email" defaultValue={member.email ?? ''} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="subUnitId">Sub-unit *</Label>
              <select id="subUnitId" name="subUnitId" required defaultValue={member.subUnitId} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {subUnitOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="birthMonth">Birth month *</Label>
                <Input id="birthMonth" name="birthMonth" type="number" min={1} max={12} required defaultValue={member.birthMonth} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="birthDay">Birth day *</Label>
                <Input id="birthDay" name="birthDay" type="number" min={1} max={31} required defaultValue={member.birthDay} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="birthdayEmailEnabled" defaultChecked={member.birthdayEmailEnabled} className="h-4 w-4" /> Birthday email enabled</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={member.isActive} className="h-4 w-4" /> Active member</label>
            <div className="sm:col-span-2 flex gap-2">
              <Button type="submit">Save changes</Button>
              <Button type="button" variant="outline" asChild><Link href="/admin/members">Back</Link></Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
