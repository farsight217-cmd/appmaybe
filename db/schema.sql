-- NYC hide and seek: rooms, timers and the hider's deck.
-- Phones never touch the tables. They call hs_create, hs_join, hs_peek, hs_state and hs_do,
-- and each side only gets back what it is allowed to see.
create table public.hs_games(
  code text primary key, v int not null default 1,
  s jsonb not null, ops text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.hs_players(
  token uuid primary key default gen_random_uuid(), id bigint generated always as identity,
  code text not null references public.hs_games(code) on delete cascade,
  name text not null, team text check (team in('hide','seek')),
  lat float8, lon float8, pin_at timestamptz, seen timestamptz not null default now());
create index hs_players_code on public.hs_players(code);
alter table public.hs_games enable row level security;
alter table public.hs_players enable row level security;
revoke all on public.hs_games, public.hs_players from public, anon, authenticated;

create function public.hs_now() returns bigint language sql volatile set search_path='' as
$$ select (extract(epoch from clock_timestamp())*1000)::bigint $$;

create function public.hs_miles(a float8,b float8,c float8,d float8) returns float8 language sql immutable set search_path='' as
$$ select 3958.8*2*asin(sqrt(least(1,power(sin(radians(c-a)/2),2)+cos(radians(a))*cos(radians(c))*power(sin(radians(d-b)/2),2)))) $$;

create function public.hs_fresh(rounds jsonb, area text, mins int) returns jsonb language sql stable set search_path='' as
$$ select jsonb_build_object('phase','lobby','area',area,'mins',mins,'rounds',rounds,'deck','[]'::jsonb,'gone','[]'::jsonb,'hand','[]'::jsonb,
  'draw',null,'home',null,'bonus',0,'last',null,'double',false,'curses','[]'::jsonb,'asks','[]'::jsonb,'marks','{}'::jsonb,
  'notice',null,'paused',0,'pause_at',null,'zone_at',null,'zone_by',null,'claim',null,'spot',null) $$;

create function public.hs_clean(t text, n int) returns text language sql immutable set search_path='' as
$$ select left(trim(regexp_replace(coalesce(t,''),'[[:cntrl:]<>]','','g')),n) $$;

create function public.hs_create(p_name text) returns jsonb language plpgsql security definer set search_path='' as $$
declare c text; t uuid; abc text:='ABCDEFGHJKMNPQRSTUVWXYZ';
begin
  if public.hs_clean(p_name,20)='' then raise exception 'Type a name first'; end if;
  delete from public.hs_games where updated_at<now()-interval '3 days';
  loop
    select string_agg(substr(abc,1+floor(random()*23)::int,1),'') into c from generate_series(1,5);
    begin insert into public.hs_games(code,s) values(c,public.hs_fresh('[]','city',45)); exit;
    exception when unique_violation then null; end;
  end loop;
  insert into public.hs_players(code,name) values(c,public.hs_clean(p_name,20)) returning token into t;
  return jsonb_build_object('code',c,'token',t);
end $$;

create function public.hs_join(p_code text, p_name text) returns jsonb language plpgsql security definer set search_path='' as $$
declare c text:=upper(trim(p_code)); t uuid;
begin
  if public.hs_clean(p_name,20)='' then raise exception 'Type a name first'; end if;
  perform 1 from public.hs_games where code=c for update;
  if not found then raise exception 'No game with that code'; end if;
  if (select count(*) from public.hs_players where code=c)>=60 then raise exception 'That game is full'; end if;
  insert into public.hs_players(code,name) values(c,public.hs_clean(p_name,20)) returning token into t;
  update public.hs_games set v=v+1 where code=c;
  return jsonb_build_object('code',c,'token',t);
end $$;

-- What one player may see.
create function public.hs_view(g public.hs_games, me public.hs_players) returns jsonb language plpgsql stable set search_path='' as $$
declare s jsonb:=g.s; o jsonb; over boolean:=s->>'phase'='over';
begin
  o:=jsonb_build_object('phase',s->'phase','area',s->'area','mins',s->'mins','rounds',s->'rounds','hide_until',s->'hide_until',
    'seek_at',s->'seek_at','end_at',s->'end_at','paused',s->'paused','pause_at',s->'pause_at','claim',s->'claim','notice',s->'notice');
  if me.team='hide' then
    o:=o||jsonb_build_object('hand',s->'hand','draw',s->'draw','home',s->'home','bonus',s->'bonus','last',s->'last','double',s->'double',
      'left',jsonb_array_length(s->'deck'),'curses',s->'curses','zone_at',s->'zone_at','zone_by',s->'zone_by','spot',s->'spot');
  else
    o:=o||jsonb_build_object('asks',s->'asks','marks',s->'marks',
      'curses',(select coalesce(jsonb_agg(case when over then c else c-'secret' end order by n),'[]') from jsonb_array_elements(s->'curses') with ordinality x(c,n)));
  end if;
  if over then o:=o||jsonb_build_object('home',s->'home','bonus',s->'bonus'); end if;
  return o;
end $$;

create function public.hs_state(p_token uuid, p_v int) returns jsonb language plpgsql security definer set search_path='' as $$
declare me public.hs_players; g public.hs_games;
begin
  select * into me from public.hs_players where token=p_token;
  if not found then return jsonb_build_object('gone',true); end if;
  if me.seen<now()-interval '20 seconds' then update public.hs_players set seen=now() where token=p_token; end if;
  select * into g from public.hs_games where code=me.code;
  return jsonb_build_object('v',g.v,'now',public.hs_now(),'code',g.code,'me',me.id,'team',me.team,
    's',case when g.v=p_v then null else public.hs_view(g,me) end,
    'players',(select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'team',p.team,
        'pin',case when p.team='seek' and p.pin_at is not null and me.team is not null
          then jsonb_build_array(p.lat,p.lon,(extract(epoch from p.pin_at)*1000)::bigint) end) order by p.id)
      from public.hs_players p where p.code=me.code));
