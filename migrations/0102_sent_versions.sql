-- One row for each statement that was sent and then reopened, with what went out. The files it names stay until an owner deletes it.
create table sent_version (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  moveout_id text not null references moveout(id) on delete cascade,
  sent_on text not null,
  sent_how text not null,
  charges_cents integer,
  refund_cents integer,
  -- Empty when it was reopened before copies were kept, or when an owner deleted the copy.
  sent text,
  answers text,
  answered_at text,
  removed_by text,
  removed_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index sent_version_moveout on sent_version (workspace_id, moveout_id, created_at);

-- Reopened before copies were kept: the history has the day, the sums and the answers, but not the photos.
insert into sent_version (id, workspace_id, moveout_id, sent_on, sent_how, charges_cents, refund_cents, answers, created_at)
select lower(hex(randomblob(16))), a.workspace_id, m.id, json_extract(a.before, '$.on'), json_extract(a.before, '$.how'),
  (select coalesce(sum(json_extract(l.value, '$.cents')), 0) from json_each(a.before, '$.sent.lines') l), json_extract(a.before, '$.sent.refundCents'), json_extract(a.before, '$.answers'), a.at
from audit a join moveout m on m.workspace_id = a.workspace_id and a.at >= m.created_at
where a.action = 'statement.reopened' and json_extract(a.before, '$.on') is not null and json_extract(a.before, '$.how') is not null
  and (exists (select 1 from json_each(a.before, '$.sent.lines') l join charge c on c.id = json_extract(l.value, '$.charge.id') where c.moveout_id = m.id)
    or (a.subject = m.home and not exists (select 1 from moveout o where o.workspace_id = m.workspace_id and o.home = m.home and o.id <> m.id)));

-- Whether a photo can go in the PDF, so a page doesn't open every photo again: 1 or 0, then the size and time of the file that was checked.
alter table file add column pdf_check text;
