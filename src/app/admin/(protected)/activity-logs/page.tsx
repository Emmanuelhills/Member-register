import { requireAdmin } from '@/lib/auth/guards';
import { listActivityLogs } from '@/services/activity-admin.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function fmt(d: Date) { return new Date(d).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }); }

export default async function ActivityLogsPage() {
  await requireAdmin();
  const rows = await listActivityLogs(300);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Activity Logs</h1>
        <p className="text-muted-foreground">Audit trail for admin/public/system actions (no secret values are stored here).</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Recent activity ({rows.length})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {rows.length === 0 ? <p className="text-sm text-muted-foreground">No activity yet.</p> : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Entity</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b align-top">
                    <td className="py-2 pr-3 whitespace-nowrap">{fmt(r.createdAt)}</td>
                    <td className="py-2 pr-3">{r.actorType}{r.actorAdminId ? <div className="text-xs text-muted-foreground">{r.actorAdminId.slice(0, 8)}…</div> : null}</td>
                    <td className="py-2 pr-3">{r.action}</td>
                    <td className="py-2 pr-3">{r.entityType}{r.entityId ? <div className="text-xs text-muted-foreground">{r.entityId}</div> : null}</td>
                    <td className="py-2 text-xs text-muted-foreground max-w-[420px] truncate">{r.newValues ? JSON.stringify(r.newValues) : (r.oldValues ? JSON.stringify(r.oldValues) : '—')}</td>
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
