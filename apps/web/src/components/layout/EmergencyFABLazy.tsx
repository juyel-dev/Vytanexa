'use client';

import dynamic from 'next/dynamic';

// Code-split: EmergencyFAB pulls in the browser Supabase client for its on-demand sheet queries, which pushed
// the home page's first-load JS past S22's 150KB budget (measured: 175KB with a static import). The button
// loads right after first paint. Next 15 only allows `ssr: false` inside a Client Component, so the layouts
// import this thin wrapper instead of calling dynamic() themselves.
const EmergencyFAB = dynamic(
  () => import('@/components/layout/EmergencyFAB').then((m) => m.EmergencyFAB),
  { ssr: false }
);

export function EmergencyFABLazy() {
  return <EmergencyFAB />;
}
