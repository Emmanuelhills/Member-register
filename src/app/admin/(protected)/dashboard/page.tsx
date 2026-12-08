import { requireAdmin } from '@/lib/auth/guards';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getDashboardStats } from '@/services/dashboard.service';

function fmtAction(action: string) {
  return action.toLowerCase().replace(/_/g, ' ');
}

export default async function AdminDashboardPage() {
  const admin = await requireAdmin();
  const stats = await getDashboardStats();

  const cards = [
    { title: 'Active Members', value: stats.activeMembers, note: `${stats.totalMembers} total records` },
    { title: 'Pending Registrations', value: stats.pendingRegistrations, note: 'Awaiting review' },
    { title: 'Pending Updates', value: stats.pendingUpdates, note: 'Awaiting review' },
    { title: 'Birthdays Today', value: stats.birthdaysToday, note: `Lagos date: ${stats.lagosDateLabel}` },
    { title: 'Birthdays (Next 7 Days)', value: stats.birthdaysWeek, note: 'Africa/Lagos window' },
    { title: 'Birthdays (Next 30 Days)', value: stats.birthdaysMonth, note: 'Africa/Lagos window' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back, {admin.fullName}. Here is the current membership overview.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <Card key={c.title}>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{c.title}</CardTitle></CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold">{c.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{c.note}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>Recent Activity</CardTitle></CardHeader>
        <CardContent>
          {stats.recentActivity.length === 0 ? (
            <p className="text-sm text-muted-foreground">No activity logged yet.</p>
          ) : (
            <div className="space-y-3">
              {stats.recentActivity.map((a) => (
                <div key={a.id} className="flex items-start justify-between gap-4 border-b pb-3 last:border-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium capitalize">{fmtAction(a.action)}</p>
                    <p className="text-xs text-muted-foreground">{a.actorType} • {a.entityType}</p>
                  </div>
                  <p className="text-xs text-muted-foreground whitespace-nowrap">{new Date(a.createdAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
