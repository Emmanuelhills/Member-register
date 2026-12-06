import { requireAdmin } from '@/lib/auth/guards';
import { db } from '@/db';
import { admins } from '@/db/schema';
import { desc } from 'drizzle-orm';
import { CreateAdminForm } from '@/components/admin/create-admin-form';
import { toggleAdminActiveAction, updateAdminRoleAction, sendAdminResetLinkAction } from './actions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default async function AdministratorsPage() {
  const current = await requireAdmin();
  const isSuper = current.role === 'SUPER_ADMIN';
  const rows = isSuper
    ? await db.select().from(admins).orderBy(desc(admins.createdAt))
    : await db.select({ id: admins.id, fullName: admins.fullName, email: admins.email, role: admins.role, isActive: admins.isActive, lastLoginAt: admins.lastLoginAt, createdAt: admins.createdAt }).from(admins).orderBy(desc(admins.createdAt));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Administrators</h1>
        <p className="text-muted-foreground">Manage admin access and roles. Super Admin permissions are required for changes.</p>
      </div>

      {isSuper ? <CreateAdminForm /> : (
        <Card><CardContent className="pt-6 text-sm text-muted-foreground">You can view administrators, but only Super Admins can create or modify admin accounts.</CardContent></Card>
      )}

      <Card>
        <CardHeader><CardTitle>Admin accounts</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Last login</th>
                {isSuper ? <th className="py-2">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-b align-top">
                  <td className="py-3 pr-3 font-medium">{a.fullName}{a.id === current.id ? <span className="ml-2 text-xs text-muted-foreground">(you)</span> : null}</td>
                  <td className="py-3 pr-3">{a.email}</td>
                  <td className="py-3 pr-3">{a.role}</td>
                  <td className="py-3 pr-3">{a.isActive ? 'Active' : 'Inactive'}</td>
                  <td className="py-3 pr-3">{a.lastLoginAt ? new Date(a.lastLoginAt).toLocaleString() : '—'}</td>
                  {isSuper ? (
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        <form action={toggleAdminActiveAction}>
                          <input type="hidden" name="adminId" value={a.id} />
                          <input type="hidden" name="nextActive" value={(!a.isActive).toString()} />
                          <Button type="submit" variant="outline" size="sm" disabled={a.id === current.id && a.isActive}>
                            {a.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        </form>
                        <form action={updateAdminRoleAction}>
                          <input type="hidden" name="adminId" value={a.id} />
                          <input type="hidden" name="role" value={a.role === 'SUPER_ADMIN' ? 'ADMIN' : 'SUPER_ADMIN'} />
                          <Button type="submit" variant="outline" size="sm" disabled={a.id === current.id && a.role === 'SUPER_ADMIN'}>
                            Make {a.role === 'SUPER_ADMIN' ? 'Admin' : 'Super Admin'}
                          </Button>
                        </form>
                        <form action={sendAdminResetLinkAction}>
                          <input type="hidden" name="adminId" value={a.id} />
                          <Button type="submit" variant="ghost" size="sm">Send reset link</Button>
                        </form>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
