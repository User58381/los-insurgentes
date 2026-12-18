// SQLite lives in the school's Durable Object. No separate database binding is needed.
const schema = [
  `CREATE TABLE IF NOT EXISTS sala_config (
     name TEXT PRIMARY KEY, value TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS sala_groups (
     group_id TEXT PRIMARY KEY, checked_at INTEGER NOT NULL, good_at INTEGER, member_hashes TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS sala_sessions (
     member_hash TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, player_id TEXT NOT NULL,
     alias TEXT NOT NULL, group_id TEXT NOT NULL, expires_at INTEGER NOT NULL, room TEXT,
     x INTEGER NOT NULL DEFAULT 0, y INTEGER NOT NULL DEFAULT 0, dir TEXT NOT NULL DEFAULT 'down',
     avatar TEXT, greeted_at INTEGER NOT NULL DEFAULT 0, seen_at INTEGER NOT NULL DEFAULT 0,
     joined_at INTEGER, display_name TEXT, character_id TEXT, base_avatar TEXT,
     teacher_revision TEXT, guest_points INTEGER NOT NULL DEFAULT 0
   )`,
  'CREATE INDEX IF NOT EXISTS sala_room_presence ON sala_sessions(room, seen_at)',
  'CREATE INDEX IF NOT EXISTS sala_global_presence ON sala_sessions(seen_at)',
  `CREATE TABLE IF NOT EXISTS sala_progress (
     member_hash TEXT PRIMARY KEY, player_id TEXT NOT NULL, seq INTEGER NOT NULL,
     rev INTEGER NOT NULL, payload TEXT NOT NULL
   ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS sala_gold_2026 (
     member_hash TEXT PRIMARY KEY, group_id TEXT NOT NULL CHECK (group_id IN ('3A','6B')),
     reported_at INTEGER NOT NULL, avatar TEXT NOT NULL CHECK (avatar IN ('boy','girl'))
   ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS sala_pine_2026 (
     member_hash TEXT PRIMARY KEY, design TEXT NOT NULL
   ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS sala_court_tree (
     slot INTEGER PRIMARY KEY CHECK (slot=1), rev INTEGER NOT NULL CHECK (rev>=0),
     pieces TEXT NOT NULL, stamps TEXT NOT NULL
   )`,
  // Una marca por cuenta. No se guardan nombres, horarios ni reproducciones.
  `CREATE TABLE IF NOT EXISTS sala_copa_estreno_2026 (
     member_hash TEXT PRIMARY KEY
   ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS sala_holiday_2026 (
     member_hash TEXT PRIMARY KEY, stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 4095),
     gold INTEGER NOT NULL CHECK (gold IN (0,1)), rev INTEGER NOT NULL,
     player_id TEXT NOT NULL, seq INTEGER NOT NULL
   ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS sala_login_limits (
     bucket TEXT PRIMARY KEY, failures INTEGER NOT NULL, resets_at INTEGER NOT NULL
   )`,
  'CREATE INDEX IF NOT EXISTS sala_limits_expiry ON sala_login_limits(resets_at)',
  `CREATE TABLE IF NOT EXISTS sala_awards (
     member_hash TEXT NOT NULL, event_id TEXT NOT NULL, group_id TEXT NOT NULL,
     reward_key TEXT NOT NULL, once_only INTEGER NOT NULL, points INTEGER NOT NULL CHECK (points > 0),
     earned_at INTEGER NOT NULL, PRIMARY KEY (member_hash, event_id)
   )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS sala_award_once ON sala_awards(member_hash, reward_key) WHERE once_only = 1',
  'CREATE INDEX IF NOT EXISTS sala_award_time ON sala_awards(member_hash, earned_at)',
  `CREATE TABLE IF NOT EXISTS sala_game_scores (
     member_hash TEXT PRIMARY KEY, group_id TEXT NOT NULL, points INTEGER NOT NULL, updated_at INTEGER NOT NULL
   )`,
  `CREATE TRIGGER IF NOT EXISTS sala_accept_award AFTER INSERT ON sala_awards BEGIN
     INSERT INTO sala_game_scores(member_hash, group_id, points, updated_at)
     VALUES (NEW.member_hash, NEW.group_id, NEW.points, NEW.earned_at)
     ON CONFLICT(member_hash) DO UPDATE SET points = points + excluded.points, updated_at = excluded.updated_at;
   END`,
  // A guest can contribute to either group on successive spins. Keep permanent
  // group totals separate from the temporary session and its retry receipts.
  `CREATE TABLE IF NOT EXISTS sala_guest_awards (
     member_hash TEXT NOT NULL, event_id TEXT NOT NULL, group_id TEXT NOT NULL CHECK (group_id IN ('3A','6B')),
     reward_key TEXT NOT NULL, once_only INTEGER NOT NULL, points INTEGER NOT NULL CHECK (points > 0),
     earned_at INTEGER NOT NULL, PRIMARY KEY (member_hash, event_id)
   ) WITHOUT ROWID`,
  'CREATE UNIQUE INDEX IF NOT EXISTS sala_guest_once ON sala_guest_awards(member_hash, reward_key) WHERE once_only = 1',
  'CREATE INDEX IF NOT EXISTS sala_guest_expiry ON sala_guest_awards(earned_at)',
  `CREATE TRIGGER IF NOT EXISTS sala_accept_guest AFTER INSERT ON sala_guest_awards BEGIN
     INSERT INTO sala_game_scores(member_hash, group_id, points, updated_at)
     VALUES ('guests:' || NEW.group_id, NEW.group_id, NEW.points, NEW.earned_at)
     ON CONFLICT(member_hash) DO UPDATE SET points = points + excluded.points,
       updated_at = MAX(updated_at, excluded.updated_at);
     UPDATE sala_sessions SET guest_points = guest_points + NEW.points
       WHERE member_hash = NEW.member_hash AND group_id = 'G';
   END`,
  // Copa v1. Libros separados del marcador y sin disparadores escolares.
  `CREATE TABLE IF NOT EXISTS copa_compras_v1 (
     member_hash TEXT NOT NULL, item TEXT NOT NULL, cost INTEGER NOT NULL CHECK(cost>0),
     bought_at INTEGER NOT NULL, PRIMARY KEY(member_hash,item)
   ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS copa_premios_v1 (
     member_hash TEXT NOT NULL, match_id TEXT NOT NULL, points INTEGER NOT NULL CHECK(points BETWEEN 1 AND 80),
     paid_at INTEGER NOT NULL, PRIMARY KEY(member_hash,match_id)
   ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS copa_ropa_v1 (
     member_hash TEXT PRIMARY KEY, gear TEXT NOT NULL, pet TEXT NOT NULL, gold INTEGER NOT NULL,
     rev INTEGER NOT NULL
   ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS copa_nivel_v1 (
     group_id TEXT PRIMARY KEY CHECK(group_id IN ('3A','6B')), settings TEXT NOT NULL
   ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS sala_ball (
     slot INTEGER PRIMARY KEY CHECK (slot = 1), revision INTEGER NOT NULL, trajectory TEXT NOT NULL,
     goal_at INTEGER NOT NULL, kicker_member TEXT, kicker_group TEXT, kicker_player TEXT,
     last_goal_at INTEGER NOT NULL DEFAULT 0, last_goal_player TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS sala_shared_weather (
     slot INTEGER PRIMARY KEY CHECK (slot = 1), next_check INTEGER NOT NULL, observation TEXT
   )`
];

export function openDatabase(storage) {
  const sql = storage.sql;
  storage.transactionSync(() => {
    for (const statement of schema) sql.exec(statement).toArray();
    const columns = new Set(sql.exec('PRAGMA table_info(sala_sessions)').toArray().map(row => row.name));
    if (!columns.has('character_id')) sql.exec('ALTER TABLE sala_sessions ADD COLUMN character_id TEXT');
    if (!columns.has('base_avatar')) sql.exec('ALTER TABLE sala_sessions ADD COLUMN base_avatar TEXT');
    if (!columns.has('teacher_revision')) sql.exec('ALTER TABLE sala_sessions ADD COLUMN teacher_revision TEXT');
    if (!columns.has('guest_points')) sql.exec('ALTER TABLE sala_sessions ADD COLUMN guest_points INTEGER NOT NULL DEFAULT 0');
  });

  function prepare(statement, params = []) {
    function run() {
      const cursor = sql.exec(statement, ...params);
      // Consume even RETURNING rows before leaving the SQLite transaction.
      const results = cursor.toArray();
      return {success: true, results, meta: {rows_read: cursor.rowsRead, rows_written: cursor.rowsWritten}};
    }
    return {
      bind: (...values) => prepare(statement, values),
      first: () => run().results[0] ?? null,
      run, all: run
    };
  }
  return {
    prepare,
    transaction: callback => storage.transactionSync(callback),
    batch: commands => storage.transactionSync(() => commands.map(command => command.run()))
  };
}
