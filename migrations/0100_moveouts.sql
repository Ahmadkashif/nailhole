create table moveout (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  home text not null,
  tenant text not null,
  mail_to text not null default '',
  state text not null,
  ended text not null,
  left_on text not null,
  address_on text,
  asked_on text,
  deposit_cents integer not null,
  paid_on text,
  rate_percent real,
  -- Set when the statement goes out: the day, how, and a copy of what was sent.
  sent_on text,
  sent_how text,
  sent text,
  -- What the tenant answered by link.
  answers text,
  answered_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index moveout_workspace on moveout (workspace_id, created_at);

-- One place in the home, photographed at move-in and at move-out.
create table spot (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  moveout_id text not null references moveout(id) on delete cascade,
  room text not null,
  name text not null,
  before_file text,
  after_file text,
  -- What the photo check pointed at, and what a person said about each mark.
  marks text,
  -- How to lay the move-in photo over the move-out photo: nine numbers.
  fit text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index spot_moveout on spot (workspace_id, moveout_id, created_at);

create table charge (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  moveout_id text not null references moveout(id) on delete cascade,
  spot_id text references spot(id) on delete set null,
  kind text not null,
  room text not null default '',
  what text not null,
  verdict text,
  cost_cents integer not null default 0,
  work text not null default 'repair',
  life_months integer,
  age_months integer,
  set_cents integer,
  reason text not null default '',
  receipt_file text,
  notice_given integer not null default 0,
  approved_by text,
  approved_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index charge_moveout on charge (workspace_id, moveout_id, created_at);
