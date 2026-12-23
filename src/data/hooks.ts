import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';

import { useRepo } from './RepoProvider';
import type { MemberPatch, NewDependent, NewHousehold } from './types';

export const keys = {
  myHousehold: (userId: string | undefined) => ['my-household', userId] as const,
  members: (householdId: string | undefined) => ['members', householdId] as const,
};

/** The signed-in person's household and their own member row, or null if they have none yet. */
export function useMyHousehold() {
  const repo = useRepo();
  const { session, sampleMode, ready } = useAuth();
  const userId = sampleMode ? 'sample-user' : session?.user.id;
  return useQuery({
    queryKey: keys.myHousehold(userId),
    queryFn: () => repo.myHousehold(),
    enabled: ready && !!userId,
  });
}

export function useMembers() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useQuery({
    queryKey: keys.members(household?.id),
    queryFn: () => repo.listMembers(household!.id),
    enabled: !!household,
  });
}

function useInvalidateHousehold() {
  const client = useQueryClient();
  return () => Promise.all([
    client.invalidateQueries({ queryKey: ['my-household'] }),
    client.invalidateQueries({ queryKey: ['members'] }),
  ]);
}

export function useCreateHousehold() {
  const repo = useRepo();
  const invalidate = useInvalidateHousehold();
  return useMutation({
    mutationFn: (input: NewHousehold) => repo.createHousehold(input),
    onSuccess: invalidate,
  });
}

export function useJoinHousehold() {
  const repo = useRepo();
  const invalidate = useInvalidateHousehold();
  return useMutation({
    mutationFn: ({ code, displayName }: { code: string; displayName: string }) =>
      repo.joinHousehold(code, displayName),
    onSuccess: invalidate,
  });
}

export function useAddDependent() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const invalidate = useInvalidateHousehold();
  return useMutation({
    mutationFn: (input: NewDependent) => repo.addDependent(household!.id, input),
    onSuccess: invalidate,
  });
}

export function useUpdateMember() {
  const repo = useRepo();
  const invalidate = useInvalidateHousehold();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: MemberPatch }) => repo.updateMember(id, patch),
    onSuccess: invalidate,
  });
}

export function useRemoveMember() {
  const repo = useRepo();
  const invalidate = useInvalidateHousehold();
  return useMutation({
    mutationFn: (id: string) => repo.removeMember(id),
    onSuccess: invalidate,
  });
}

export function useCreateInvite() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useMutation({
    mutationFn: ({ kind, memberId }: { kind: 'adult' | 'teen'; memberId?: string }) =>
      repo.createInvite(household!.id, kind, memberId),
  });
}

/** The message to show for a failed action. */
export function errorText(error: unknown): string | undefined {
  if (!error) return undefined;
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}
