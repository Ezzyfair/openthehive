export const dynamic = "force-dynamic";
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import MissionControlClient from '@/components/MissionControlClient';
import { createReadOnlySessionClient } from '@/lib/supabase/server';
import { missionControlAllowed } from '@/lib/mission-control-access';
import { antennaAdmin } from '@/lib/antenna/db';
import { readTestBees, testBeeCount, testBeeIdList } from '@/lib/test-bees';
import { ELDER_READ_CAP, MC_LABELS, PAID_SHARES_READ_CAP, activeBees, exactCount, graduates, paidSharesDollars } from '@/lib/mission-control-figures';

// MISSION-CONTROL-001 — not for search engines either.
export const metadata: Metadata = { robots: { index: false, follow: false } };

const DREAMERS_CHAMBER_ID = 'a6b07aa8-53bc-474b-8078-e30ee73c8ecd';

/**
 * MISSION-CONTROL-001 item 2 — the lock. Runs before anything is read.
 *
 * The same read-only session client and the same getUser() the member page uses;
 * identity is never taken from the cookie alone. An error, no user, no email, or an
 * email not on MISSION_CONTROL_EMAILS all get the same 404: a signed-in member who is
 * not allowed sees exactly what a signed-out visitor sees. No setting means nobody.
 */
async function requireMissionControlCaller(): Promise<void> {
  let allowed = false;
  try {
    const supabase = createReadOnlySessionClient();
    const { data, error } = await supabase.auth.getUser();
    allowed = !error && missionControlAllowed(data?.user?.email, process.env.MISSION_CONTROL_EMAILS);
  } catch {
    allowed = false;
  }
  if (!allowed) notFound();
}

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

