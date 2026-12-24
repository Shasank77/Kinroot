-- Rideshare, delivery and freelance work. All three are self-employed work,
-- so the job's kind stays 'client' and the tax estimate treats them that way.
-- Null means an employer or an ordinary client.
alter table public.jobs
  add column work_type text check (work_type in ('rideshare', 'delivery', 'freelance'));
