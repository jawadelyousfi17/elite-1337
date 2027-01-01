create table if not exists inbox_messages (
  id bigint generated always as identity primary key,
  recipient_id text not null,
  recipient_login text not null,
  sender_id text not null,
  sender_login text not null,
  body text not null check (char_length(body) between 1 and 2000),
  sent_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists inbox_recipient on inbox_messages (recipient_id, id desc);
create index if not exists inbox_sender on inbox_messages (sender_id, id desc);

-- Site announcements use '*' as their destination and have one receipt per reader.
create table if not exists inbox_broadcast_reads (
  message_id bigint not null references inbox_messages(id) on delete cascade,
  student_id text not null,
  read_at timestamptz not null default now(),
  primary key (message_id, student_id)
);
