import { supabaseAdmin } from './supabaseAdmin';

export interface PushOptions {
  title: string;
  body: string;
  audience: string; // 'all' | 'team:<id>' | 'bus:<id>' | 'user:<id>'
  data?: Record<string, unknown>;
  callerId?: string | null;
}

interface ExpoPushTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: {
    error?: 'DeviceNotRegistered' | 'MessageTooBig' | 'MessageRateExceeded' | string;
  };
}

export async function sendPushNotification({
  title,
  body,
  audience,
  data = {},
  callerId = null,
}: PushOptions) {
  try {
    let targetTokens: { token: string; user_id: string }[] = [];

    if (audience === 'all') {
      const { data: tokens, error } = await supabaseAdmin
        .from('push_tokens')
        .select('token, user_id');
      if (error) throw error;
      targetTokens = tokens ?? [];
    } else if (audience.startsWith('user:')) {
      const targetUserId = audience.slice(5);
      const { data: tokens, error } = await supabaseAdmin
        .from('push_tokens')
        .select('token, user_id')
        .eq('user_id', targetUserId);
      if (error) throw error;
      targetTokens = tokens ?? [];
    } else if (audience.startsWith('team:')) {
      const teamId = audience.slice(5);
      const { data: members, error: memErr } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('team_id', teamId);
      if (memErr) throw memErr;

      const memberIds = (members ?? []).map((m) => m.id);
      if (memberIds.length > 0) {
        const { data: tokens, error: tokErr } = await supabaseAdmin
          .from('push_tokens')
          .select('token, user_id')
          .in('user_id', memberIds);
        if (tokErr) throw tokErr;
        targetTokens = tokens ?? [];
      }
    } else if (audience.startsWith('bus:')) {
      const busId = audience.slice(4);
      const { data: passengers, error: busErr } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('bus_id', busId);
      if (busErr) throw busErr;

      const passengerIds = (passengers ?? []).map((p) => p.id);
      if (passengerIds.length > 0) {
        const { data: tokens, error: tokErr } = await supabaseAdmin
          .from('push_tokens')
          .select('token, user_id')
          .in('user_id', passengerIds);
        if (tokErr) throw tokErr;
        targetTokens = tokens ?? [];
      }
    }

    const tokenCount = targetTokens.length;
    if (tokenCount === 0) {
      await supabaseAdmin.from('push_log').insert({
        caller_id: callerId,
        audience,
        title,
        body,
        token_count: 0,
        success_count: 0,
        error_count: 0,
        details: { reason: 'No registered push tokens found for audience' },
      });
      return { success: true, tokenCount: 0, successCount: 0, errorCount: 0, deadTokensPruned: 0 };
    }

    let successCount = 0;
    let errorCount = 0;
    const deadTokens: string[] = [];

    const BATCH_SIZE = 100;
    for (let i = 0; i < targetTokens.length; i += BATCH_SIZE) {
      const batch = targetTokens.slice(i, i + BATCH_SIZE);
      const messages = batch.map((item) => ({
        to: item.token,
        sound: 'default',
        channelId: 'Announcements',
        title,
        body,
        priority: 'high',
        data,
      }));

      const expoRes = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Accept-Encoding': 'gzip, deflate',
        },
        body: JSON.stringify(messages),
      });

      if (!expoRes.ok) {
        errorCount += batch.length;
        continue;
      }

      const resJson = await expoRes.json();
      const tickets: ExpoPushTicket[] = Array.isArray(resJson.data) ? resJson.data : [resJson.data];

      for (let j = 0; j < tickets.length; j++) {
        const ticket = tickets[j];
        const sentToken = batch[j]?.token;

        if (ticket?.status === 'ok') {
          successCount++;
        } else {
          errorCount++;
          if (ticket?.details?.error === 'DeviceNotRegistered' && sentToken) {
            deadTokens.push(sentToken);
          }
        }
      }
    }

    if (deadTokens.length > 0) {
      await supabaseAdmin.from('push_tokens').delete().in('token', deadTokens);
    }

    await supabaseAdmin.from('push_log').insert({
      caller_id: callerId,
      audience,
      title,
      body,
      token_count: tokenCount,
      success_count: successCount,
      error_count: errorCount,
      details: {
        dead_tokens_pruned: deadTokens.length,
      },
    });

    return {
      success: true,
      tokenCount,
      successCount,
      errorCount,
      deadTokensPruned: deadTokens.length,
    };
  } catch (err) {
    console.error('Failed to dispatch push notification:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error',
    };
  }
}
