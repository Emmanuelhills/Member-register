import { requireAdmin } from '@/lib/auth/guards';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default async function AdminDashboardPage() {
  const admin = await requireAdmin();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back, {admin.fullName}. This dashboard will show live membership and birthday metrics in Phase 7.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {['Total Members','Pending Registrations','Pending Updates','Upcoming Birthdays'].map((title) => (
          <Card key={title}>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-semibold">—</p></CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Phase 3 status</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Secure admin login/session foundation is being implemented. Member/request/birthday management pages will be completed in upcoming phases.
        </CardContent>
      </Card>
    </div>
  );
}
