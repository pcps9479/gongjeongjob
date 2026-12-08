create policy comments_write on public.community_comments for all to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);
create policy market_select on public.market_items for select using (true);
create policy market_write on public.market_items for all to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);
create policy calendar_select on public.calendar_entries for select to authenticated using (auth.uid() = user_id);
create policy calendar_write on public.calendar_entries for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy reports_insert on public.reports for insert to authenticated with check (auth.uid() = reporter_id);
create policy reports_select on public.reports for select to authenticated using (auth.uid() = reporter_id);
create policy blocks_select on public.blocks for select to authenticated using (auth.uid() = blocker_id);
create policy blocks_write on public.blocks for all to authenticated using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);