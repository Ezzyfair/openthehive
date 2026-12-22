'use client';
// components/WaitlistForm.tsx — WAITLIST-001
// One of the homepage's two waitlist forms. It says the visitor is on the list only
// after the server has said the address is kept; when it is not kept, a plain sentence
// stands under the form and the address stays in the box. The rules and every word a
// visitor reads are in lib/waitlist-form.ts.
import { useState, type ChangeEvent, type CSSProperties, type FormEvent } from 'react';
import { WAITLIST_COPY, WAITLIST_START, requestWaitlist, waitlistAfter, type WaitlistSource, type WaitlistState } from '@/lib/waitlist-form';

const KEPT_STYLE: CSSProperties = { fontFamily: 'Cinzel,serif', fontSize: 13, letterSpacing: '0.18em', color: '#A8862A', padding: '20px 0' };
const NOTE_STYLE: CSSProperties = { fontFamily: 'Inter,sans-serif', fontSize: 14, color: '#8A3B2A', lineHeight: 1.6, maxWidth: 540, margin: '0 auto 18px', padding: '0 8px', position: 'relative' };

interface Props {
  source: WaitlistSource;
  /** The button's words. Each form keeps its own, unchanged. */
  label: string;
  formStyle: CSSProperties;
  inputStyle: CSSProperties;
  buttonStyle: CSSProperties;
}

export default function WaitlistForm({ source, label, formStyle, inputStyle, buttonStyle }: Props) {
  const [state, setState] = useState<WaitlistState>(WAITLIST_START);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state.phase !== 'idle') return;
    const email = state.email;
    setState((s) => ({ ...s, phase: 'busy', note: null }));
    const outcome = await requestWaitlist((input, init) => fetch(input, init), email, source);
    setState((s) => waitlistAfter(s, outcome));
  }

  if (state.phase === 'kept') {
    return <p data-waitlist="kept" role="status" style={KEPT_STYLE}>{WAITLIST_COPY.kept}</p>;
  }
  return (
    <>
      <form data-waitlist={source} onSubmit={onSubmit} style={formStyle}>
        <input type="email" placeholder="your@email.com" required value={state.email}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setState((s) => ({ ...s, email: e.target.value }))} style={inputStyle}/>
        <button type="submit" disabled={state.phase === 'busy'} style={buttonStyle}>
          {state.phase === 'busy' ? WAITLIST_COPY.busy : label}
        </button>
      </form>
      {state.note && <p data-waitlist="note" role="alert" style={NOTE_STYLE}>{state.note}</p>}
    </>
  );
}
