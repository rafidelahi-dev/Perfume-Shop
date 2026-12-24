import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { noteWeights, type FinderPerfume } from "@/lib/finder";

const NONE: FinderPerfume[] = [];

export function useFinderData(enabled: boolean) {
  const q = useQuery<FinderPerfume[]>({
    queryKey: ["finder"],
    enabled,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const res = await fetch("/api/finder");
      if (!res.ok) throw new Error("Could not load perfumes");
      return res.json();
    },
  });
  const perfumes = q.data ?? NONE;
  const weights = useMemo(() => noteWeights(perfumes), [perfumes]);
  return { perfumes, weights, ready: !!q.data, failed: q.isError, retry: q.refetch };
}