end $$;

-- Take cards out of the hand and put them on the used pile.
create function public.hs_toss(s jsonb, ids jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare n int; k int;
begin
  ids:=coalesce(ids,'[]'); 
  select count(distinct x) into n from jsonb_array_elements_text(ids) x;
  select count(*) into k from jsonb_array_elements(s->'hand') h where ids ? (h->>'id');
  if n<>k then raise exception 'That card is not in your hand anymore'; end if;
  return s||jsonb_build_object(
    'gone',(s->'gone')||(select coalesce(jsonb_agg(h->'c'),'[]') from jsonb_array_elements(s->'hand') h where ids ? (h->>'id')),
    'hand',(select coalesce(jsonb_agg(h order by n2),'[]') from jsonb_array_elements(s->'hand') with ordinality x(h,n2) where not ids ? (h->>'id')));
end $$;

create function public.hs_deal(s jsonb, n int, keep int, label text) returns jsonb language plpgsql volatile set search_path='' as $$
declare d jsonb:=s->'deck'; got jsonb; have int;
begin
  if s->'draw'<>'null'::jsonb then raise exception 'Finish the draw you already have'; end if;
  if jsonb_array_length(d)<n then
    d:=d||(select coalesce(jsonb_agg(x order by random()),'[]') from jsonb_array_elements(s->'gone') x);
    s:=s||'{"gone":[]}';
  end if;
  have:=least(n,jsonb_array_length(d));
  if have=0 then raise exception 'The deck is empty'; end if;
  select jsonb_agg(jsonb_build_object('id',left(gen_random_uuid()::text,8),'c',d->i)) into got from generate_series(0,have-1) i;
  return s||jsonb_build_object('deck',(select coalesce(jsonb_agg(x order by k),'[]') from jsonb_array_elements(d) with ordinality y(x,k) where k>have),
    'draw',jsonb_build_object('cards',got,'keep',least(keep,have),'label',left(coalesce(label,''),120)));
end $$;

create function public.hs_do(p_token uuid, p_op text, p_act text, p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me public.hs_players; g public.hs_games; s jsonb; t bigint:=public.hs_now(); ph text; c jsonb; i int; k int; x jsonb; h jsonb; txt text; near boolean; bon int; ns jsonb;
begin
  if length(p::text)>6000 then raise exception 'Too much data'; end if;
  select * into me from public.hs_players where token=p_token;
  if not found then raise exception 'You are not in this game anymore'; end if;
  select * into g from public.hs_games where code=me.code for update;
  if p_op=any(g.ops) then return public.hs_state(p_token,-1); end if;
  s:=g.s; ph:=s->>'phase';

  if p_act='pin' then
    if me.team='seek' then
      update public.hs_players set lat=(p->>'lat')::float8,lon=(p->>'lon')::float8,pin_at=now() where token=p_token;
      -- Tell only the hiders when a seeker is inside their zone.
      if ph='seek' and s->'home'<>'null'::jsonb then
        select bool_or(public.hs_miles(q.lat,q.lon,(s#>>'{home,lat}')::float8,(s#>>'{home,lon}')::float8)<=(s#>>'{home,r}')::float8)
          into near from public.hs_players q where q.code=me.code and q.team='seek' and q.pin_at>now()-interval '10 minutes';
        if near and s->'zone_at'='null'::jsonb then s:=s||jsonb_build_object('zone_at',t,'zone_by','pin');
        elsif not coalesce(near,false) and s->>'zone_by'='pin' then s:=s||'{"zone_at":null,"zone_by":null}';
        else return public.hs_state(p_token,(p->>'v')::int); end if;
      else return public.hs_state(p_token,(p->>'v')::int); end if;
    else return public.hs_state(p_token,(p->>'v')::int); end if;
  elsif p_act='nopin' then update public.hs_players set lat=null,lon=null,pin_at=null where token=p_token;
  elsif p_act='leave' then delete from public.hs_players where token=p_token;
  elsif p_act='team' then
    if ph<>'lobby' and me.team is not null then raise exception 'Switch teams between rounds'; end if;
    if ph<>'lobby' and p->>'team'='hide' then raise exception 'This round already started, so you can only join the seekers'; end if;
    update public.hs_players set team=p->>'team',lat=null,lon=null,pin_at=null where token=p_token;
  elsif p_act='setup' then
    if ph<>'lobby' then raise exception 'The round already started'; end if;
    if p ? 'area' and p->>'area' in('city','man') then s:=s||jsonb_build_object('area',p->'area'); end if;
    if p ? 'mins' then s:=s||jsonb_build_object('mins',greatest(1,least(180,(p->>'mins')::int))); end if;
  elsif p_act='start' then
    if ph<>'lobby' then raise exception 'The round already started'; end if;
    if (select count(distinct team) from public.hs_players where code=me.code and team is not null)<2 then raise exception 'You need at least one hider and one seeker'; end if;
    if jsonb_typeof(p->'deck')<>'array' or jsonb_array_length(p->'deck') not between 10 and 200 then raise exception 'Bad deck'; end if;
    s:=s||jsonb_build_object('phase','hide','hide_until',t+(s->>'mins')::bigint*60000,
      'deck',(select jsonb_agg(left(d,40) order by random()) from jsonb_array_elements_text(p->'deck') d));
  elsif p_act='pause' then
    if ph not in('hide','seek') then raise exception 'Nothing to pause'; end if;
    if s->'pause_at'='null'::jsonb then s:=s||jsonb_build_object('pause_at',t); end if;
  elsif p_act='resume' then
    if s->'pause_at'<>'null'::jsonb then
      k:=(t-(s->>'pause_at')::bigint)::int;
      if ph='hide' then s:=s||jsonb_build_object('hide_until',(s->>'hide_until')::bigint+k);
      else s:=s||jsonb_build_object('paused',(s->>'paused')::bigint+k);
        if s->'zone_at'<>'null'::jsonb then s:=s||jsonb_build_object('zone_at',(s->>'zone_at')::bigint+k); end if;
        if s#>'{notice,until}' is not null then s:=jsonb_set(s,'{notice,until}',to_jsonb((s#>>'{notice,until}')::bigint+k)); end if;
      end if;
      s:=s||'{"pause_at":null}';
    end if;
  elsif p_act='seek' then -- the hiders are hidden, or the hiding time ran out
    if ph='hide' then
      if me.team='hide' and s->'home'='null'::jsonb then raise exception 'Pick your home station first'; end if;
      if me.team='seek' and (t<(s->>'hide_until')::bigint or s->'pause_at'<>'null'::jsonb) then raise exception 'The hiders still have time'; end if;
      s:=s||jsonb_build_object('phase','seek','seek_at',least(t,(s->>'hide_until')::bigint));
    end if;
  elsif p_act='next' then
    if ph<>'over' then raise exception 'Finish this round first'; end if;
    s:=public.hs_fresh(s->'rounds',s->>'area',(s->>'mins')::int);
    update public.hs_players set lat=null,lon=null,pin_at=null where code=me.code;

  elsif me.team='hide' and ph in('hide','seek') and p_act in('home','draw','keep','discard','curse','power','zone','confirm','deny','give') then
    if p_act='home' then
      if ph='seek' and s->'home'<>'null'::jsonb then raise exception 'Your home station is locked once the seekers start'; end if;
      s:=s||jsonb_build_object('home',jsonb_build_object('i',(p->>'i')::int,'lat',(p->>'lat')::float8,'lon',(p->>'lon')::float8,'r',(p->>'r')::float8));
    elsif p_act='draw' then
      if ph<>'seek' then raise exception 'You can draw once the seekers start'; end if;
      if jsonb_array_length(s->'hand')>6 then raise exception 'Discard down to 6 cards first'; end if;
      k:=(p->>'keep')::int; i:=(p->>'n')::int;
      if i not between 1 and 6 or k not between 1 and i then raise exception 'Bad draw'; end if;
      if (s->>'double')::boolean then k:=least(i,k+1); s:=s||'{"double":false}'; end if;
      s:=public.hs_deal(s,i,k,p->>'label');
    elsif p_act='keep' then
      if s->'draw'='null'::jsonb then raise exception 'That draw is already done'; end if;
      select count(*) into k from jsonb_array_elements(s#>'{draw,cards}') d where (p->'ids') ? (d->>'id');
      if k<>(s#>>'{draw,keep}')::int then raise exception 'Keep exactly % cards',s#>>'{draw,keep}'; end if;
      for x in select d from jsonb_array_elements(s#>'{draw,cards}') d loop
        if not (p->'ids') ? (x->>'id') then s:=jsonb_set(s,'{gone}',(s->'gone')||jsonb_build_array(x->'c'));
        elsif x->>'c' like 'b:%' then
          bon:=split_part(x->>'c',':',2)::int;
          s:=s||jsonb_build_object('bonus',(s->>'bonus')::int+bon,'last',bon,'gone',(s->'gone')||jsonb_build_array(x->'c'));
        else s:=jsonb_set(s,'{hand}',(s->'hand')||jsonb_build_array(x)); end if;
      end loop;
      s:=s||'{"draw":null}';
    elsif p_act='discard' then s:=public.hs_toss(s,p->'ids');
    elsif p_act='curse' then
      select h2 into h from jsonb_array_elements(s->'hand') h2 where h2->>'id'=p->>'id';
      if h is null or h->>'c' not like 'c:%' then raise exception 'That card is not in your hand anymore'; end if;
      if ph<>'seek' then raise exception 'You can play cards once the seekers start'; end if;
      if s->'zone_at'<>'null'::jsonb then raise exception 'No new curses once a seeker is in your zone'; end if;
      if (p->'pay') ? (p->>'id') then raise exception 'Pay with a different card'; end if;
      s:=public.hs_toss(s,coalesce(p->'pay','[]')||jsonb_build_array(p->>'id'));
      if not coalesce((p->>'miss')::boolean,false) then
        c:=jsonb_build_object('id',h->'id','c',h->'c','at',t,'note',public.hs_clean(p->>'note',160),'secret',public.hs_clean(p->>'secret',60),'st','on');
        s:=jsonb_set(s,'{curses}',(s->'curses')||jsonb_build_array(c));
      end if;
    elsif p_act='power' then
      select h2 into h from jsonb_array_elements(s->'hand') h2 where h2->>'id'=p->>'id';
      txt:=h->>'c';
      if h is null or txt not like 'p:%' then raise exception 'That card is not in your hand anymore'; end if;
      if ph<>'seek' then raise exception 'You can play cards once the seekers start'; end if;
      if txt='p:trade' then
        if p->>'other'=p->>'id' or p->>'other' is null then raise exception 'Pick another card to give up'; end if;
        s:=public.hs_toss(s,jsonb_build_array(p->>'id',p->>'other')); s:=public.hs_deal(s,3,2,'Trade-In');
      elsif txt='p:copy' then
        if p->>'other'='last' then
          if s->'last'='null'::jsonb then raise exception 'You have not drawn a bonus card yet'; end if;
          s:=public.hs_toss(s,jsonb_build_array(p->>'id'))||jsonb_build_object('bonus',(s->>'bonus')::int+(s->>'last')::int);
        else
          select h2 into x from jsonb_array_elements(s->'hand') h2 where h2->>'id'=p->>'other';
          if x is null or x->>'c'='p:copy' then raise exception 'You can’t copy that card'; end if;
          s:=public.hs_toss(s,jsonb_build_array(p->>'id'));
          s:=jsonb_set(s,'{hand}',(s->'hand')||jsonb_build_array(jsonb_build_object('id',left(gen_random_uuid()::text,8),'c',x->'c')));
        end if;
      else
        s:=public.hs_toss(s,jsonb_build_array(p->>'id'));
        if txt='p:pass' then s:=s||jsonb_build_object('notice',jsonb_build_object('k','pass','at',t));
        elsif txt='p:slow' then s:=s||jsonb_build_object('notice',jsonb_build_object('k','slow','at',t,'until',t+600000));
        elsif txt='p:double' then
          if (s->>'double')::boolean then raise exception 'You can’t use two on the same draw'; end if;
          s:=s||'{"double":true}'; end if;
      end if;
    elsif p_act='zone' then
      if (p->>'in')::boolean then s:=s||jsonb_build_object('zone_at',t,'zone_by','hand'); else s:=s||'{"zone_at":null,"zone_by":null}'; end if;
    elsif p_act='deny' then s:=s||'{"claim":null}';
    elsif p_act in('confirm','give') then
      if ph<>'seek' then raise exception 'The seekers have not started yet'; end if;
      if p_act='confirm' and s->'claim'='null'::jsonb then raise exception 'Nobody has tapped Found you'; end if;
      i:=1; k:=((coalesce((s->>'pause_at')::bigint,(s#>>'{claim,at}')::bigint,t)-(s->>'seek_at')::bigint-(s->>'paused')::bigint)/1000)::int;
      s:=s||jsonb_build_object('phase','over','end_at',t,'pause_at',null,'rounds',(s->'rounds')||jsonb_build_array(jsonb_build_object(
        'who',(select string_agg(q.name,', ' order by q.id) from public.hs_players q where q.code=me.code and q.team='hide'),
        'secs',greatest(0,k),'bonus',s->'bonus','home',s#>'{home,i}')));
    end if;

  elsif me.team='seek' and ph='seek' and p_act in('ask','answer','unask','mark','done','quit','guess','found','unfound','seen') then
    if p_act='ask' then
      if jsonb_array_length(s->'asks')>=250 then raise exception 'Too many questions'; end if;
      x:=jsonb_build_object('id',left(p->>'id',12),'q',left(p->>'q',24),'a',p->'a','at',t,'lat',(p->>'lat')::float8,'lon',(p->>'lon')::float8,'x',p->'x');
      s:=jsonb_set(s,'{asks}',(s->'asks')||jsonb_build_array(x));
      if p->'lat' is not null then s:=s||jsonb_build_object('spot',jsonb_build_object('lat',p->'lat','lon',p->'lon','at',t)); end if;
    elsif p_act='answer' then
      s:=jsonb_set(s,'{asks}',(select coalesce(jsonb_agg(case when a->>'id'=p->>'id' then a||jsonb_build_object('a',p->'a','x',coalesce(p->'x',a->'x')) else a end order by n),'[]') from jsonb_array_elements(s->'asks') with ordinality y(a,n)));
    elsif p_act='unask' then
      s:=jsonb_set(s,'{asks}',(select coalesce(jsonb_agg(a order by n),'[]') from jsonb_array_elements(s->'asks') with ordinality y(a,n) where a->>'id'<>p->>'id'));
    elsif p_act='mark' then
      if (p->>'i')::int not between 0 and 999 then raise exception 'Bad station'; end if;
      if p->'m'='null'::jsonb then s:=jsonb_set(s,'{marks}',(s->'marks')-(p->>'i')); else s:=jsonb_set(s,array['marks',(p->>'i')::int::text],to_jsonb((p->>'m')::int)); end if;
    elsif p_act='seen' then s:=s||'{"notice":null}';
    elsif p_act='found' then s:=s||jsonb_build_object('claim',jsonb_build_object('at',t,'who',me.name));
    elsif p_act='unfound' then s:=s||'{"claim":null}';
    else
      select c2,n-1 into c,i from jsonb_array_elements(s->'curses') with ordinality y(c2,n) where c2->>'id'=p->>'id';
      if c is null or c->>'st'<>'on' then raise exception 'That curse is already over'; end if;
      if p_act='quit' then c:=c||'{"st":"quit"}'; s:=s||jsonb_build_object('bonus',(s->>'bonus')::int+20);
      elsif p_act='guess' then
        if c->>'secret'=p->>'item' then c:=c||'{"st":"done"}'; end if;
        c:=c||jsonb_build_object('tried',coalesce(c->'tried','[]')||jsonb_build_array(public.hs_clean(p->>'item',30)));
      else
        c:=c||'{"st":"done"}';
        if c->>'c'='c:compass' and p->'from' is not null and p->'to' is not null then
          c:=c||jsonb_build_object('res',case when public.hs_miles((p#>>'{to,0}')::float8,(p#>>'{to,1}')::float8,(s#>>'{home,lat}')::float8,(s#>>'{home,lon}')::float8)
            <public.hs_miles((p#>>'{from,0}')::float8,(p#>>'{from,1}')::float8,(s#>>'{home,lat}')::float8,(s#>>'{home,lon}')::float8) then 'closer' else 'farther' end);
        end if;
      end if;
      s:=jsonb_set(s,array['curses',i::text],c);
    end if;
  else raise exception 'You can’t do that right now';
  end if;

  ns:=s;
  update public.hs_games set s=ns,v=v+1,ops=(array_append(ops,p_op))[greatest(1,coalesce(array_length(ops,1),0)-38):],updated_at=now() where code=me.code;
  return public.hs_state(p_token,-1);
end $$;

create function public.hs_peek(p_code text) returns boolean language sql security definer stable set search_path='' as
$$ select exists(select 1 from public.hs_games where code=upper(trim(p_code))) $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.hs_create(text), public.hs_join(text,text), public.hs_peek(text), public.hs_state(uuid,int), public.hs_do(uuid,text,text,jsonb) to anon, authenticated;
