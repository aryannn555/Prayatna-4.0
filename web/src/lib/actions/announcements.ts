'use server';

import { supabaseAdmin, verifyAdminCaller } from '@/lib/supabaseAdmin';
import { sendPushNotification } from '@/lib/pushNotifications';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const AnnouncementSchema = z.object({
  title: z.string().min(2, 'Title is required'),
  body: z.string().min(3, 'Body is required'),
  pinned: z.boolean().default(false),
  notify: z.boolean().default(false),
  busId: z.string().uuid().nullable().optional(),
});

export async function getAnnouncements() {
  await verifyAdminCaller();

  const { data, error } = await supabaseAdmin
    .from('announcements')
    .select(`
      id,
      title,
      body,
      pinned,
      notify,
      bus_id,
      created_at,
      buses (id, name)
    `)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createAnnouncement(formData: {
  title: string;
  body: string;
  pinned?: boolean;
  notify?: boolean;
  busId?: string | null;
}) {
  const admin = await verifyAdminCaller();
  const validated = AnnouncementSchema.parse(formData);

  const { data, error } = await supabaseAdmin
    .from('announcements')
    .insert({
      title: validated.title.trim(),
      body: validated.body.trim(),
      pinned: validated.pinned,
      notify: validated.notify,
      bus_id: validated.busId || null,
      created_by: admin.id,
    })
    .select()
    .single();

  if (error) throw error;

  if (validated.notify) {
    const audience = validated.busId ? `bus:${validated.busId}` : 'all';
    await sendPushNotification({
      title: validated.title.trim(),
      body: validated.body.trim(),
      audience,
      data: {
        type: validated.busId ? 'bus_delay' : 'announcement',
        announcementId: data.id,
      },
      callerId: admin.id,
    });
  }

  revalidatePath('/admin/announcements');
  revalidatePath('/admin');
  return { success: true, announcement: data };
}

export async function deleteAnnouncement(id: string) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin
    .from('announcements')
    .delete()
    .eq('id', id);

  if (error) throw error;

  revalidatePath('/admin/announcements');
  return { success: true };
}
