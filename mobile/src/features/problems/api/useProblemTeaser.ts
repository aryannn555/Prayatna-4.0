import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface ProblemTeaserData {
  isLocked: boolean;
  revealAt: string | null;
  count: number;
}

export const PROBLEM_TEASER_QUERY_KEY = ['problem_statements_teaser'] as const;

export async function fetchProblemTeaser(): Promise<ProblemTeaserData> {
  const { data, error } = await supabase
    .from('problem_statements')
    .select('reveal_at, is_published')
    .order('reveal_at', { ascending: true })
    .limit(1);

  if (error || !data || data.length === 0) {
    return {
      isLocked: true,
      revealAt: null,
      count: 0,
    };
  }

  const first = data[0];
  const nowMs = Date.now();
  const revealMs = new Date(first.reveal_at).getTime();

  return {
    isLocked: !first.is_published || revealMs > nowMs,
    revealAt: first.reveal_at,
    count: data.length,
  };
}

export function useProblemTeaser() {
  return useQuery({
    queryKey: PROBLEM_TEASER_QUERY_KEY,
    queryFn: fetchProblemTeaser,
    staleTime: 10_000,
  });
}
