-- Maryland: the Treasury rate of a year that isn't in our table yet, by year. rate_percent, one rate for all years, isn't used any more.
alter table moveout add column rates text;
-- Interest a person worked out, where the law asks for some and the app can't.
alter table moveout add column interest_cents integer;
-- The dates a person looked at twice and confirmed. Other dates are asked about again.
alter table moveout add column dates_ok text;
-- Cleaning and "something else": a person said it is more than normal wear, and no repair.
alter table charge add column beyond integer not null default 0;
