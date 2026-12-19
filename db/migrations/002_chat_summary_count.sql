-- Track how many dropped chat turns have been folded into chat_summaries.summary.
alter table chat_summaries
  add column if not exists summarized_count int not null default 0;
