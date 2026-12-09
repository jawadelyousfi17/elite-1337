-- Recognition assigned by admins to individual 42 logins.
create table if not exists custom_badges (
  login text not null,
  badge_key text not null,
  label text not null,
  icon text not null,
  color text not null,
  assigned_by text not null,
  primary key (login, badge_key)
);
