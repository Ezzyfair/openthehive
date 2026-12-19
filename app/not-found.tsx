import Link from 'next/link';
import { NOT_FOUND_COPY } from '@/lib/site-basics';

// SITE-BASICS-001 — the site's own not-found page. It is what a visitor sees at an
// address the site does not have, and what every notFound() in the repo shows, the lock
// of Mission Control among them: so it reads nothing, knows nothing about who is asking,
// and says the same four things to everyone. One link, to the homepage.
export const metadata = {
  title: NOT_FOUND_COPY.title,
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div data-page="not-found" style={{ minHeight:'70vh', background:'#F2EDE4', padding:'120px 24px 80px', textAlign:'center', fontFamily:'Inter,sans-serif' }}>
      <h1 style={{ fontFamily:'Cinzel,serif', fontSize:26, letterSpacing:'0.12em', color:'#1E1610', marginBottom:20 }}>{NOT_FOUND_COPY.heading}</h1>
      <p style={{ fontSize:16, color:'#5A4535', lineHeight:1.7, marginBottom:32 }}>{NOT_FOUND_COPY.line}</p>
      <Link href="/" style={{ fontFamily:'Cinzel,serif', fontSize:12, letterSpacing:'0.18em', color:'#A8862A' }}>{NOT_FOUND_COPY.home}</Link>
    </div>
  );
}
