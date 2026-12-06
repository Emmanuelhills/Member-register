'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type SubUnit = { id: string; name: string; isActive: boolean };
type LookupState = { status: 'idle' | 'loading' | 'not_found' | 'found' | 'error'; message?: string };

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export function UpdateDetailsForm() {
  const [subUnits, setSubUnits] = useState<SubUnit[]>([]);
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookup, setLookup] = useState<LookupState>({ status: 'idle' });
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    phoneNumber: '',
    email: '',
    subUnitId: '',
    birthMonth: '',
    birthDay: '',
    website: '',
  });

  useEffect(() => {
    fetch('/api/sub-units').then((r) => r.json()).then((d) => setSubUnits((d.items ?? []).filter((s: SubUnit) => s.isActive))).catch(() => {});
  }, []);

  function setField(name: keyof typeof form, value: string) {
    setForm((p) => ({ ...p, [name]: value }));
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setLookup({ status: 'loading' });
    setSubmitMsg(null);
    try {
      const res = await fetch('/api/members/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: lookupPhone, website: form.website }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setLookup({ status: 'error', message: json.message || 'Unable to verify phone number.' });
        return;
      }
      if (!json.found) {
        setLookup({ status: 'not_found', message: json.message || 'No member record found for this phone number.' });
        return;
      }
      const p = json.prefill;
      setForm((prev) => ({
        ...prev,
        fullName: p.fullName ?? '',
        phoneNumber: p.phoneNumber ?? lookupPhone,
        email: p.email ?? '',
        subUnitId: p.subUnitId ?? '',
        birthMonth: p.birthMonth ? String(p.birthMonth) : '',
        birthDay: p.birthDay ? String(p.birthDay) : '',
      }));
      setLookup({ status: 'found', message: 'Record found. Update your details below and submit for review.' });
    } catch {
      setLookup({ status: 'error', message: 'Network error. Please try again.' });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitMsg(null);
    try {
      const res = await fetch('/api/update-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneLookup: lookupPhone,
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
        setSubmitMsg({ ok: false, message: json.message || 'Unable to submit update request.' });
        return;
      }
      setSubmitMsg({ ok: true, message: json.message || 'Your update request has been submitted for administrator review.' });
      setLookup({ status: 'idle' });
      setLookupPhone('');
      setForm({ fullName: '', phoneNumber: '', email: '', subUnitId: '', birthMonth: '', birthDay: '', website: '' });
    } catch {
      setSubmitMsg({ ok: false, message: 'Network error. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Find your record</CardTitle>
          <CardDescription>Enter the phone number you registered with. We&apos;ll only prefill the form if a matching record exists.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleLookup}>
            <div className="hidden" aria-hidden="true">
              <Label htmlFor="website">Website</Label>
              <Input id="website" value={form.website} onChange={(e) => setField('website', e.target.value)} tabIndex={-1} autoComplete="off" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lookupPhone">Registered phone number *</Label>
              <Input id="lookupPhone" value={lookupPhone} onChange={(e) => setLookupPhone(e.target.value)} placeholder="e.g. 08012345678" required />
            </div>
            {lookup.message ? <p className={`text-sm ${lookup.status === 'found' ? 'text-emerald-700' : lookup.status === 'not_found' || lookup.status === 'error' ? 'text-destructive' : 'text-muted-foreground'}`}>{lookup.message}</p> : null}
            <Button type="submit" variant="outline" disabled={lookup.status === 'loading'}>{lookup.status === 'loading' ? 'Checking...' : 'Find my record'}</Button>
          </form>
        </CardContent>
      </Card>

      {lookup.status === 'found' ? (
        <Card>
          <CardHeader>
            <CardTitle>Request an update</CardTitle>
            <CardDescription>Review and edit your details, then submit. Changes will only apply after admin approval.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="fullName">Full name *</Label>
                <Input id="fullName" value={form.fullName} onChange={(e) => setField('fullName', e.target.value)} required maxLength={150} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="phoneNumber">Phone number *</Label>
                  <Input id="phoneNumber" value={form.phoneNumber} onChange={(e) => setField('phoneNumber', e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email (optional)</Label>
                  <Input id="email" type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="subUnitId">Sub-unit *</Label>
                <select id="subUnitId" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.subUnitId} onChange={(e) => setField('subUnitId', e.target.value)} required>
                  <option value="">Select a sub-unit</option>
                  {subUnits.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="birthMonth">Birthday month *</Label>
                  <select id="birthMonth" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.birthMonth} onChange={(e) => setField('birthMonth', e.target.value)} required>
                    <option value="">Select month</option>
                    {MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="birthDay">Birthday day *</Label>
                  <Input id="birthDay" type="number" min={1} max={31} value={form.birthDay} onChange={(e) => setField('birthDay', e.target.value)} required />
                </div>
              </div>
              {submitMsg ? <p className={`text-sm ${submitMsg.ok ? 'text-emerald-700' : 'text-destructive'}`}>{submitMsg.message}</p> : null}
              <Button type="submit" disabled={submitting}>{submitting ? 'Submitting...' : 'Submit Update Request'}</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
