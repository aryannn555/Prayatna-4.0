'use server';

import { supabaseAdmin, verifyAdminCaller } from '@/lib/supabaseAdmin';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { Database } from '@/types/database';

const ProblemSchema = z.object({
  code: z.string().min(1, 'Problem code is required'),
  title: z.string().min(2, 'Title is required'),
  description: z.string().min(5, 'Description is required'),
  track: z.string().optional().nullable(),
  revealAt: z.string().min(1, 'Reveal date-time is required'),
  isPublished: z.boolean().default(false),
});

export async function getProblemStatements() {
  await verifyAdminCaller();

  const { data, error } = await supabaseAdmin
    .from('problem_statements')
    .select('*')
    .order('code', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function createProblemStatement(formData: {
  code: string;
  title: string;
  description: string;
  track?: string | null;
  revealAt: string;
  isPublished?: boolean;
}) {
  await verifyAdminCaller();
  const validated = ProblemSchema.parse(formData);

  const { data, error } = await supabaseAdmin
    .from('problem_statements')
    .insert({
      code: validated.code.trim().toUpperCase(),
      title: validated.title.trim(),
      description: validated.description.trim(),
      track: validated.track?.trim() || null,
      reveal_at: new Date(validated.revealAt).toISOString(),
      is_published: validated.isPublished,
      reveal_notified: false,
    })
    .select()
    .single();

  if (error) throw error;

  revalidatePath('/admin/problems');
  return { success: true, problem: data };
}

export async function updateProblemStatement(
  id: string,
  formData: {
    code?: string;
    title?: string;
    description?: string;
    track?: string | null;
    revealAt?: string;
    isPublished?: boolean;
  }
) {
  await verifyAdminCaller();

  const updateData: Database['public']['Tables']['problem_statements']['Update'] = {};
  if (formData.code) updateData.code = formData.code.trim().toUpperCase();
  if (formData.title) updateData.title = formData.title.trim();
  if (formData.description) updateData.description = formData.description.trim();
  if (formData.track !== undefined) updateData.track = formData.track?.trim() || null;
  if (formData.revealAt) updateData.reveal_at = new Date(formData.revealAt).toISOString();
  if (formData.isPublished !== undefined) updateData.is_published = formData.isPublished;

  const { error } = await supabaseAdmin
    .from('problem_statements')
    .update(updateData)
    .eq('id', id);

  if (error) throw error;

  revalidatePath('/admin/problems');
  return { success: true };
}

export async function deleteProblemStatement(id: string) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin
    .from('problem_statements')
    .delete()
    .eq('id', id);

  if (error) throw error;

  revalidatePath('/admin/problems');
  return { success: true };
}
