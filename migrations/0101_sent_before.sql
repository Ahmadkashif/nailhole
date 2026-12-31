-- When the statement last went out. It stays after a reopening, so what was sent once needs an owner to delete it.
alter table moveout add column last_sent_at text;

-- Sent now: everything in it is locked, so all of it was in the statement.
update moveout set last_sent_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where sent_on is not null;

-- Sent and reopened earlier: only the history knows. Its line holds the charges that were sent. When none of them is left,
-- the name of the home decides, but only if no other move-out has the same name.
update moveout set last_sent_at = (
  select max(a.at) from audit a
  where a.workspace_id = moveout.workspace_id and a.action = 'statement.reopened' and a.at >= moveout.created_at
    and (exists (select 1 from json_each(a.before, '$.sent.lines') l join charge c on c.id = json_extract(l.value, '$.charge.id') where c.moveout_id = moveout.id)
      or (a.subject = moveout.home and not exists (select 1 from moveout o where o.workspace_id = moveout.workspace_id and o.home = moveout.home and o.id <> moveout.id)))
) where sent_on is null;

-- From now on the database sets it each time a statement goes out, so no route can forget it.
create trigger moveout_sent after update of sent_on on moveout when new.sent_on is not null and old.sent_on is null
begin update moveout set last_sent_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
