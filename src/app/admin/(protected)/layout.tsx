import Link from 'next/link';
import { requireAdmin } from '@/lib/auth/guards';
import { logoutAction } from '@/app/admin/actions';
import { Button } from '@/components/ui/button';

const nav = [
  { href: '/admin/dashboard', label: 'Dashboard' },
  { href: '/admin/members', label: 'Members' },
  { href: '/admin/registrations', label: 'Registrations' },
  { href: '/admin/updates', label: 'Update Requests' },
  { href: '/admin/sub-units', label: 'Sub-Units' },
  { href: '/admin/birthdays', label: 'Birthdays' },
  { href: '/admin/email-logs', label: 'Email Logs' },
  { href: '/admin/activity-logs', label: 'Activity Logs' },
  { href: '/admin/administrators', label: 'Administrators' },
  { href: '/admin/account', label: 'My Account' },
  { href: '/admin/settings', label: 'Settings' },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();

  return (
    <div className="min-h-screen bg-muted/20">
      <div className="border-b bg-background">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <div>
            <p className="text-xs text-muted-foreground">Church Media Team</p>
            <Link href="/admin/dashboard" className="font-semibold">Admin Dashboard</Link>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium">{admin.fullName}</p>
              <p className="text-xs text-muted-foreground">{admin.role}</p>
            </div>
            <form action={logoutAction}>
              <Button type="submit" variant="outline" size="sm">Sign out</Button>
            </form>
          </div>
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[220px_1fr]">
        <aside className="rounded-xl border bg-background p-3 h-fit">
          <nav className="flex flex-col gap-1">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
                {item.label}
              </Link>
            ))}
            {admin.role !== 'SUPER_ADMIN' ? (
              <p className="px-3 pt-2 text-xs text-muted-foreground">Some areas require Super Admin access.</p>
            ) : null}
          </nav>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}


