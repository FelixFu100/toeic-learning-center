// Supabase Edge Function: daily-scheduler
// Triggered by pg_cron or GitHub Actions at 08:00 and 20:30 Asia/Taipei
// Required Secrets in Supabase Edge Function settings:
// - SUPABASE_URL
// - SUPABASE_SERVICE_ROLE_KEY
// - VAPID_PUBLIC_KEY
// - VAPID_PRIVATE_KEY
// - VAPID_SUBJECT (e.g. mailto:you@example.com)
// - CRON_SECRET (Bearer token to protect this endpoint)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import webpush from 'npm:web-push@3.6.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function getTaipeiDate(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date()); // YYYY-MM-DD
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const cronSecret = Deno.env.get('CRON_SECRET');
  const authHeader = req.headers.get('Authorization');
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const url = new URL(req.url);
  const slot = url.searchParams.get('slot') ?? 'morning'; // 'morning' (08:00) | 'evening' (20:30)
  const todayTaipei = getTaipeiDate();

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY');
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY');
  const vapidSubject = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@toeic-learning-center.local';

  if (vapidPublic && vapidPrivate) {
    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
  }

  const { data: settingsList, error: settingsError } = await supabase
    .from('user_settings')
    .select('user_id, daily_new_words_target, morning_notify_enabled, evening_notify_enabled');

  if (settingsError) {
    return new Response(JSON.stringify({ error: settingsError.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const results = {
    date: todayTaipei,
    slot,
    assignmentsCreated: 0,
    notificationsSent: 0,
    skippedCompleted: 0,
  };

  for (const setting of settingsList ?? []) {
    // Step 1: Ensure today's daily assignment exists (idempotent RPC)
    const { data: assignment } = await supabase.rpc('assign_daily_vocabulary', {
      p_user_id: setting.user_id,
      p_date: todayTaipei,
    });

    if (slot === 'morning') {
      results.assignmentsCreated += 1;
      if (!setting.morning_notify_enabled) continue;
    } else if (slot === 'evening') {
      if (!setting.evening_notify_enabled) continue;
      // Check if today's new words AND due reviews are already completed
      const totalNew = assignment?.vocabulary_ids?.length ?? 0;
      const doneNew = assignment?.completed_vocabulary_ids?.length ?? 0;
      const { count: dueCount } = await supabase
        .from('user_vocabulary_progress')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', setting.user_id)
        .lte('due_at', new Date().toISOString())
        .not('first_learned_at', 'is', null);

      if (doneNew >= totalNew && (dueCount ?? 0) === 0) {
        // Task completed -> cancel evening reminder
        results.skippedCompleted += 1;
        continue;
      }
    }

    if (!vapidPublic || !vapidPrivate) continue;

    const { data: subs } = await supabase
      .from('notification_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', setting.user_id)
      .eq('is_active', true);

    const payload = JSON.stringify(
      slot === 'morning'
        ? {
            title: 'TOEIC 學習中心 · 早安學習提醒',
            body: `今日 ${assignment?.vocabulary_ids?.length ?? setting.daily_new_words_target} 個新單字已準備完成，開始今天的學習吧！`,
            url: '/?view=flashcards',
            tag: `morning-${todayTaipei}`,
          }
        : {
            title: 'TOEIC 學習中心 · 晚間複習提醒',
            body: '今日尚有未完成的新單字或到期複習任務，花 10 分鐘完成今日目標！',
            url: '/?view=today',
            tag: `evening-${todayTaipei}`,
          },
    );

    for (const sub of subs ?? []) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload,
        );
        results.notificationsSent += 1;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await supabase
            .from('notification_subscriptions')
            .update({ is_active: false, updated_at: new Date().toISOString() })
            .eq('id', sub.id);
        }
      }
    }
  }

  return new Response(JSON.stringify(results), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
