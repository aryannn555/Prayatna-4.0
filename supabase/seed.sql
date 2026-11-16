-- Supabase Seed Data for Prayatna Companion
-- Idempotent upserts for buses, stops, teams, schedule events, rounds, criteria, problem statements, and announcements

-- 1. Buses & Stops
insert into public.buses (id, name, origin)
values ('b1111111-1111-1111-1111-111111111111', 'Campus Shuttle Route A', 'Bhawarkua Square')
on conflict (id) do update set name = excluded.name, origin = excluded.origin;

insert into public.bus_stops (id, bus_id, seq, name, latitude, longitude, departs_at)
values
  ('b2222222-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 1, 'Bhawarkua Square', 22.6926000, 75.8676000, '07:30:00'),
  ('b2222222-2222-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 2, 'Vijay Nagar Circle', 22.7533000, 75.8937000, '08:00:00'),
  ('b2222222-3333-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 3, 'Radisson Square', 22.7441000, 75.8973000, '08:15:00'),
  ('b2222222-4444-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 4, 'AITR Campus Main Gate', 22.8228000, 75.8452000, '08:45:00')
on conflict (id) do update set
  name = excluded.name,
  seq = excluded.seq,
  departs_at = excluded.departs_at;

-- 2. 6 Sample Teams
insert into public.teams (id, name, room, track)
values
  ('d1111111-1111-1111-1111-111111111111', 'CyberKnight', 'Lab 101', 'AI & Machine Learning'),
  ('d2222222-2222-2222-2222-222222222222', 'CodeCrafters', 'Lab 102', 'Web3 & Blockchain'),
  ('d3333333-3333-3333-3333-333333333333', 'ByteBuilders', 'Lab 103', 'Open Innovation'),
  ('d4444444-4444-4444-4444-444444444444', 'NeuralNinjas', 'Lab 104', 'AI & Machine Learning'),
  ('d5555555-5555-5555-5555-555555555555', 'QuantumQuests', 'Lab 105', 'FinTech'),
  ('d6666666-6666-6666-6666-666666666666', 'PixelPioneers', 'Lab 106', 'Healthcare')
on conflict (id) do update set name = excluded.name, room = excluded.room, track = excluded.track;

-- 3. Schedule Events (Canvas UI matching)
insert into public.events (id, title, location, day, starts_at, ends_at, kind)
values
  -- Day 1
  ('e1111111-0001-0000-0000-000000000001', 'Participant Check-in & ID Kit', 'Main Foyer', 1, (current_date + time '08:30:00')::timestamptz, (current_date + time '09:30:00')::timestamptz, 'checkin'),
  ('e1111111-0002-0000-0000-000000000002', 'Opening Ceremony & Keynote', 'Auditorium', 1, (current_date + time '09:30:00')::timestamptz, (current_date + time '10:30:00')::timestamptz, 'ceremony'),
  ('e1111111-0003-0000-0000-000000000003', 'Hacking Begins & Problem Release', 'Hacking Arena', 1, (current_date + time '11:00:00')::timestamptz, (current_date + time '13:30:00')::timestamptz, 'hacking'),
  ('e1111111-0004-0000-0000-000000000004', 'Lunch Break', 'Campus Cafeteria', 1, (current_date + time '13:30:00')::timestamptz, (current_date + time '14:30:00')::timestamptz, 'break'),
  ('e1111111-0005-0000-0000-000000000005', 'Mentoring Round 1', 'Labs 101 - 106', 1, (current_date + time '15:30:00')::timestamptz, (current_date + time '17:30:00')::timestamptz, 'mentor'),
  ('e1111111-0006-0000-0000-000000000006', 'Dinner & Social Networking', 'Campus Cafeteria', 1, (current_date + time '20:00:00')::timestamptz, (current_date + time '21:00:00')::timestamptz, 'break'),

  -- Day 2
  ('e2222222-0001-0000-0000-000000000001', 'Breakfast & Morning Fuel', 'Campus Cafeteria', 2, (current_date + interval '1 day' + time '08:00:00')::timestamptz, (current_date + interval '1 day' + time '09:00:00')::timestamptz, 'break'),
  ('e2222222-0002-0000-0000-000000000002', 'Final Judging & Project Demos', 'Evaluation Hall', 2, (current_date + interval '1 day' + time '10:00:00')::timestamptz, (current_date + interval '1 day' + time '12:30:00')::timestamptz, 'judging'),
  ('e2222222-0003-0000-0000-000000000003', 'Closing Ceremony & Awards', 'Auditorium', 2, (current_date + interval '1 day' + time '14:00:00')::timestamptz, (current_date + interval '1 day' + time '15:30:00')::timestamptz, 'ceremony')
on conflict (id) do update set
  title = excluded.title,
  starts_at = excluded.starts_at,
  ends_at = excluded.ends_at,
  kind = excluded.kind;

-- 4. Rounds & 5 Criteria (20 points each = 100 max)
insert into public.rounds (id, name, seq, is_published)
values ('f1111111-1111-1111-1111-111111111111', 'Round 1 — Technical & Innovation Review', 1, false)
on conflict (id) do update set name = excluded.name, seq = excluded.seq;

insert into public.criteria (id, round_id, name, max_points, weight, seq)
values
  ('c1111111-1111-1111-1111-111111111111', 'f1111111-1111-1111-1111-111111111111', 'Innovation & Originality', 20, 1, 1),
  ('c2222222-2222-1111-1111-111111111111', 'f1111111-1111-1111-1111-111111111111', 'Technical Architecture & Complexity', 20, 1, 2),
  ('c3333333-3333-1111-1111-111111111111', 'f1111111-1111-1111-1111-111111111111', 'UI/UX Polish & Usability', 20, 1, 3),
  ('c4444444-4444-1111-1111-111111111111', 'f1111111-1111-1111-1111-111111111111', 'Execution & Completeness', 20, 1, 4),
  ('c5555555-5555-1111-1111-111111111111', 'f1111111-1111-1111-1111-111111111111', 'Presentation & Demonstration', 20, 1, 5)
on conflict (id) do update set
  name = excluded.name,
  max_points = excluded.max_points,
  weight = excluded.weight,
  seq = excluded.seq;

-- 5. 3 Problem Statements (reveal_at set to tomorrow at 11:00 AM)
insert into public.problem_statements (id, code, title, description, track, reveal_at, is_published)
values
  (
    'e0000001-1111-1111-1111-111111111111',
    'PRB-01',
    'Decentralized Campus Identity & Attendance',
    'Build a verifiable credential system using decentralized identifiers (DIDs) allowing students to verify event presence and exam eligibility cryptographically without centralized database bottlenecks.',
    'Web3 & Security',
    (current_date + interval '1 day' + time '11:00:00')::timestamptz,
    true
  ),
  (
    'e0000002-2222-2222-2222-222222222222',
    'PRB-02',
    'AI Autonomous Clinical Triage for Rural Primary Centers',
    'Develop an edge-capable AI audio-visual triage assistant that analyzes vernacular patient speech and symptoms to recommend prioritization to health officers during rural internet outages.',
    'AI & Healthcare',
    (current_date + interval '1 day' + time '11:00:00')::timestamptz,
    true
  ),
  (
    'e0000003-3333-3333-3333-333333333333',
    'PRB-03',
    'High-Density Smart Transit & Dynamic Route Dispatcher',
    'Design an offline-resilient micro-transit telemetry engine that coordinates bus arrival times, passenger counts, and dynamic stops to minimize waiting times during citywide events.',
    'Smart Cities & IoT',
    (current_date + interval '1 day' + time '11:00:00')::timestamptz,
    true
  )
on conflict (id) do update set
  code = excluded.code,
  title = excluded.title,
  description = excluded.description,
  reveal_at = excluded.reveal_at,
  is_published = excluded.is_published;

-- 6. Pinned Announcement
insert into public.announcements (id, title, body, pinned)
values (
  'a9999999-9999-9999-9999-999999999999',
  'Welcome to Prayatna 4.0 Hackathon!',
  'Welcome all participants! Make sure to verify your team details in the Home tab and check your assigned hacking lab.',
  true
)
on conflict (id) do update set title = excluded.title, body = excluded.body, pinned = excluded.pinned;
