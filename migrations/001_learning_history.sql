-- Each lesson is one atomic snapshot. The server replaces it only with a
-- later state whose answers contain the existing answers as an exact prefix.
DO $migration$
BEGIN
  CREATE ROLE mindtrace_history_runtime NOLOGIN;
  GRANT mindtrace_history_runtime TO CURRENT_USER;
  REVOKE ALL ON SCHEMA mindtrace FROM PUBLIC;
  GRANT USAGE ON SCHEMA mindtrace TO mindtrace_history_runtime;

  CREATE TABLE mindtrace.learning_history (
    learner_id text NOT NULL CHECK (learner_id ~ '^[0-9a-f]{64}$'),
    lesson_id uuid NOT NULL,
    started_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    mode text NOT NULL CHECK (mode IN ('sample', 'live')),
    stage text NOT NULL CHECK (stage IN ('question', 'remediation', 'complete')),
    knowledge_map jsonb NOT NULL CHECK (jsonb_typeof(knowledge_map) = 'object'
      AND jsonb_array_length(knowledge_map->'concepts') BETWEEN 3 AND 7),
    results jsonb NOT NULL CHECK (jsonb_typeof(results) = 'array'
      AND jsonb_array_length(results) BETWEEN 0 AND 12),
    progress jsonb NOT NULL CHECK (jsonb_typeof(progress) = 'object'
      AND (progress->>'answered')::int = jsonb_array_length(results)
      AND (progress->>'total')::int = jsonb_array_length(knowledge_map->'concepts')
      AND (progress->>'mastered')::int BETWEEN 0 AND (progress->>'total')::int),
    suspected_gap_id text,
    PRIMARY KEY (learner_id, lesson_id)
  );
  CREATE INDEX recent_learning ON mindtrace.learning_history (learner_id, updated_at DESC, lesson_id);
  ALTER TABLE mindtrace.learning_history ENABLE ROW LEVEL SECURITY;
  ALTER TABLE mindtrace.learning_history FORCE ROW LEVEL SECURITY;
  CREATE POLICY own_lessons ON mindtrace.learning_history TO mindtrace_history_runtime
    USING (learner_id = current_setting('mindtrace.learner', true))
    WITH CHECK (learner_id = current_setting('mindtrace.learner', true));
  REVOKE ALL ON mindtrace.learning_history FROM PUBLIC;
  GRANT SELECT, INSERT, UPDATE, DELETE ON mindtrace.learning_history TO mindtrace_history_runtime;
END
$migration$;
