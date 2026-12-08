import { requireAdmin } from '@/lib/auth/guards';
import { getAllSettings } from '@/services/settings.service';
import { saveSettingsAction } from './actions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const s = await getAllSettings();

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Manage application behavior and branding. Timezone is fixed to Africa/Lagos and birthday send time is fixed to 00:00 (Lagos).</p>
      </div>

      {sp.ok ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{sp.ok}</p> : null}
      {sp.error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{sp.error}</p> : null}

      <form action={saveSettingsAction} className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Branding & Access</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="organization_name">Organization name</Label>
              <Input id="organization_name" name="organization_name" defaultValue={s.organization_name} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="application_name">Application name</Label>
              <Input id="application_name" name="application_name" defaultValue={s.application_name} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="directory_visibility">Directory visibility</Label>
              <select id="directory_visibility" name="directory_visibility" defaultValue={s.directory_visibility} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="PUBLIC">PUBLIC (masked contacts)</option>
                <option value="RESTRICTED">RESTRICTED (hide public directory)</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Timezone (fixed)</Label>
              <Input value="Africa/Lagos" disabled readOnly />
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="allow_registration_requests" defaultChecked={s.allow_registration_requests} className="h-4 w-4" /> Allow public registration requests</label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="allow_update_requests" defaultChecked={s.allow_update_requests} className="h-4 w-4" /> Allow public update requests</label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="setup_completed" defaultChecked={s.setup_completed} className="h-4 w-4" /> Setup completed</label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Birthday Email Settings</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="birthday_email_enabled" defaultChecked={s.birthday_email_enabled} className="h-4 w-4" /> Enable birthday emails</label>
            <div className="space-y-2">
              <Label htmlFor="birthday_email_sender">Sender email</Label>
              <Input id="birthday_email_sender" name="birthday_email_sender" type="email" defaultValue={s.birthday_email_sender} />
            </div>
            <div className="space-y-2">
              <Label>Send time (fixed)</Label>
              <Input value="00:00 Africa/Lagos" disabled readOnly />
              <input type="hidden" name="birthday_email_time" value="00:00" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="birthday_email_subject">Email subject template</Label>
              <Input id="birthday_email_subject" name="birthday_email_subject" defaultValue={s.birthday_email_subject} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="birthday_email_template">Email HTML template</Label>
              <textarea id="birthday_email_template" name="birthday_email_template" defaultValue={s.birthday_email_template} rows={8} className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" />
              <p className="text-xs text-muted-foreground">Supported placeholders: {'{{member_name}}'}, {'{{organization_name}}'}, {'{{sub_unit}}'}, {'{{birthday_date}}'}</p>
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="admin_digest_enabled" defaultChecked={s.admin_digest_enabled} className="h-4 w-4" /> Enable admin digest notifications (optional/future)</label>
          </CardContent>
        </Card>

        <div className="flex gap-2">
          <Button type="submit">Save settings</Button>
        </div>
      </form>
    </div>
  );
}
