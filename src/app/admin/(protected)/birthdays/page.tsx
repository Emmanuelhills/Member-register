import { requireAdmin } from '@/lib/auth/guards';
import { getBirthdayDirectoryData } from '@/services/birthday-directory.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function fmt(day: number, month: number) {
  return new Date(2000, month - 1, day).toLocaleString('en-NG', { month: 'long', day: 'numeric' });
}

export default async function AdminBirthdaysPage() {
  await requireAdmin();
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
