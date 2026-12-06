'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type SubUnit = { id: string; name: string; isActive: boolean };

type SubmitState =
  | { status: 'idle' }
  | { status: 'submitting' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string; fieldErrors?: Record<string, string[]> };

const MONTHS = [
  'January','February','March','April','May','June','July','August','September','October','November','December'
];

export function RegistrationForm() {
  const [subUnits, setSubUnits] = useState<SubUnit[]>([]);
  const [state, setState] = useState<SubmitState>({ status: 'idle' });
  const [form, setForm] = useState({
    fullName: '',
    phoneNumber: '',
    email: '',
    subUnitId: '',
    birthMonth: '',
    birthDay: '',
    website: '', // honeypot
  });

  useEffect(() => {
    fetch('/api/sub-units').then((r) => r.json()).then((d) => setSubUnits((d.items ?? []).filter((s: SubUnit) => s.isActive))).catch(() => {});
  }, []);

  function setField(name: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState({ status: 'submitting' });
    try {
      const res = await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName,
          phoneNumber: form.phoneNumber,
          email: form.email,
          subUnitId: form.subUnitId,
          birthMonth: Number(form.birthMonth),
          birthDay: Number(form.birthDay),
          website: form.website,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setState({ status: 'error', message: json.message || 'Unable to submit request.', fieldErrors: json.fieldErrors });
        return;
      }
      setState({ status: 'success', message: json.message || 'Your registration request has been submitted for administrator review.' });
      setForm({ fullName: '', phoneNumber: '', email: '', subUnitId: '', birthMonth: '', birthDay: '', website: '' });
    } catch {
      setState({ status: 'error', message: 'Network error. Please try again.' });
    }
  }

  const fieldError = (name: string) => state.status === 'error' ? state.fieldErrors?.[name]?.[0] : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Membership Registration</CardTitle>
        <CardDescription>Fill in your details below. An administrator will review and approve your request before it appears in the directory.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={onSubmit}>
          <div className="hidden" aria-hidden="true">
            <Label htmlFor="website">Website</Label>
            <Input id="website" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setField('website', e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="fullName">Full name *</Label>
            <Input id="fullName" value={form.fullName} onChange={(e) => setField('fullName', e.target.value)} required maxLength={150} />
            {fieldError('fullName') ? <p className="text-xs text-destructive">{fieldError('fullName')}</p> : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone number *</Label>
              <Input id="phoneNumber" value={form.phoneNumber} onChange={(e) => setField('phoneNumber', e.target.value)} required placeholder="e.g. 08012345678" />
              {fieldError('phoneNumber') ? <p className="text-xs text-destructive">{fieldError('phoneNumber')}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email (optional)</Label>
              <Input id="email" type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} placeholder="name@example.com" />
              {fieldError('email') ? <p className="text-xs text-destructive">{fieldError('email')}</p> : null}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subUnitId">Sub-unit *</Label>
            <select id="subUnitId" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.subUnitId} onChange={(e) => setField('subUnitId', e.target.value)} required>
              <option value="">Select a sub-unit</option>
              {subUnits.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            {fieldError('subUnitId') ? <p className="text-xs text-destructive">{fieldError('subUnitId')}</p> : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="birthMonth">Birthday month *</Label>
              <select id="birthMonth" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.birthMonth} onChange={(e) => setField('birthMonth', e.target.value)} required>
                <option value="">Select month</option>
                {MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
              </select>
              {fieldError('birthMonth') ? <p className="text-xs text-destructive">{fieldError('birthMonth')}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="birthDay">Birthday day *</Label>
              <Input id="birthDay" type="number" min={1} max={31} value={form.birthDay} onChange={(e) => setField('birthDay', e.target.value)} required />
              {fieldError('birthDay') ? <p className="text-xs text-destructive">{fieldError('birthDay')}</p> : null}
            </div>
          </div>

          <p className="text-xs text-muted-foreground">Your phone number and email will not be shown in full publicly. They are used for identity matching and birthday notifications.</p>

          {state.status === 'error' ? <p className="text-sm text-destructive" role="alert">{state.message}</p> : null}
          {state.status === 'success' ? <p className="text-sm text-emerald-700" role="status">{state.message}</p> : null}

          <Button type="submit" disabled={state.status === 'submitting'} className="w-full sm:w-auto">
            {state.status === 'submitting' ? 'Submitting...' : 'Submit for Review'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
