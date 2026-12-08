import { requireAdmin } from '@/lib/auth/guards';
import { listBirthdayEmailDeliveries } from '@/services/birthday-delivery-admin.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function fmt(d: Date | null) { return d ? new Date(d).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '—'; }

export default async function EmailLogsPage() {
  await requireAdmin();
  const rows = await listBirthdayEmailDeliveries(300);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Email Logs</h1>
        <p className="text-muted-foreground">Birthday email delivery history (Resend). Includes sent, failed, skipped, pending/processing records.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Delivery records ({rows.length})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {rows.length === 0 ? <p className="text-sm text-muted-foreground">No email delivery records yet.</p> : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-3">Year</th>
                  <th className="py-2 pr-3">Member</th>
                  <th className="py-2 pr-3">To</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Sent at</th>
                  <th className="py-2 pr-3">Created</th>
                  <th className="py-2">Message / Error</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b align-top">
                    <td className="py-2 pr-3 whitespace-nowrap">{r.celebrationYear}</td>
                    <td className="py-2 pr-3">{r.memberName}</td>
                    <td className="py-2 pr-3">{r.recipientEmail}</td>
                    <td className="py-2 pr-3">{r.status}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{fmt(r.sentAt)}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{fmt(r.createdAt)}</td>
                    <td className="py-2 text-xs text-muted-foreground">{r.errorMessage || r.resendEmailId || '—'}</td>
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
