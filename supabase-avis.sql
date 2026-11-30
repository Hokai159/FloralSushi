-- Avis clients et suivi : à exécuter une fois dans Supabase (SQL Editor).
-- Le suivi de commande utilise déjà la colonne "status" de la table orders.

create table if not exists avis (
  id bigint generated always as identity primary key,
  created_at timestamptz default now(),
  nom text not null,
  note int not null check (note between 1 and 5),
  texte text not null,
  photo_url text,
  approuve boolean default false
);
alter table avis enable row level security;

-- Tout le monde voit les avis publiés
create policy "avis : lecture publique" on avis
  for select to anon, authenticated using (approuve = true);

-- Tout le monde peut envoyer un avis, mais il part en attente
create policy "avis : envoi" on avis
  for insert to anon, authenticated with check (approuve = false);

-- Les administrateurs voient, publient et suppriment tous les avis
create policy "avis : lecture admin" on avis
  for select to authenticated using (exists (select 1 from admins where email = auth.jwt() ->> 'email'));
create policy "avis : modération admin" on avis
  for update to authenticated using (exists (select 1 from admins where email = auth.jwt() ->> 'email'));
create policy "avis : suppression admin" on avis
  for delete to authenticated using (exists (select 1 from admins where email = auth.jwt() ->> 'email'));

-- Photos des avis : bucket public "avis-photos"
insert into storage.buckets (id, name, public) values ('avis-photos', 'avis-photos', true)
  on conflict do nothing;
create policy "photos avis : envoi" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'avis-photos');
create policy "photos avis : lecture" on storage.objects
  for select to anon, authenticated using (bucket_id = 'avis-photos');
