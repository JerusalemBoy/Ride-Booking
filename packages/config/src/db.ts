import pg from 'pg';
import { env } from './env.ts';
import { log } from './log.ts';

// Every bigint here is a count, an identity or money in minor units, all far below 2^53.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number);
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

export const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 20, statement_timeout: 15_000 });

export type Row = Record<string, any>;
export interface Db {
  query<T extends pg.QueryResultRow = Row>(text: string, values?: unknown[]): Promise<pg.QueryResult<T>>;
}

export const rows = async <T extends Row = Row>(db: Db, sql: string, values: unknown[] = []): Promise<T[]> =>
  (await db.query<T>(sql, values)).rows;
export const one = async <T extends Row = Row>(db: Db, sql: string, values: unknown[] = []): Promise<T | undefined> =>
  (await db.query<T>(sql, values)).rows[0];

export interface Tx extends Db {
  /** Queues work, such as publishing an event, to run only once the transaction has committed. */
  after(work: () => Promise<unknown>): void;
}

/** Runs work in one transaction. `actor` is recorded on any ride status change. */
export async function tx<T>(actor: string, work: (db: Tx) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  const queued: (() => Promise<unknown>)[] = [];
  let result: T;
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('navuka.actor', $1, true)", [actor]);
    result = await work({ query: (text, values) => client.query(text, values), after: (w) => queued.push(w) });
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  for (const w of queued) await w().catch((err: Error) => log.error({ err: err.message }, 'after-commit work failed'));
  return result;
}

export const isUniqueViolation = (err: unknown, constraint?: string): boolean => {
  const e = err as { code?: string; constraint?: string };
  return e?.code === '23505' && (!constraint || e.constraint === constraint);
};
