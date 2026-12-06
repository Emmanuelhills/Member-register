import { getBirthdayDirectoryData } from '@/services/birthday-directory.service';
import { formatBirthday, getLagosDateParts } from '@/lib/dates/birthdays';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function BirthdayList({ items, empty }: { items: Array<{ id: string; fullName: string; subUnitName: string; birthDay: number; birthMonth: number }>; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map((m) => (
        <li key={`${m.id}-${m.birthDay}-${m.birthMonth}`} className="flex items-center justify-between gap-4 border-b pb-3 last:border-0 last:pb-0">
          <div>
            <p className="font-medium">{m.fullName}</p>
            <p className="text-xs text-muted-foreground">{m.subUnitName}</p>
          </div>
          <p className="text-sm text-muted-foreground">{formatBirthday(m.birthDay, m.birthMonth)}</p>
        </li>
      ))}
    </ul>
  );
}

export default async function BirthdaysPage() {
  const data = await getBirthdayDirectoryData().catch(() => null);
  const now = getLagosDateParts();
  const monthLabel = new Date(Date.UTC(now.year, now.month - 1, 1)).toLocaleString('en-NG', { month: 'long', timeZone: 'Africa/Lagos' });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Birthday Directory</h1>
        <p className="text-muted-foreground">Celebrating our media team members. Dates are based on Africa/Lagos time.</p>
      </div>

      {!data ? (
        <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Birthday data is not available yet. Please ensure the database is connected and seeded.</div>
      ) : (
        <>
          <section className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader><CardTitle className="text-lg">Today&apos;s Birthdays</CardTitle></CardHeader>
              <CardContent><BirthdayList items={data.today} empty="No birthdays today." /></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-lg">This Week</CardTitle></CardHeader>
              <CardContent><BirthdayList items={data.thisWeek} empty="No birthdays in the next 7 days." /></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-lg">This Month ({monthLabel})</CardTitle></CardHeader>
              <CardContent><BirthdayList items={data.thisMonth} empty="No birthdays this month." /></CardContent>
            </Card>
          </section>

          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-semibold">Birthdays by Sub-Unit</h2>
              <p className="text-sm text-muted-foreground">Grouped by sub-unit for easy celebration planning.</p>
            </div>
            {data.bySubUnit.length === 0 ? (
              <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">No active members found yet.</div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {data.bySubUnit.map((group) => (
                  <Card key={group.subUnitId}>
                    <CardHeader><CardTitle className="text-base">{group.subUnitName}</CardTitle></CardHeader>
                    <CardContent><BirthdayList items={group.items} empty="No birthdays recorded for this sub-unit." /></CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
