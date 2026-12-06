import { requireAdmin } from '@/lib/auth/guards';

export default async function Page() {
  await requireAdmin();
  return (
    <div className='space-y-2'>
      <h1 className='text-2xl font-semibold tracking-tight'></h1>
      <p className='text-muted-foreground'>This admin section will be implemented in upcoming phases.</p>
    </div>
  );
}
