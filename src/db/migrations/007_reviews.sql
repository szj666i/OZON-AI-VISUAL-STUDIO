-- 007_reviews.sql
-- 图片审核记录（每次审核 append-only）

CREATE TABLE review_decisions (
  id INTEGER PRIMARY KEY,
  output_id INTEGER NOT NULL REFERENCES generation_outputs(id) ON DELETE CASCADE,
  reviewer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  decision TEXT NOT NULL,
  reason TEXT,
  checklist_json TEXT,
  reviewed_at TEXT NOT NULL
) STRICT;

CREATE INDEX idx_review_decisions_output ON review_decisions(output_id, reviewed_at);
