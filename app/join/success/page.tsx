'use client';
import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import JoinSuccessCard from '@/components/JoinSuccessCard';

function SuccessContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');

  useEffect(() => {
    if (sessionId) setStatus('success');
    else setStatus('error');
  }, [sessionId]);

  if (status === 'loading') return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-hive-gold text-[14px]">Confirming your membership...</div>
    </div>
  );

  return <JoinSuccessCard />;
}

export default function SuccessPage() {
  return (
    <Suspense fallback={<div className="pt-28 text-center text-hive-muted">Loading...</div>}>
      <SuccessContent />
    </Suspense>
  );
}
