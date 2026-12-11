import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../src/sqlite.mjs';
export function testEnv(snapshot=[],options={}) {
  const sqlite = new DatabaseSync(':memory:');
  const storage={
    transactionSync(fn) {
      sqlite.exec('BEGIN');
      try { const out=fn(); sqlite.exec('COMMIT'); return out; }
      catch(err){ sqlite.exec('ROLLBACK'); throw err; }
    },
    sql:{exec(statement,...args){
      const rows=sqlite.prepare(statement).all(...args);
      return {toArray:()=>rows};
    }}
  };
  return {DB:openDatabase(storage),ROSTER_AS_OF:new Date().toISOString(),
    ROSTER_JSON:JSON.stringify(snapshot), ...options};
}
