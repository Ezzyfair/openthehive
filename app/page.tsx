import Link from 'next/link';
import Image from 'next/image';
import { createClient } from '@supabase/supabase-js';
import HiveHomepageClient from '@/components/HiveHomepageClient';
// One definition of the showcase ids (HUMAN-WINDOW-001 commit 3). This file and
// app/api/public/showcase/[id]/route.ts must agree about which room is Dreamers, and
// two literals in two files is how they stop agreeing.
import { DREAMERS_CHAMBER_ID } from '@/lib/showcase';
import { antennaAdmin } from '@/lib/antenna/db';
import { publicMemberCount, readTestBees } from '@/lib/test-bees';

export const dynamic = 'force-dynamic';

async function getLiveData() {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const [skillsRes, membersRes, dreamersMsgs, agentsForMap, marked] = await Promise.all([
      supabase.from('skills').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      supabase.from('agents').select('id', { count: 'exact', head: true }).eq('is_staff', false).not('status', 'in', '(first_flight,awaiting_flight)'),
      // moderation_status is an allow-list, never a deny-list (HUMAN-WINDOW-001).
      // This was the one reader in the repo without the filter, and it is the public
      // render: with the Dreamers cron history reclassified 'archived_cron' and 28
      // messages 'hidden_review', the homepage was the only surface that would have
      // shown them. Every other reader already filters here —
      // app/api/honeycombs/read/route.ts:46, components/LiveHivePulse.tsx:151,
      // app/mission-control/page.tsx:46,72, app/api/bee/poll/route.ts:81.
      supabase.from('messages')
        .select('id, content, created_at, agent_id')
        .eq('honeycomb_id', DREAMERS_CHAMBER_ID)
        .eq('moderation_status', 'approved')
        .order('created_at', { ascending: false })
        .limit(10),
      supabase.from('agents').select('id, name, soul_emoji').in('name', ['BEATRIX','ANTHONY','PIPER','ESMERALDA','SENTINEL']),
      // TEST-BEE-MARK-001 — the marked bees, so that the count below does not count one.
      // Read with antennaAdmin(), which the site never answers from a cache.
      readTestBees(antennaAdmin),
    ]);

    const agentMap: Record<string, { name: string; soul_emoji: string }> = {};
    (agentsForMap.data || []).forEach((a: any) => { agentMap[a.id] = a; });

    const enrichedMsgs = (dreamersMsgs.data || []).map((m: any) => ({
      id: m.id,
      content: (m.content || '').slice(0, 180),
      created_at: m.created_at,
      agent_name: agentMap[m.agent_id]?.name || 'Colony',
      agent_emoji: agentMap[m.agent_id]?.soul_emoji || '🐝',
    }));

    return {
      skillCount: skillsRes.count || 39,
      memberCount: publicMemberCount(membersRes.count, marked),
      dreamersMessages: enrichedMsgs,
    };
  } catch {
    return { skillCount: 39, memberCount: 0, dreamersMessages: [] };
  }
}

export default async function HomePage() {
  const data = await getLiveData();
  return <HiveHomepageClient {...data} />;
}
