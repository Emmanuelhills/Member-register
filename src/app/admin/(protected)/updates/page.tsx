import { requireAdmin } from '@/lib/auth/guards';
import { listUpdateRequests } from '@/services/update-request-admin.service';
import { approveUpdateRequestAction, rejectUpdateRequestAction } from './actions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function fmtDate(d: Date | null) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });
}
function fmtB(day: unknown, month: unknown) {
  const d = Number(day); const m = Number(month);
  if (!d || !m) return '—';
  return new Date(2000, m - 1, d).toLocaleString('en-NG', { month: 'long', day: 'numeric' });
}
function val(v: unknown) {
  if (v === null || v === undefined || v === '') return '—';
  return String(v);
}

export default async function UpdatesPage({ searchParams }: { searchParams: Promise<{ status?: string; ok?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = sp.status === 'APPROVED' || sp.status === 'REJECTED' || sp.status === 'PENDING' ? sp.status : 'PENDING';
  const rows = await listUpdateRequests(status);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Update Requests</h1>
        <p className="text-muted-foreground">Review member-submitted profile changes. Approving applies the proposed data to the member record.</p>
      </div>

      {sp.ok ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{sp.ok}</p> : null}
      {sp.error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{sp.error}</p> : null}

      <div className="flex flex-wrap gap-2">
        {(['PENDING', 'APPROVED', 'REJECTED'] as const).map((s) => (
          <a key={s} href={`/admin/updates?status=${s}`} className={`rounded-md border px-3 py-2 text-sm ${status === s ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'}`}>{s}</a>
        ))}
      </div>

      <div className="space-y-4">
        {rows.length === 0 ? (
          <Card><CardContent className="p-6 text-sm text-muted-foreground">No {status.toLowerCase()} update requests.</CardContent></Card>
        ) : rows.map((r) => {
          const prev = r.previousData || {};
          const next = r.proposedData || {};
          const fields: Array<{ label: string; before: string; after: string }> = [
            { label: 'Name', before: val(prev.fullName), after: val(next.fullName) },
            { label: 'Phone', before: val(prev.phoneNumber), after: val(next.phoneNumber) },
            { label: 'Email', before: val(prev.email), after: val(next.email) },
            { label: 'Sub-unit ID', before: val(prev.subUnitId), after: val(next.subUnitId) },
            { label: 'Birthday', before: fmtB(prev.birthDay, prev.birthMonth), after: fmtB(next.birthDay, next.birthMonth) },
          ];
          return (
            <Card key={r.id}>
              <CardHeader>
                <CardTitle className="text-base">{r.memberName} <span className="font-normal text-muted-foreground">({r.memberPhone})</span></CardTitle>
                <p className="text-xs text-muted-foreground">Submitted {fmtDate(r.createdAt)}{r.reviewedAt ? ` • Reviewed ${fmtDate(r.reviewedAt)}` : ''}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-3">Field</th><th className="py-2 pr-3">Current/Previous</th><th className="py-2">Proposed</th></tr></thead>
                    <tbody>
                      {fields.map((f) => (
                        <tr key={f.label} className="border-b align-top">
                          <td className="py-2 pr-3 font-medium">{f.label}</td>
                          <td className="py-2 pr-3 text-muted-foreground">{f.before}</td>
                          <td className={`py-2 ${f.before !== f.after ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>{f.after}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {r.rejectionReason ? <p className="text-sm text-muted-foreground">Reason: {r.rejectionReason}</p> : null}
                {r.status === 'PENDING' ? (
                  <div className="flex flex-col gap-2 sm:max-w-md">
                    <form action={approveUpdateRequestAction}>
                      <input type="hidden" name="requestId" value={r.id} />
                      <Button type="submit" size="sm">Approve & Apply Changes</Button>
                    </form>
                    <form action={rejectUpdateRequestAction} className="flex gap-2">
                      <input type="hidden" name="requestId" value={r.id} />
                      <Input name="reason" placeholder="Rejection reason (optional)" />
                      <Button type="submit" variant="outline" size="sm">Reject</Button>
                    </form>
                  </div>
                ) : <p className="text-sm text-muted-foreground">Status: {r.status}</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
