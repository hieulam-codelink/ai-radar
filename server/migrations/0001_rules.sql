-- Facts can only be added. A correction is a new row.
CREATE TRIGGER snapshots_no_update BEFORE UPDATE ON snapshots BEGIN SELECT RAISE(ABORT, 'snapshots is append-only: add a new row'); END;
--> statement-breakpoint
CREATE TRIGGER snapshots_no_delete BEFORE DELETE ON snapshots BEGIN SELECT RAISE(ABORT, 'snapshots is append-only: add a new row'); END;
--> statement-breakpoint
CREATE TRIGGER scores_no_update BEFORE UPDATE ON scores BEGIN SELECT RAISE(ABORT, 'scores is append-only: add a new row'); END;
--> statement-breakpoint
CREATE TRIGGER scores_no_delete BEFORE DELETE ON scores BEGIN SELECT RAISE(ABORT, 'scores is append-only: add a new row'); END;
--> statement-breakpoint
CREATE TRIGGER runs_no_update BEFORE UPDATE ON runs BEGIN SELECT RAISE(ABORT, 'runs is append-only: add a new row'); END;
--> statement-breakpoint
CREATE TRIGGER runs_no_delete BEFORE DELETE ON runs BEGIN SELECT RAISE(ABORT, 'runs is append-only: add a new row'); END;
--> statement-breakpoint
CREATE TRIGGER prices_no_update BEFORE UPDATE ON prices BEGIN SELECT RAISE(ABORT, 'prices is append-only: add a new row'); END;
--> statement-breakpoint
CREATE TRIGGER prices_no_delete BEFORE DELETE ON prices BEGIN SELECT RAISE(ABORT, 'prices is append-only: add a new row'); END;
--> statement-breakpoint
CREATE TRIGGER verdicts_no_update BEFORE UPDATE ON verdicts BEGIN SELECT RAISE(ABORT, 'verdicts is append-only: add a new row'); END;
--> statement-breakpoint
CREATE TRIGGER verdicts_no_delete BEFORE DELETE ON verdicts BEGIN SELECT RAISE(ABORT, 'verdicts is append-only: add a new row'); END;
--> statement-breakpoint
CREATE TRIGGER events_no_update BEFORE UPDATE ON events BEGIN SELECT RAISE(ABORT, 'events is append-only: add a new row'); END;
--> statement-breakpoint
CREATE TRIGGER events_no_delete BEFORE DELETE ON events BEGIN SELECT RAISE(ABORT, 'events is append-only: add a new row'); END;
--> statement-breakpoint
-- Labels are calculated, never stored. Each independent source counts once, with its best live score.
CREATE VIEW score_labels AS
WITH live AS (
  SELECT s.*, src.kind AS source_kind, coalesce(s.tested_on, s.published_on, s.first_seen) AS dated
  FROM scores s JOIN sources src ON src.id = s.source_id
  WHERE s.copy_of IS NULL AND s.id NOT IN (SELECT replaces FROM scores WHERE replaces IS NOT NULL)
),
per_source AS (
  SELECT model_id, benchmark_id, source_id, max(value) AS value FROM live
  WHERE source_kind = 'independent' GROUP BY model_id, benchmark_id, source_id
),
checked AS (
  SELECT model_id, benchmark_id, count(*) AS n, min(value) AS low, max(value) AS high
  FROM per_source GROUP BY model_id, benchmark_id
)
SELECT l.model_id, m.name AS model, l.benchmark_id, coalesce(c.n, 0) AS independent_sources,
  coalesce(c.low, min(l.value)) AS low, coalesce(c.high, max(l.value)) AS high,
  CASE WHEN c.n IS NULL THEN 'Vendor claim' WHEN c.n = 1 THEN 'Single source'
       WHEN round(c.high - c.low, 1) < 10 THEN 'Agreed' ELSE 'Disputed' END AS label,
  max(l.dated) AS newest, max(l.dated) < date('now', '-90 days') AS old
FROM live l JOIN models m ON m.id = l.model_id LEFT JOIN checked c ON c.model_id = l.model_id AND c.benchmark_id = l.benchmark_id
GROUP BY l.model_id, l.benchmark_id;
