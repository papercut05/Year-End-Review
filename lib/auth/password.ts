import bcrypt from "bcryptjs";

const BCRYPT_COST = 12;

// A valid bcrypt hash of a random string, used so a login for an unknown email
// takes as long as one for a real account (prevents user enumeration by timing).
const DUMMY_HASH =
  "$2b$12$uILxhXLY3p2WtHXIQt4cw.IffOq0HV1hXBYfVn3ar85puirOb//ma";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/** Compares against the real hash, or a dummy one when the user doesn't exist. */
export async function verifyPassword(
  password: string,
  hash: string | null | undefined,
): Promise<boolean> {
  const matches = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  return Boolean(hash) && matches;
}