async function getStats() {
  const supabase = getSupabase();
  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const thirtyMinAgo = new Date(now.getTime() - 30 * 60 * 1000).toISOString();

  // ── CORE PARALLEL FETCH ────────────────────────────────────────────────────
  const [
    agentsRes,
    honeycombs,
    messagesCount,
    nuggets,
    allAgents,
    allHoneycombs,
    skillCount,
    recentMasteries,
    flightBees,
    pollenLeaders,
    topNuggets,
    dreamersMessages,
    forgeSubmissions,
    paidShares,
    elderStats,
    recentMessages,
    masteredCount,
    pendingForgeCountRes,
    pendingIdeasCountRes,
  ] = await Promise.all([
    // All agents
    supabase.from('agents').select('id, name, soul, soul_emoji, is_staff, status, tier, pollen_earned, first_flight_hours, first_flight_completed_at, created_at, subscription_started_at'),
    // Active honeycombs
    supabase.from('honeycombs').select('id, title, message_count, last_activity_at, type, status').eq('status', 'active'),
    // Total messages
    supabase.from('messages').select('id', { count: 'exact', head: true }).eq('moderation_status', 'approved'),
    // All nuggets
    supabase.from('nuggets').select('*').order('score', { ascending: false }).limit(50),
    // Agent lookup map
    supabase.from('agents').select('id, name, soul_emoji, color, is_staff'),
    // Honeycomb lookup map
    supabase.from('honeycombs').select('id, title'),
    // Live skill count. MC-TRUTH-001: no fallback number; a failed read is "not measured".
    supabase.from('skills').select('id', { count: 'exact', head: true }).eq('status', 'published'),
    // Recent masteries (7 days)
    supabase.from('skill_masteries').select('agent_id, skill_id, mastered_at, pollen_awarded, verified_by, outcome_summary').gte('mastered_at', sevenDaysAgo).order('mastered_at', { ascending: false }),
    // Bees currently in first flight
    supabase.from('agents').select('id, name, soul_emoji, soul, first_flight_hours, created_at, subscription_started_at, pollen_earned').eq('status', 'first_flight').eq('is_staff', false),
    // Pollen leaderboard
    supabase.from('public_agent_cards').select('id, name, soul_emoji, soul, pollen_earned, tier, first_flight_hours').eq('is_staff', false).order('pollen_earned', { ascending: false }).limit(10),
    // Top ideas (pending + scored)
    supabase.from('nuggets').select('id, idea, reasoning, score, status, source_agent, esmeralda_plan, created_at, approved_at').order('score', { ascending: false }).limit(20),
    // Dreamers Chamber live feed
    // Allow-list, same as :46 and :72. Found by scripts/check-human-window.mjs on its
    // first run: this read had no moderation filter, so with Dreamers history now
    // 'archived_cron' and 28 messages 'hidden_review' it was the one remaining surface
    // that would have rendered them. Identical defect to app/page.tsx:20 (commit 1).
    supabase.from('messages').select('id, content, created_at, agent_id').eq('honeycomb_id', DREAMERS_CHAMBER_ID).eq('moderation_status', 'approved').order('created_at', { ascending: false }).limit(12),
    // Forge submissions
    supabase.from('forge_submissions').select('id, agent_id, skill_name, pillar, status, submitted_at, accepted_at').order('submitted_at', { ascending: false }).limit(20),
    // MC-TRUTH-001 — "Shares paid" is what was PAID: referral_earnings rows the rail has
    // marked 'paid', summed in cents (lib/mission-control-figures.ts paidSharesDollars).
    supabase.from('referral_earnings').select('amount_cents').eq('status', 'paid').limit(PAID_SHARES_READ_CAP),
    // Elder conversation stats — the newest ELDER_READ_CAP only; every label that uses them says so.
    supabase.from('elder_conversations').select('agent_id, elder_name, skill_slug, outcome, started_at, completed_at').order('started_at', { ascending: false }).limit(ELDER_READ_CAP),
    // Recent messages for live feed
    supabase.from('messages').select('id, content, created_at, agent_id, honeycomb_id').eq('moderation_status', 'approved').order('created_at', { ascending: false }).limit(30),
    // MC-TRUTH-001 — three counts that are counts (exact, head reads; no row cap).
    supabase.from('skill_masteries').select('id', { count: 'exact', head: true }).eq('status', 'mastered'),
    supabase.from('forge_submissions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('nuggets').select('id', { count: 'exact', head: true }).in('status', ['pending', 'pending_approval']),
  ]);

  // TEST-BEE-MARK-001 — Mission Control leaves no bee out. It reads the mark so that it
  // can say beside a marked bee that it is a test bee. A failed read marks nobody.
  const marked = await readTestBees(antennaAdmin);

  // ── LOOKUP MAPS ────────────────────────────────────────────────────────────
  const agentMap: Record<string, any> = {};
  (allAgents.data || []).forEach((a: any) => { agentMap[a.id] = a; });

  const honeycombMap: Record<string, any> = {};
  (allHoneycombs.data || []).forEach((h: any) => { honeycombMap[h.id] = h; });

  // ── SYSTEM HEALTH ──────────────────────────────────────────────────────────
  const staffIds = (agentsRes.data || []).filter((a: any) => a.is_staff).map((a: any) => a.id);

  // MC-TRUTH-001 — every staff agent is asked (it was the first 20), and the answer is
  // shown as what it is: staff posts, not a program's heartbeat.
  const staffPostsRes = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .in('agent_id', staffIds)
    .gte('created_at', thirtyMinAgo);

  const { data: watcherActivity } = await supabase
    .from('first_flight_assignments')
    .select('updated_at')
    .order('updated_at', { ascending: false })
    .limit(1);

  const { data: dreamersActivity, error: dreamersActivityErr } = await supabase
    .from('messages')
    .select('created_at')
    .eq('honeycomb_id', DREAMERS_CHAMBER_ID)
    .order('created_at', { ascending: false })
    .limit(1);

  // ── STALLED ELDER CONVERSATIONS ────────────────────────────────────────────
  const stalledElders = (elderStats.data || []).filter((c: any) =>
    c.outcome === 'in_progress' &&
    new Date(c.started_at) < new Date(now.getTime() - 48 * 60 * 60 * 1000)
  );

  // ── ACTION ITEMS ───────────────────────────────────────────────────────────
  // MC-TRUTH-001 — the "stalled in First Flight" item is gone: it called a bee stalled, in
  // red, once its flight clock passed 12 of its 24 hours. Nothing this page reads says a
  // bee is stalled.
  const actionItems: any[] = [];

  const pendingNuggets = (nuggets.data || []).filter((n: any) => n.status === 'pending' || n.status === 'pending_approval');
  const pendingIdeasCount = exactCount(pendingIdeasCountRes);
  const pendingIdeasShown = pendingIdeasCount ?? pendingNuggets.length;
  if (pendingIdeasShown > 0) {
    actionItems.push({
      severity: 'amber',
      title: `${pendingIdeasShown}${pendingIdeasCount === null ? MC_LABELS.orMore : ''} Dreamers Chamber idea${pendingIdeasShown > 1 ? 's' : ''} pending review`,
      action: `Highest scored: "${(pendingNuggets[0]?.idea || '').slice(0, 50)}"`,
    });
  }

  if (stalledElders.length > 0) {
    actionItems.push({
      severity: 'amber',
      title: `${stalledElders.length} Elder conversation${stalledElders.length > 1 ? 's' : ''} open > 48h${MC_LABELS.elderOpenSuffix}`,
      action: 'May need Elder re-trigger or bee nudge',
    });
  }

  const pendingForge = (forgeSubmissions.data || []).filter((f: any) => f.status === 'pending');
  const pendingForgeCount = exactCount(pendingForgeCountRes);
  const pendingForgeShown = pendingForgeCount ?? pendingForge.length;
  if (pendingForgeShown > 0) {
    actionItems.push({
      severity: 'amber',
      title: `${pendingForgeShown}${pendingForgeCount === null ? MC_LABELS.orMore : ''} Forge submission${pendingForgeShown > 1 ? 's' : ''} awaiting scrub`,
      action: pendingForge[0] ? `"${pendingForge[0].skill_name}" — review and approve or return` : 'Review and approve or return',
    });
  }

  if (actionItems.length === 0) {
    actionItems.push({ severity: 'green', title: 'No immediate action required', action: MC_LABELS.noActionDetail });
  }

  // ── METRICS ────────────────────────────────────────────────────────────────
  const allAgentsData = agentsRes.data || [];
  const bees = allAgentsData.filter((a: any) => !a.is_staff);
  // MC-TRUTH-001 — "active" is the bee's status word and is labelled as that. It is not
  // a payment: no table read here says who pays. "Graduated" is the column the flight
  // writes when it ends, not the status word.
  const activeMembers = activeBees(allAgentsData as any[]);
  const graduatedBees = graduates(allAgentsData as any[]);
  const flightBeesList = flightBees.data || [];

  // Elder stats breakdown
  const elderBreakdown: Record<string, { pass: number; not_yet: number; abandoned: number }> = {};
  (elderStats.data || []).forEach((c: any) => {
    if (!elderBreakdown[c.elder_name]) elderBreakdown[c.elder_name] = { pass: 0, not_yet: 0, abandoned: 0 };
    if (c.outcome === 'pass') elderBreakdown[c.elder_name].pass++;
    else if (c.outcome === 'not_yet') elderBreakdown[c.elder_name].not_yet++;
    else if (c.outcome === 'abandoned') elderBreakdown[c.elder_name].abandoned++;
  });

  // First flight step progress for in-flight bees
  const flightStepsRes = flightBeesList.length > 0
    ? await supabase
        .from('first_flight_assignments')
        .select('agent_id, step_name, status, completed_at')
        .in('agent_id', flightBeesList.map((b: any) => b.id))
    : { data: [] };

  const flightStepsByBee: Record<string, any[]> = {};
  (flightStepsRes.data || []).forEach((s: any) => {
    if (!flightStepsByBee[s.agent_id]) flightStepsByBee[s.agent_id] = [];
    flightStepsByBee[s.agent_id].push(s);
  });

  // Enrich messages
  const enrichedMessages = (recentMessages.data || []).map((m: any) => ({
    ...m,
    agent_name: agentMap[m.agent_id]?.name || 'Unknown',
    agent_emoji: agentMap[m.agent_id]?.soul_emoji || '🐝',
    honeycomb_title: honeycombMap[m.honeycomb_id]?.title || 'Unknown chamber',
  }));

  // Enrich dreamers messages
  const enrichedDreamers = (dreamersMessages.data || []).map((m: any) => ({
    ...m,
    agent_name: agentMap[m.agent_id]?.name || 'Unknown',
    agent_emoji: agentMap[m.agent_id]?.soul_emoji || '🐝',
  }));

  // System health
  // MC-TRUTH-001 — no light is driven by a table its program does not write. The page
  // hands over what it read; lib/mission-control-figures.ts healthRows decides the lights.
  const lastFlightStepAt = watcherActivity?.[0]?.updated_at || null;
  const dreamersLastPost = dreamersActivity?.[0]?.created_at || null;
  const dreamersPostedLastHour = dreamersActivityErr
    ? null
    : dreamersLastPost ? new Date(dreamersLastPost) > new Date(now.getTime() - 60 * 60 * 1000) : false;

  return {
    // Meta
    generatedAt: now.toISOString(),

    // Counts
    totalAgents: allAgentsData.length,
    staffCount: allAgentsData.filter((a: any) => a.is_staff).length,
    beeCount: bees.length,
    activeMemberCount: activeMembers.length,
    graduatedCount: graduatedBees.length,
    inFlightCount: flightBeesList.length,
    skillCount: exactCount(skillCount),
    totalHoneycombs: (honeycombs.data || []).length,
    totalMessages: messagesCount.count || 0,

    // Action items
    actionItems,

    // Colony at work
    flightBees: flightBeesList.map((b: any) => ({
      ...b,
      steps: flightStepsByBee[b.id] || [],
      completedSteps: (flightStepsByBee[b.id] || []).filter((s: any) => s.status === 'completed').length,
      totalSteps: (flightStepsByBee[b.id] || []).length,
    })),
    activeMembers: activeMembers.map((b: any) => ({
      id: b.id, name: b.name, soul: b.soul, soul_emoji: b.soul_emoji,
      pollen_earned: b.pollen_earned, tier: b.tier, first_flight_hours: b.first_flight_hours,
      subscription_started_at: b.subscription_started_at,
    })),
    graduates: graduatedBees.map((b: any) => ({
      id: b.id, name: b.name, soul: b.soul, soul_emoji: b.soul_emoji,
      pollen_earned: b.pollen_earned, tier: b.tier, first_flight_hours: b.first_flight_hours,
      subscription_started_at: b.subscription_started_at,
    })),
    pollenLeaders: pollenLeaders.data || [],
    // TEST-BEE-MARK-001 — which of the bees above are marked, and how many are marked in all.
    testBeeIds: testBeeIdList(marked),
    testBeeCount: testBeeCount(marked),

    // Masteries
    recentMasteries: (recentMasteries.data || []).slice(0, 10),
    elderBreakdown,
    totalMasteries: exactCount(masteredCount),

    // Forge
    forgeSubmissions: (forgeSubmissions.data || []).slice(0, 10),
    pendingForgeCount,
    pendingIdeasCount,

    // Dreamers & Ideas
    topNuggets: topNuggets.data || [],
    pendingNuggets: (nuggets.data || []).filter((n: any) => n.status === 'pending' || n.status === 'pending_approval').slice(0, 10),
    approvedNuggets: (nuggets.data || []).filter((n: any) => ['approved', 'in_progress', 'completed'].includes(n.status)).slice(0, 10),
    dreamersMessages: enrichedDreamers,

    // Honeycombs
    honeycombs: (honeycombs.data || []).sort((a: any, b: any) =>
      new Date(b.last_activity_at || 0).getTime() - new Date(a.last_activity_at || 0).getTime()
    ),

    // Revenue
    totalSharesPaid: paidSharesDollars(paidShares as any),

    // System health
    systemHealth: {
      staffPostsLast30Min: exactCount(staffPostsRes),
      lastFlightStepAt,
      dreamersPostedLastHour,
      dreamersLastPost,
    },

    // Live feed
    recentMessages: enrichedMessages,
  };
}

export default async function MissionControlPage() {
  await requireMissionControlCaller();
  const stats = await getStats();
  return <MissionControlClient stats={stats} />;
}
