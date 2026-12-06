import { requireAdmin } from '@/lib/auth/guards';
import { listRegistrationRequests } from '@/services/registration-admin.service';
import { approveRegistrationAction, rejectRegistrationAction } from './actions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function fmtDate(d: Date | null) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });
}

function fmtBirthday(day: number, month: number) {
  return new Date(2000, month - 1, day).toLocaleString('en-NG', { month: 'long', day: 'numeric' });
}

export default async function RegistrationsPage({ searchParams }: { searchParams: Promise<{ status?: string; ok?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = sp.status === 'APPROVED' || sp.status === 'REJECTED' || sp.status === 'PENDING' ? sp.status : 'PENDING';
  const rows = await listRegistrationRequests(status);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Registration Requests</h1>
        <p className="text-muted-foreground">Review public registration submissions. Approving a request creates a member record.</p>
      </div>

      {sp.ok ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{sp.ok}</p> : null}
      {sp.error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{sp.error}</p> : null}

      <div className="flex flex-wrap gap-2">
        {(['PENDING', 'APPROVED', 'REJECTED'] as const).map((s) => (
          <a key={s} href={`/admin/registrations?status=${s}`} className={`rounded-md border px-3 py-2 text-sm ${status === s ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'}`}>
            {s}
          </a>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>{status} requests ({rows.length})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No {status.toLowerCase()} registration requests.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Phone</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Sub-unit</th>
                  <th className="py-2 pr-3">Birthday</th>
                  <th className="py-2 pr-3">Submitted</th>
                  <th className="py-2 pr-3">Reviewed</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b align-top">
                    <td className="py-3 pr-3 font-medium">{r.fullName}</td>
                    <td className="py-3 pr-3">{r.phoneNumber}</td>
                    <td className="py-3 pr-3">{r.email || '—'}</td>
                    <td className="py-3 pr-3">{r.subUnitName}</td>
                    <td className="py-3 pr-3">{fmtBirthday(r.birthDay, r.birthMonth)}</td>
                    <td className="py-3 pr-3">{fmtDate(r.createdAt)}</td>
                    <td className="py-3 pr-3">{fmtDate(r.reviewedAt)}{r.rejectionReason ? <div className="mt-1 text-xs text-muted-foreground">{r.rejectionReason}</div> : null}</td>
                    <td className="py-3">
                      {r.status === 'PENDING' ? (
                        <div className="flex min-w-[220px] flex-col gap-2">
                          <form action={approveRegistrationAction}>
                            <input type="hidden" name="requestId" value={r.id} />
                            <Button type="submit" size="sm" className="w-full">Approve</Button>
                          </form>
                          <form action={rejectRegistrationAction} className="space-y-2">
                            <input type="hidden" name="requestId" value={r.id} />
                            <Input name="reason" placeholder="Rejection reason (optional)" />
                            <Button type="submit" variant="outline" size="sm" className="w-full">Reject</Button>
                          </form>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">{r.status}</span>
                      )}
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
