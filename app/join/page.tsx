'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import JoinForm from '@/components/JoinForm';

// JOIN-KEYS-001 v1.1 — the page reads the address and nothing else. The form, the terms
// and the welcome are components/JoinForm.tsx; the questions are lib/join-form.ts.
function JoinFromAddress() {
  const searchParams = useSearchParams();
  return (
    <JoinForm
      isAgent={searchParams.get('agent') === 'true'}
      referredByCode={searchParams.get('ref') || ''}
      tier={searchParams.get('tier') || 'worker'}
      tierParam={searchParams.get('tier')}
    />
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={<div className="pt-28 text-center text-hive-muted">Loading...</div>}>
      <JoinFromAddress />
    </Suspense>
  );
}
