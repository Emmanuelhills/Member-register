'use client';

import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type SubUnit = { id: string; name: string };
type Member = {
  id: string;
  fullName: string;
  subUnitName: string;
  emailMasked: string | null;
  phoneMasked: string | null;
  birthDay: number;
  birthMonth: number;
};

type ApiResponse = {
  items: Member[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  restricted?: boolean;
};

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function formatBirthday(day: number, month: number) {
  return `${day} ${MONTHS[month - 1] ?? ''}`;
}

export function MemberDirectory({ initialRestricted = false }: { initialRestricted?: boolean }) {
  const [q, setQ] = useState('');
  const [subUnitId, setSubUnitId] = useState('');
  const [subUnits, setSubUnits] = useState<SubUnit[]>([]);
  const [data, setData] = useState<ApiResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [debouncedQ, setDebouncedQ] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    fetch('/api/sub-units').then((r) => r.json()).then((d) => setSubUnits(d.items ?? [])).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (debouncedQ) params.set('q', debouncedQ);
        if (subUnitId) params.set('subUnitId', subUnitId);
        params.set('page', String(page));
        params.set('pageSize', '20');
        const res = await fetch(`/api/members?${params.toString()}`, { cache: 'no-store' });
        const json = (await res.json()) as ApiResponse;
        if (!cancelled) setData(json);
      } catch {
        if (!cancelled) setError('Unable to load members right now.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [debouncedQ, subUnitId, page]);

  useEffect(() => { setPage(1); }, [debouncedQ, subUnitId]);

  const restricted = data?.restricted ?? initialRestricted;
  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-[1fr_260px]">
        <div className="space-y-2">
          <Label htmlFor="member-search">Search by name</Label>
          <Input id="member-search" placeholder="Search member name..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="subunit-filter">Filter by sub-unit</Label>
          <select id="subunit-filter" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={subUnitId} onChange={(e) => setSubUnitId(e.target.value)}>
            <option value="">All sub-units</option>
            {subUnits.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      </div>

      {restricted ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          The member directory is currently restricted by the administrator.
        </div>
      ) : null}

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {!restricted ? (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30 text-left text-muted-foreground">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Sub-Unit</th>
                <th className="px-4 py-3 font-medium">Birthday</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Email</th>
              </tr>
            </thead>
            <tbody>
              {loading && items.length === 0 ? (
                <tr><td className="px-4 py-8 text-center text-muted-foreground" colSpan={5}>Loading members...</td></tr>
              ) : items.length === 0 ? (
                <tr><td className="px-4 py-8 text-center text-muted-foreground" colSpan={5}>No members found.</td></tr>
              ) : (
                items.map((m) => (
                  <tr key={m.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">{m.fullName}</td>
                    <td className="px-4 py-3">{m.subUnitName}</td>
                    <td className="px-4 py-3">{formatBirthday(m.birthDay, m.birthMonth)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{m.phoneMasked ?? '—'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{m.emailMasked ?? '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {!restricted && data ? (
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <p>{data.total} member{data.total === 1 ? '' : 's'}{loading ? ' • Updating...' : ''}</p>
          <div className="flex items-center gap-2">
            <button className="rounded-md border px-3 py-1.5 disabled:opacity-50" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
            <span>Page {data.page} of {data.totalPages}</span>
            <button className="rounded-md border px-3 py-1.5 disabled:opacity-50" disabled={page >= data.totalPages || loading} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

