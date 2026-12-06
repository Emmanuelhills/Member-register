import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="rounded-2xl border bg-gradient-to-br from-white to-slate-50 p-6 md:p-10">
        <div className="max-w-3xl space-y-4">
          <p className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">Church Media Team</p>
          <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">Media Team Membership Register</h1>
          <p className="text-muted-foreground md:text-lg">
            A central place to view the media team directory, celebrate birthdays, and keep membership details up to date.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild size="lg">
              <Link href="/add-details">Add your Details</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/birthdays">View Birthday Directory</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="p-5"><p className="font-medium">Member Directory</p><p className="text-sm text-muted-foreground mt-1">Find team members by name and sub-unit. Contact details are partially masked for privacy.</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="font-medium">Update Requests</p><p className="text-sm text-muted-foreground mt-1">Request changes to your details. All changes are reviewed by an administrator before going live.</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="font-medium">Birthday Celebrations</p><p className="text-sm text-muted-foreground mt-1">See today’s and upcoming birthdays and help the team celebrate every member.</p></CardContent></Card>
      </section>

      <section className="rounded-xl border bg-card p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Member Directory</h2>
            <p className="text-sm text-muted-foreground">The directory will load after database setup and deployment configuration. Public contact details are masked.</p>
          </div>
          <Button asChild variant="secondary"><Link href="/add-details">Add your Details</Link></Button>
        </div>
        <div className="mt-6 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Directory data will appear here once the database is connected and seeded. (Phase 4 will implement search, filters, and live records.)
        </div>
      </section>
    </div>
  );
}
