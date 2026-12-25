import { Go, Top } from '@/components/parts';
import { Vehicle } from '@/components/vehicles';

export const metadata = { title: 'Page not found' };
export default function NotFound() {
  return <Top title="This road leads nowhere" path="/" lead="There is no page at this address. It may have moved, or the link may be wrong." art={<Vehicle kind="auto" className="w-full max-w-sm" />}><Go href="/" kind="sun">Go to the home page</Go><Go href="/contact" kind="onDark">Contact us</Go></Top>;
}
