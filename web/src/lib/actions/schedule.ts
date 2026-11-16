'use server';

import { supabaseAdmin, verifyAdminCaller } from '@/lib/supabaseAdmin';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { Database } from '@/types/database';

const EventSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters'),
  location: z.string().optional().nullable(),
  day: z.coerce.number().int().min(1),
  startsAt: z.string().min(1, 'Start time is required'),
  endsAt: z.string().min(1, 'End time is required'),
  kind: z.enum([
    'checkin',
    'ceremony',
    'hacking',
    'break',
    'mentor',
    'judging',
    'other',
  ]),
});

export async function getEvents() {
  await verifyAdminCaller();

  const { data: events, error } = await supabaseAdmin
    .from('events')
    .select('*')
    .order('day', { ascending: true })
    .order('starts_at', { ascending: true });

  if (error) throw error;
  return events ?? [];
}

export async function createEvent(formData: {
  title: string;
  location?: string | null;
  day: number;
  startsAt: string;
  endsAt: string;
  kind: 'checkin' | 'ceremony' | 'hacking' | 'break' | 'mentor' | 'judging' | 'other';
}) {
  await verifyAdminCaller();
  const validated = EventSchema.parse(formData);

  const { data, error } = await supabaseAdmin
    .from('events')
    .insert({
      title: validated.title.trim(),
      location: validated.location?.trim() || null,
      day: validated.day,
      starts_at: new Date(validated.startsAt).toISOString(),
      ends_at: new Date(validated.endsAt).toISOString(),
      kind: validated.kind,
    })
    .select()
    .single();

  if (error) throw error;

  revalidatePath('/admin/schedule');
  revalidatePath('/admin');
  return { success: true, event: data };
}

export async function updateEvent(
  eventId: string,
  formData: {
    title?: string;
    location?: string | null;
    day?: number;
    startsAt?: string;
    endsAt?: string;
    kind?: 'checkin' | 'ceremony' | 'hacking' | 'break' | 'mentor' | 'judging' | 'other';
  }
) {
  await verifyAdminCaller();

  const updateData: Database['public']['Tables']['events']['Update'] = {};
  if (formData.title) updateData.title = formData.title.trim();
  if (formData.location !== undefined) updateData.location = formData.location?.trim() || null;
  if (formData.day !== undefined) updateData.day = formData.day;
  if (formData.startsAt) updateData.starts_at = new Date(formData.startsAt).toISOString();
  if (formData.endsAt) updateData.ends_at = new Date(formData.endsAt).toISOString();
  if (formData.kind) updateData.kind = formData.kind;

  // Modifying starts_at, ends_at, or location triggers DB trigger to notify participants
  const { error } = await supabaseAdmin
    .from('events')
    .update(updateData)
    .eq('id', eventId);

  if (error) throw error;

  revalidatePath('/admin/schedule');
  return { success: true };
}

export async function deleteEvent(eventId: string) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin.from('events').delete().eq('id', eventId);
  if (error) throw error;

  revalidatePath('/admin/schedule');
  return { success: true };
}
