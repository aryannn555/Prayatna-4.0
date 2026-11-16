'use server';

import { supabaseAdmin, verifyAdminCaller } from '@/lib/supabaseAdmin';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const BusSchema = z.object({
  name: z.string().min(2, 'Bus name is required'),
  origin: z.string().optional().nullable(),
});

const StopSchema = z.object({
  busId: z.string().uuid(),
  name: z.string().min(2, 'Stop name is required'),
  seq: z.number().int().min(1),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  departsAt: z.string().nullable().optional(),
});

export async function getBusesWithStops() {
  await verifyAdminCaller();

  const { data: buses, error } = await supabaseAdmin
    .from('buses')
    .select(`
      id,
      name,
      origin,
      created_at,
      bus_stops (
        id,
        seq,
        name,
        latitude,
        longitude,
        departs_at
      )
    `)
    .order('name', { ascending: true });

  if (error) throw error;

  return (buses ?? []).map((b) => ({
    id: b.id,
    name: b.name,
    origin: b.origin,
    created_at: b.created_at,
    stops: (b.bus_stops ?? []).sort((x, y) => x.seq - y.seq),
  }));
}

export async function createBus(formData: { name: string; origin?: string | null }) {
  await verifyAdminCaller();
  const validated = BusSchema.parse(formData);

  const { data, error } = await supabaseAdmin
    .from('buses')
    .insert({
      name: validated.name.trim(),
      origin: validated.origin?.trim() || null,
    })
    .select()
    .single();

  if (error) throw error;

  revalidatePath('/admin/bus');
  return { success: true, bus: data };
}

export async function deleteBus(busId: string) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin.from('buses').delete().eq('id', busId);
  if (error) throw error;

  revalidatePath('/admin/bus');
  return { success: true };
}

export async function addBusStop(formData: {
  busId: string;
  name: string;
  seq: number;
  latitude?: number | null;
  longitude?: number | null;
  departsAt?: string | null;
}) {
  await verifyAdminCaller();
  const validated = StopSchema.parse(formData);

  const { data, error } = await supabaseAdmin
    .from('bus_stops')
    .insert({
      bus_id: validated.busId,
      name: validated.name.trim(),
      seq: validated.seq,
      latitude: validated.latitude ?? null,
      longitude: validated.longitude ?? null,
      departs_at: validated.departsAt || null,
    })
    .select()
    .single();

  if (error) throw error;

  revalidatePath('/admin/bus');
  return { success: true, stop: data };
}

export async function updateBusStop(
  stopId: string,
  formData: {
    name?: string;
    latitude?: number | null;
    longitude?: number | null;
    departsAt?: string | null;
    seq?: number;
  }
) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin
    .from('bus_stops')
    .update({
      name: formData.name?.trim(),
      latitude: formData.latitude ?? null,
      longitude: formData.longitude ?? null,
      departs_at: formData.departsAt || null,
      seq: formData.seq,
    })
    .eq('id', stopId);

  if (error) throw error;

  revalidatePath('/admin/bus');
  return { success: true };
}

export async function reorderBusStops(busId: string, orderedStopIds: string[]) {
  await verifyAdminCaller();

  // Update seq for each stop
  const updates = orderedStopIds.map((id, index) =>
    supabaseAdmin
      .from('bus_stops')
      .update({ seq: index + 1 })
      .eq('id', id)
      .eq('bus_id', busId)
  );

  await Promise.all(updates);

  revalidatePath('/admin/bus');
  return { success: true };
}

export async function deleteBusStop(stopId: string) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin.from('bus_stops').delete().eq('id', stopId);
  if (error) throw error;

  revalidatePath('/admin/bus');
  return { success: true };
}
