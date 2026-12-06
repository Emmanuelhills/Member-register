import Link from 'next/link';
import { getAllSettings } from '@/services/settings.service';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const settings = await getAllSettings().catch(() => null);
  const orgName = settings?.organization_name || 'Church Media Team';
  const appName = settings?.application_name || 'Media Team Register';
  const initials = orgName.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'CM';

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground font-semibold">
              {initials}
            </div>
            <div>
              <p className="text-sm text-muted-foreground leading-none">{orgName}</p>
              <p className="font-semibold leading-tight">{appName}</p>
            </div>
          </Link>
          <nav className="flex items-center gap-3 text-sm">
            <Link href="/birthdays" className="text-muted-foreground hover:text-foreground">Birthdays</Link>
            <Link href="/update-details" className="text-muted-foreground hover:text-foreground">Update My Details</Link>
            <Link href="/admin/login" className="text-muted-foreground hover:text-foreground">Admin</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      <footer className="border-t py-8">
        <div className="mx-auto max-w-6xl px-4 text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} {orgName}. Membership information is managed with care and privacy.</p>
        </div>
      </footer>
    </div>
  );
}
