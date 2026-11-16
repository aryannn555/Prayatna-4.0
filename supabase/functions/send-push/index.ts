// Supabase Edge Function: send-push
// Dispatches batch push notifications via the Expo Push API with admin verification,
// rate limiting, dead-token pruning (DeviceNotRegistered), and push_log auditing.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.48.1';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PushPayload {
  title: string;
  body: string;
  audience: string; // 'all' | 'team:<id>' | 'bus:<id>' | 'user:<id>'
  data?: Record<string, unknown>;
}

interface ExpoPushTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: {
    error?: 'DeviceNotRegistered' | 'MessageTooBig' | 'MessageRateExceeded' | string;
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const expoAccessToken = Deno.env.get('EXPO_ACCESS_TOKEN');

    const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // 1. Authenticate and verify admin privileges or service-role caller
    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.replace(/^Bearer\s+/i, '');

    if (!token) {
      return new Response(JSON.stringify({ error: 'Missing authorization token' }), {
        status: 401,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    let callerId: string | null = null;
    let isServiceRole = false;

    // Check if token is the service role key
    if (token === supabaseServiceKey) {
      isServiceRole = true;
    } else {
      const { data: userData, error: userError } = await adminClient.auth.getUser(token);
      if (userError || !userData?.user) {
        return new Response(JSON.stringify({ error: 'Invalid user token' }), {
          status: 401,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      callerId = userData.user.id;
      const role = userData.user.app_metadata?.role;
      if (role !== 'admin') {
        return new Response(JSON.stringify({ error: 'Forbidden: Admin access required' }), {
          status: 403,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      // 2. Rate limiting: max 10 push broadcasts per minute per admin caller
      const oneMinuteAgo = new Date(Date.now() - 60 * 1000).toISOString();
      const { count: recentPushCount } = await adminClient
        .from('push_log')
        .select('*', { count: 'exact', head: true })
        .eq('caller_id', callerId)
        .gte('created_at', oneMinuteAgo);

      if ((recentPushCount ?? 0) >= 10) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded: max 10 pushes per minute' }),
          {
            status: 429,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          }
        );
      }
    }

    // 3. Parse and validate payload
    const body: PushPayload = await req.json();
    const { title, body: messageBody, audience, data = {} } = body;

    if (!title || !messageBody || !audience) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: title, body, audience' }),
        {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    // 4. Fetch target push tokens based on audience
    let targetTokens: { token: string; user_id: string }[] = [];

    if (audience === 'all') {
      const { data: tokens, error } = await adminClient
        .from('push_tokens')
        .select('token, user_id');
      if (error) throw error;
      targetTokens = tokens ?? [];
    } else if (audience.startsWith('user:')) {
      const targetUserId = audience.slice(5);
      const { data: tokens, error } = await adminClient
        .from('push_tokens')
        .select('token, user_id')
        .eq('user_id', targetUserId);
      if (error) throw error;
      targetTokens = tokens ?? [];
    } else if (audience.startsWith('team:')) {
      const teamId = audience.slice(5);
      const { data: members, error: memErr } = await adminClient
        .from('profiles')
        .select('id')
        .eq('team_id', teamId);
      if (memErr) throw memErr;

      const memberIds = (members ?? []).map((m) => m.id);
      if (memberIds.length > 0) {
        const { data: tokens, error: tokErr } = await adminClient
          .from('push_tokens')
          .select('token, user_id')
          .in('user_id', memberIds);
        if (tokErr) throw tokErr;
        targetTokens = tokens ?? [];
      }
    } else if (audience.startsWith('bus:')) {
      const busId = audience.slice(4);
      const { data: passengers, error: busErr } = await adminClient
        .from('profiles')
        .select('id')
        .eq('bus_id', busId);
      if (busErr) throw busErr;

      const passengerIds = (passengers ?? []).map((p) => p.id);
      if (passengerIds.length > 0) {
        const { data: tokens, error: tokErr } = await adminClient
          .from('push_tokens')
          .select('token, user_id')
          .in('user_id', passengerIds);
        if (tokErr) throw tokErr;
        targetTokens = tokens ?? [];
      }
    } else {
      return new Response(
        JSON.stringify({ error: `Invalid audience format: ${audience}` }),
        {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const tokenCount = targetTokens.length;
    let successCount = 0;
    let errorCount = 0;
    const deadTokens: string[] = [];

    // 5. Send in batches of 100 via Expo Push API
    const BATCH_SIZE = 100;
    for (let i = 0; i < targetTokens.length; i += BATCH_SIZE) {
      const batch = targetTokens.slice(i, i + BATCH_SIZE);
      const messages = batch.map((item) => ({
        to: item.token,
        sound: 'default',
        channelId: 'Announcements',
        title,
        body: messageBody,
        data,
      }));

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
      };
      if (expoAccessToken) {
        headers['Authorization'] = `Bearer ${expoAccessToken}`;
      }

      const expoRes = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers,
        body: JSON.stringify(messages),
      });

      if (!expoRes.ok) {
        errorCount += batch.length;
        continue;
      }

      const resJson = await expoRes.json();
      const tickets: ExpoPushTicket[] = resJson.data ?? [];

      for (let j = 0; j < tickets.length; j++) {
        const ticket = tickets[j];
        const sentToken = batch[j].token;

        if (ticket.status === 'ok') {
          successCount++;
        } else {
          errorCount++;
          // Prune dead tokens
          if (ticket.details?.error === 'DeviceNotRegistered') {
            deadTokens.push(sentToken);
          }
        }
      }
    }

    // 6. Delete invalid/unregistered tokens
    if (deadTokens.length > 0) {
      await adminClient.from('push_tokens').delete().in('token', deadTokens);
    }

    // 7. Log delivery results to push_log
    await adminClient.from('push_log').insert({
      caller_id: callerId,
      audience,
      title,
      body: messageBody,
      token_count: tokenCount,
      success_count: successCount,
      error_count: errorCount,
      details: {
        dead_tokens_pruned: deadTokens.length,
        is_service_role: isServiceRole,
      },
    });

    return new Response(
      JSON.stringify({
        success: true,
        tokenCount,
        successCount,
        errorCount,
        deadTokensPruned: deadTokens.length,
      }),
      {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      }
    );
  }
});
