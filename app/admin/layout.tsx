import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { localAdminEnabled } from '@/lib/auth';

export default function AdminLayout({ children }: { children: ReactNode }) {
  if (!localAdminEnabled()) notFound();
  return children;
}
