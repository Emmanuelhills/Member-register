import Link from 'next/link';
import { requireAdmin } from '@/lib/auth/guards';
import { listAdminMembers, listActiveSubUnits } from '@/services/member-admin.service';
import { toggleMemberActiveAction } from './actions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

function fmtB(day: number, month: number) {
  return new Date(2000, month - 1, day).toLocaleString('en-NG', { month: 'short', day: 'numeric' });
}

export default async function AdminMembersPage({ searchParams }: { searchParams: Promise<{ q?: string; subUnitId?: string; status?: string; ok?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = sp.q?.trim() || '';
  const subUnitId = sp.subUnitId || '';
  const status = sp.status === 'inactive' ? 'inactive' : sp.status === 'all' ? 'all' : 'active';
  const [rows, subUnits] = await Promise.all([listAdminMembers({ q, subUnitId: subUnitId || undefined, status }), listActiveSubUnits()]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
          <p className="text-muted-foreground">Manage approved member records. Public contact details remain masked on public pages.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline"><a href="/api/admin/members/export">Export CSV</a></Button>
          <Button asChild><Link href="/admin/members/new">Add Member</Link></Button>
        </div>
      </div>

      {sp.ok ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{sp.ok}</p> : null}
      {sp.error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{sp.error}</p> : null}

      <Card>
        <CardHeader><CardTitle className="text-base">Filters</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-3 md:grid-cols-4" method="get">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="q">Search</Label>
              <Input id="q" name="q" defaultValue={q} placeholder="Name, phone, email, sub-unit" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="subUnitId">Sub-unit</Label>
              <select id="subUnitId" name="subUnitId" defaultValue={subUnitId} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="">All sub-units</option>
                {subUnits.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <select id="status" name="status" defaultValue={status} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="all">All</option>
              </select>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <Button type="submit">Apply</Button>
              <Button type="button" variant="outline" asChild><Link href="/admin/members">Reset</Link></Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Members ({rows.length})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {rows.length === 0 ? <p className="text-sm text-muted-foreground">No members found.</p> : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Phone</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Sub-unit</th>
                  <th className="py-2 pr-3">Birthday</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id} className="border-b align-top">
                    <td className="py-3 pr-3 font-medium">{m.fullName}</td>
                    <td className="py-3 pr-3 whitespace-nowrap">{m.phoneNumber}</td>
                    <td className="py-3 pr-3">{m.email || '—'}</td>
                    <td className="py-3 pr-3">{m.subUnitName}</td>
                    <td className="py-3 pr-3 whitespace-nowrap">{fmtB(m.birthDay, m.birthMonth)}</td>
                    <td className="py-3 pr-3">
                      <div className="flex flex-col gap-1">
                        <Badge variant={m.isActive ? 'success' : 'secondary'}>{m.isActive ? 'Active' : 'Inactive'}</Badge>
                        {!m.birthdayEmailEnabled ? <span className="text-xs text-muted-foreground">Birthday email off</span> : null}
                      </div>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant="outline"><Link href={`/admin/members/${m.id}`}>Edit</Link></Button>
                        <form action={toggleMemberActiveAction}>
                          <input type="hidden" name="id" value={m.id} />
                          <input type="hidden" name="next" value={m.isActive ? 'inactive' : 'active'} />
                          <Button type="submit" size="sm" variant="ghost">{m.isActive ? 'Deactivate' : 'Activate'}</Button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
