import { requireAdmin } from '@/lib/auth/guards';
import { listSubUnitsAdmin } from '@/services/subunit-admin.service';
import { createSubUnitAction, toggleSubUnitActiveAction, updateSubUnitAction } from './actions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default async function SubUnitsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const items = await listSubUnitsAdmin();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Sub-Units</h1>
        <p className="text-muted-foreground">Manage the official media team sub-units used in registration and directory filters.</p>
      </div>

      {sp.ok ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{sp.ok}</p> : null}
      {sp.error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{sp.error}</p> : null}

      <Card>
        <CardHeader><CardTitle>Add Sub-Unit</CardTitle></CardHeader>
        <CardContent>
          <form action={createSubUnitAction} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input id="name" name="name" required minLength={2} placeholder="e.g. Livestream" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="displayOrder">Display order</Label>
              <Input id="displayOrder" name="displayOrder" type="number" defaultValue={items.length + 1} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Input id="description" name="description" placeholder="Short description" />
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked className="h-4 w-4" /> Active</label>
            <div className="sm:col-span-2"><Button type="submit">Create sub-unit</Button></div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {items.map((item) => (
          <Card key={item.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-base">{item.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">Slug: {item.slug}</p>
                </div>
                <Badge variant={item.isActive ? 'success' : 'secondary'}>{item.isActive ? 'Active' : 'Inactive'}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <form action={updateSubUnitAction} className="grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={item.id} />
                <div className="space-y-2">
                  <Label htmlFor={`name-${item.id}`}>Name</Label>
                  <Input id={`name-${item.id}`} name="name" defaultValue={item.name} required minLength={2} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`order-${item.id}`}>Display order</Label>
                  <Input id={`order-${item.id}`} name="displayOrder" type="number" defaultValue={item.displayOrder} />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor={`desc-${item.id}`}>Description</Label>
                  <Input id={`desc-${item.id}`} name="description" defaultValue={item.description ?? ''} />
                </div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={item.isActive} className="h-4 w-4" /> Active</label>
                <div className="sm:col-span-2 flex flex-wrap gap-2">
                  <Button type="submit" size="sm">Save</Button>
                </div>
              </form>
              <form action={toggleSubUnitActiveAction}>
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="next" value={item.isActive ? 'inactive' : 'active'} />
                <Button type="submit" variant="ghost" size="sm">{item.isActive ? 'Deactivate' : 'Activate'}</Button>
              </form>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
