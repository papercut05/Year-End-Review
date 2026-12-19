import { getDb } from "@/lib/db";

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MINUTES = 15;

function loginSubject(email: string): string {
  return `login:${email}`;
}

export async function isLoginLocked(email: string): Promise<boolean> {
  const sql = getDb();
  const [row] = await sql<{ count: number }[]>`
    select count(*)::int as count
    from usage_events
    where subject = ${loginSubject(email)}
      and kind = 'login_fail'
      and created_at > now() - make_interval(mins => ${LOGIN_WINDOW_MINUTES})
  `;
  return (row?.count ?? 0) >= LOGIN_MAX_FAILURES;
}

export async function recordLoginFailure(email: string): Promise<void> {
  const sql = getDb();
  await sql`
    insert into usage_events (subject, kind) values (${loginSubject(email)}, 'login_fail')
  `;
}

export async function clearLoginFailures(email: string): Promise<void> {
  const sql = getDb();
  await sql`
    delete from usage_events where subject = ${loginSubject(email)} and kind = 'login_fail'
  `;
}
