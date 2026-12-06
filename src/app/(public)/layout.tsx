import Link from 'next/link';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground font-semibold">
              CM
            </div>
            <div>
              <p className="text-sm text-muted-foreground leading-none">Church Media Team</p>
              <p className="font-semibold leading-tight">Media Team Register</p>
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
          <p>© {new Date().getFullYear()} Church Media Team. Membership information is managed with care and privacy.</p>
        </div>
      </footer>
    </div>
  );
}
