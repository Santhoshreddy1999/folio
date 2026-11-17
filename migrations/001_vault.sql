create table if not exists vaults (
  owner_sub text not null,
  stage text not null default 'production',
  salt text not null,
  hint text not null default '',
  ciphertext text not null,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (owner_sub, stage)
);
