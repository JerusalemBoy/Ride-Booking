import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { cookies } from 'next/headers';

/** Checks that a session exists. The API checks the permission on every request. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  if (!jar.has('nv_access') && !jar.has('nv_refresh')) redirect('/login');
  return <Shell>{children}</Shell>;
}
