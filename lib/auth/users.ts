import { getDb } from "@/lib/db";

export interface UserRecord {
  id: string;
  email: string;
  password_hash: string;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const sql = getDb();
  const [user] = await sql<UserRecord[]>`
    select id, email, password_hash from users where email = ${email}
  `;
  return user ?? null;
}

/** Returns the new user, or null if the email is already registered. */
export async function createUser(input: {
  email: string;
  passwordHash: string;
  name?: string;
}): Promise<{ id: string; email: string } | null> {
  const sql = getDb();
  const [user] = await sql<{ id: string; email: string }[]>`
    insert into users (email, password_hash, name)
    values (${input.email}, ${input.passwordHash}, ${input.name ?? null})
    on conflict (email) do nothing
    returning id, email
  `;
  return user ?? null;
}

export async function userExists(id: string): Promise<boolean> {
  const sql = getDb();
  const [row] = await sql<{ exists: boolean }[]>`
    select exists(select 1 from users where id = ${id}::uuid) as exists
  `;
  return row?.exists ?? false;
}
