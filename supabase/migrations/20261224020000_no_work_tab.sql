-- Work times gain a "none" level: the primary account holder can hide the
-- Work tab for someone, such as a teen. With none, they can't add or change
-- jobs or work entries, and don't see when others work (already true of own).

alter table public.members drop constraint members_can_work_times_check;
alter table public.members
  add constraint members_can_work_times_check check (can_work_times in ('none', 'own', 'view'));

drop policy "owner manages jobs" on public.jobs;
create policy "owner reads jobs" on public.jobs
  for select to authenticated using (private.is_self(member_id));
create policy "owner deletes jobs" on public.jobs
  for delete to authenticated using (private.is_self(member_id));
create policy "owner with work access adds jobs" on public.jobs
  for insert to authenticated
  with check (private.is_self(member_id) and private.is_member(household_id) and private.can(household_id, 'work_times', 'own'));
create policy "owner with work access changes jobs" on public.jobs
  for update to authenticated
  using (private.is_self(member_id))
  with check (private.is_self(member_id) and private.can(household_id, 'work_times', 'own'));

drop policy "owner manages work entries" on public.work_entries;
create policy "owner reads work entries" on public.work_entries
  for select to authenticated using (private.is_self(member_id));
create policy "owner deletes work entries" on public.work_entries
  for delete to authenticated using (private.is_self(member_id));
create policy "owner with work access adds work entries" on public.work_entries
  for insert to authenticated
  with check (private.is_self(member_id) and private.can(household_id, 'work_times', 'own'));
create policy "owner with work access changes work entries" on public.work_entries
  for update to authenticated
  using (private.is_self(member_id))
  with check (private.is_self(member_id) and private.can(household_id, 'work_times', 'own'));
