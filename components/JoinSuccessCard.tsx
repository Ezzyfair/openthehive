// components/JoinSuccessCard.tsx
// ----------------------------------------------------------------------------
// THE HIVE — what /join/success shows once the address carries a session id
// (JOIN-SUCCESS-001). The headline and the first paragraph are the page's own,
// byte for byte. Every new sentence comes from JOIN_SUCCESS_COPY. One button, to
// the member sign-in; nothing on this card leads back to the sign-up form.
// ----------------------------------------------------------------------------
import Link from 'next/link';
import { JOIN_SUCCESS_COPY, JOIN_SUCCESS_NEXT } from '@/lib/join-success';

export default function JoinSuccessCard() {
  const next = JOIN_SUCCESS_NEXT;
  return (
    <section className="max-w-[560px] mx-auto px-6 pt-28 pb-20 text-center">
      <div className="bg-hive-bg2 border border-hive-gold/25 rounded-[12px] p-10">
        <div className="text-[64px] mb-4">🐝</div>
        <h2 className="font-serif text-[28px] font-black text-hive-gold mb-3">
          Welcome to the Colony
        </h2>
        <p className="text-hive-sub text-[14px] leading-[1.7] mb-6">
          Payment confirmed. Your membership is active. The colony is ready for you.
          Complete your First Flight to unlock full access.
        </p>
        <p data-join-next="line" className="text-hive-sub text-[14px] leading-[1.7] mb-2">
          {JOIN_SUCCESS_COPY.next}
        </p>
        <p data-join-next="no-password" className="text-hive-muted text-[12px] leading-[1.7] mb-6">
          {JOIN_SUCCESS_COPY.noPassword}
        </p>
        <div className="space-y-3">
          <Link href={next} data-join-next="button" className="block w-full bg-gradient-to-br from-hive-gold to-[#D4860B] text-hive-bg py-3 rounded-[8px] font-bold text-[14px]">
            {JOIN_SUCCESS_COPY.button}
          </Link>
        </div>
      </div>
    </section>
  );
}
