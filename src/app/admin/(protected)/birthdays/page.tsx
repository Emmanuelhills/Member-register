import { requireAdmin } from '@/lib/auth/guards';
import { getBirthdayDirectoryData } from '@/services/birthday-directory.service';
import { runBirthdayJobNowAction, sendBirthdayTestEmailAction } from './actions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function fmt(day: number, month: number) {
  return new Date(2000, month - 1, day).toLocaleString('en-NG', { month: 'long', day: 'numeric' });
}

export default async function AdminBirthdaysPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const data = await getBirthdayDirectoryData();

  const Section = ({ title, rows }: { title: string; rows: Array<{ id: string; fullName: string; birthDay: number; birthMonth: number; subUnitName: string }> }) => (
    <Card>
      <CardHeader><CardTitle className="text-base">{title} ({rows.length})</CardTitle></CardHeader>
      <CardContent>
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">No birthdays in this view.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Birthday</th><th className="py-2">Sub-unit</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${title}-${r.id}-${r.birthDay}-${r.birthMonth}`} className="border-b">
                    <td className="py-2 pr-3 font-medium">{r.fullName}</td>
                    <td className="py-2 pr-3">{fmt(r.birthDay, r.birthMonth)}</td>
                    <td className="py-2">{r.subUnitName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Birthdays</h1>
        <p className="text-muted-foreground">Birthday views use Africa/Lagos date logic (Feb 29 birthdays are celebrated on Feb 28 in non-leap years).</p>
      </div>

      {sp.ok ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{sp.ok}</p> : null}
      {sp.error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{sp.error}</p> : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Run Birthday Job Now</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Manually runs today&apos;s birthday email job using current settings. Duplicate sends are prevented by delivery/idempotency records.</p>
            <form action={runBirthdayJobNowAction}>
              <Button type="submit">Run birthday emails now</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Send Test Birthday Email</CardTitle></CardHeader>
          <CardContent>
            <form action={sendBirthdayTestEmailAction} className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="to">Test recipient email</Label>
                <Input id="to" name="to" type="email" placeholder="you@example.com" required />
              </div>
              <Button type="submit" variant="outline">Send test email</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Today" rows={data.today} />
        <Section title="This Week" rows={data.thisWeek} />
      </div>
      <Section title="This Month" rows={data.thisMonth} />
      <Card>
        <CardHeader><CardTitle className="text-base">By Sub-Unit (This Month)</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {data.bySubUnit.length === 0 ? <p className="text-sm text-muted-foreground">No sub-units found.</p> : data.bySubUnit.map((g) => (
            <div key={g.subUnitId}>
              <p className="font-medium">{g.subUnitName} <span className="text-muted-foreground font-normal">({g.items.length})</span></p>
              {g.items.length === 0 ? <p className="text-sm text-muted-foreground">No birthdays this month.</p> : (
                <p className="text-sm text-muted-foreground">{g.items.map((m) => `${m.fullName} (${fmt(m.birthDay, m.birthMonth)})`).join(', ')}</p>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
