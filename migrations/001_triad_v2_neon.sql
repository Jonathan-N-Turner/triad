-- Triad v2 relational schema (Postgres 14+ / Neon). Safe to re-run.
-- CHECK constraints mirror engine/schemas.py. Load data with: python -m engine.neon_seed --help

BEGIN;

CREATE SCHEMA IF NOT EXISTS triad_v2;

-- 1. Closed mechanism vocabulary and base weights
CREATE TABLE IF NOT EXISTS triad_v2.mechanisms (
    code              TEXT PRIMARY KEY CHECK (code ~ '^[a-z][a-z0-9_]*$'),
    label             TEXT NOT NULL,
    base_w_o          DOUBLE PRECISION NOT NULL CHECK (base_w_o BETWEEN -1 AND 1),
    base_w_d          DOUBLE PRECISION NOT NULL CHECK (base_w_d BETWEEN -1 AND 1),
    base_w_a          DOUBLE PRECISION NOT NULL CHECK (base_w_a BETWEEN -1 AND 1),
    capacity_role     TEXT NOT NULL CHECK (capacity_role IN ('sovereignty_plus', 'erosion_minus', 'neutral')),
    description       TEXT NOT NULL,
    added_in_version  TEXT NOT NULL
);

-- 2. Worldview lenses, including the Stage 4.5 ratchet parameters
CREATE TABLE IF NOT EXISTS triad_v2.lenses (
    id                   TEXT PRIMARY KEY,
    name                 TEXT NOT NULL,
    description          TEXT NOT NULL,
    prior_orwell         DOUBLE PRECISION NOT NULL CHECK (prior_orwell > 0 AND prior_orwell < 1),
    prior_doom           DOUBLE PRECISION NOT NULL CHECK (prior_doom > 0 AND prior_doom < 1),
    prior_abundance      DOUBLE PRECISION NOT NULL CHECK (prior_abundance > 0 AND prior_abundance < 1),
    prior_stasis         DOUBLE PRECISION NOT NULL CHECK (prior_stasis > 0 AND prior_stasis < 1),
    half_life_years      DOUBLE PRECISION NOT NULL CHECK (half_life_years > 0),
    gated_transfer_beta  DOUBLE PRECISION NOT NULL CHECK (gated_transfer_beta BETWEEN 0 AND 2),
    scale_orwell         DOUBLE PRECISION NOT NULL DEFAULT 1.0 CHECK (scale_orwell > 0 AND scale_orwell <= 3),
    scale_doom           DOUBLE PRECISION NOT NULL DEFAULT 1.0 CHECK (scale_doom > 0 AND scale_doom <= 3),
    scale_abundance      DOUBLE PRECISION NOT NULL DEFAULT 1.0 CHECK (scale_abundance > 0 AND scale_abundance <= 3),
    coupling_matrix      JSONB NOT NULL
        CHECK (coupling_matrix ?& ARRAY['oo', 'od', 'oa', 'do', 'dd', 'da', 'ao', 'ad', 'aa']),
    log_odds_gain        DOUBLE PRECISION NOT NULL DEFAULT 1.15 CHECK (log_odds_gain > 0 AND log_odds_gain <= 5),
    ratchet_enabled      BOOLEAN NOT NULL DEFAULT FALSE,
    c_bar                DOUBLE PRECISION NOT NULL DEFAULT 0.35 CHECK (c_bar BETWEEN 0.05 AND 0.95),
    ratchet_kappa        DOUBLE PRECISION NOT NULL DEFAULT 0.45 CHECK (ratchet_kappa BETWEEN 0 AND 2),
    ratchet_eta          DOUBLE PRECISION NOT NULL DEFAULT 0.65 CHECK (ratchet_eta BETWEEN 0 AND 1),
    ratchet_tau          DOUBLE PRECISION NOT NULL DEFAULT 0.08 CHECK (ratchet_tau > 0 AND ratchet_tau <= 1),
    capacity_k           DOUBLE PRECISION NOT NULL DEFAULT 1.25 CHECK (capacity_k > 0 AND capacity_k <= 10),
    capacity_m0          DOUBLE PRECISION NOT NULL DEFAULT 0.35 CHECK (capacity_m0 BETWEEN -5 AND 5),
    CONSTRAINT priors_sum_one
        CHECK (ABS((prior_orwell + prior_doom + prior_abundance + prior_stasis) - 1.0) < 1e-6)
);

-- 3. Laws, executive actions, releases, bills and actor signals
CREATE TABLE IF NOT EXISTS triad_v2.instruments (
    id                         TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9][a-z0-9_-]+$'),
    event_date                 DATE NOT NULL,
    title                      TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
    tier                       TEXT NOT NULL CHECK (tier IN (
        'enacted_law', 'executive_action', 'technical_release', 'proposed_bill', 'actor_signal')),
    jurisdiction               TEXT NOT NULL CHECK (char_length(jurisdiction) BETWEEN 2 AND 40),
    actors                     TEXT[] NOT NULL CHECK (cardinality(actors) >= 1),
    source_url                 TEXT NOT NULL CHECK (source_url ~ '^https://.+'),
    source_channel             TEXT NOT NULL CHECK (source_channel IN (
        'x_post', 'congress_gov', 'press_release', 'executive_order', 'paper',
        'government_publication', 'organization_publication', 'news_report')),
    date_read                  DATE NOT NULL,
    -- One row per X post. NULL for other channels, and for rows citing a post another row already owns.
    x_status_id                TEXT UNIQUE CHECK (x_status_id ~ '^[0-9]+$'),
    section_or_quote           TEXT NOT NULL CHECK (char_length(section_or_quote) BETWEEN 5 AND 360),
    horizon_years              DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (horizon_years BETWEEN 0 AND 50),
    gating_index               DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (gating_index BETWEEN 0 AND 1),
    delivery_reliability       DOUBLE PRECISION NOT NULL DEFAULT 0.85
        CHECK (delivery_reliability > 0 AND delivery_reliability <= 1),
    effect_scale               DOUBLE PRECISION NOT NULL DEFAULT 1.0 CHECK (effect_scale BETWEEN -1 AND 1),
    status                     TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'superseded', 'vetoed', 'benchmark')),
    superseded_by              TEXT REFERENCES triad_v2.instruments (id) DEFERRABLE INITIALLY DEFERRED,
    target_effective_date      DATE,
    falsifiable_12m_indicator  TEXT NOT NULL CHECK (char_length(falsifiable_12m_indicator) BETWEEN 10 AND 400),
    notes                      TEXT CHECK (char_length(notes) <= 500),
    created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT x_status_matches_source CHECK (
        x_status_id IS NULL
        OR (source_channel = 'x_post' AND source_url ~ ('/status/' || x_status_id || '($|[/?#])')))
);

-- 4. Instrument to mechanism links
CREATE TABLE IF NOT EXISTS triad_v2.instrument_mechanisms (
    instrument_id   TEXT NOT NULL REFERENCES triad_v2.instruments (id) ON DELETE CASCADE,
    mechanism_code  TEXT NOT NULL REFERENCES triad_v2.mechanisms (code),
    PRIMARY KEY (instrument_id, mechanism_code)
);

-- 5. Players (people, companies, governments, coalitions, institutions)
CREATE TABLE IF NOT EXISTS triad_v2.player_profiles (
    id             TEXT PRIMARY KEY,
    display_name   TEXT NOT NULL,
    entity_type    TEXT NOT NULL CHECK (entity_type IN (
        'person', 'lab', 'company', 'government', 'coalition', 'institution')),
    handle_x       TEXT,
    summary        TEXT,
    -- Kept so profiles.json can be rebuilt without loss.
    profile_type   TEXT NOT NULL,
    profile_group  TEXT NOT NULL,
    jurisdiction   TEXT,
    role           TEXT,
    role_source    TEXT CHECK (role_source ~ '^https://.+'),
    lean_estimate  TEXT,
    links          JSONB NOT NULL DEFAULT '{}'::jsonb,
    notes          TEXT
);

-- 6. Sourced quotes, with the editorial lean held in its own column
CREATE TABLE IF NOT EXISTS triad_v2.player_quotes (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id             TEXT NOT NULL REFERENCES triad_v2.player_profiles (id),
    -- NULL when the source page carries no full date; quote_date_text keeps what the source said.
    quote_date            DATE,
    quote_date_text       TEXT NOT NULL,
    verbatim_quote        TEXT NOT NULL CHECK (char_length(verbatim_quote) >= 1),
    source_url            TEXT NOT NULL CHECK (source_url ~ '^https://.+'),
    evidence_label        TEXT NOT NULL CHECK (evidence_label IN ('FACT', 'REPORT')),
    is_excerpt            BOOLEAN NOT NULL DEFAULT FALSE,
    -- NULL when the profile's lean was not estimated or maps to none of the four labels.
    editorial_lean        TEXT CHECK (editorial_lean IN ('Orwell', 'Doom', 'Abundance', 'Balanced')),
    linked_instrument_id  TEXT REFERENCES triad_v2.instruments (id),
    date_read             DATE NOT NULL,
    verified_at           DATE NOT NULL GENERATED ALWAYS AS (date_read) STORED
);

-- 7. Immutable ledger snapshots, one per released dataset digest
CREATE TABLE IF NOT EXISTS triad_v2.ledger_snapshots (
    dataset_sha256         TEXT PRIMARY KEY CHECK (dataset_sha256 ~ '^[0-9a-f]{64}$'),
    created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    data_updated_at        DATE NOT NULL,
    active_count           INT NOT NULL CHECK (active_count >= 0),
    total_count            INT NOT NULL CHECK (total_count >= active_count),
    canonical_json         JSONB NOT NULL,
    python_engine_version  TEXT NOT NULL,
    js_parity_verified     BOOLEAN NOT NULL DEFAULT FALSE
);

-- 8. Reproducible engine runs against a snapshot
CREATE TABLE IF NOT EXISTS triad_v2.attribution_runs (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    snapshot_sha256   TEXT NOT NULL REFERENCES triad_v2.ledger_snapshots (dataset_sha256),
    lens_id           TEXT NOT NULL REFERENCES triad_v2.lenses (id),
    ratchet_enabled   BOOLEAN NOT NULL,
    capacity_index_c  DOUBLE PRECISION NOT NULL CHECK (capacity_index_c BETWEEN 0 AND 1),
    phi_zoo           DOUBLE PRECISION NOT NULL CHECK (phi_zoo BETWEEN 0 AND 1),
    p_orwell          DOUBLE PRECISION NOT NULL CHECK (p_orwell BETWEEN 0 AND 1),
    p_doom            DOUBLE PRECISION NOT NULL CHECK (p_doom BETWEEN 0 AND 1),
    p_abundance       DOUBLE PRECISION NOT NULL CHECK (p_abundance BETWEEN 0 AND 1),
    p_stasis          DOUBLE PRECISION NOT NULL CHECK (p_stasis BETWEEN 0 AND 1),
    regime_z          DOUBLE PRECISION NOT NULL,
    computed_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT probabilities_sum_one
        CHECK (ABS((p_orwell + p_doom + p_abundance + p_stasis) - 1.0) < 1e-9)
);

-- 9. Append-only audit log
CREATE TABLE IF NOT EXISTS triad_v2.ingest_audit_log (
    seq             BIGSERIAL PRIMARY KEY,
    recorded_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    actor           TEXT NOT NULL,
    action          TEXT NOT NULL CHECK (action IN ('ingest', 'supersede', 'calibrate', 'export', 'override')),
    target_table    TEXT NOT NULL,
    target_id       TEXT NOT NULL,
    payload_sha256  TEXT NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
    diff_json       JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_instruments_date_status ON triad_v2.instruments (event_date DESC, status);
CREATE INDEX IF NOT EXISTS idx_instruments_jurisdiction ON triad_v2.instruments (jurisdiction);
CREATE INDEX IF NOT EXISTS idx_instruments_actors_gin ON triad_v2.instruments USING GIN (actors);
CREATE INDEX IF NOT EXISTS idx_instrument_mechanisms_code ON triad_v2.instrument_mechanisms (mechanism_code);
CREATE INDEX IF NOT EXISTS idx_player_quotes_player_date ON triad_v2.player_quotes (player_id, quote_date DESC);
CREATE INDEX IF NOT EXISTS idx_attribution_runs_snapshot_lens
    ON triad_v2.attribution_runs (snapshot_sha256, lens_id, ratchet_enabled);
CREATE INDEX IF NOT EXISTS idx_ingest_audit_log_target
    ON triad_v2.ingest_audit_log (target_table, target_id, seq DESC);

CREATE OR REPLACE FUNCTION triad_v2.prevent_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'triad_v2.% is append-only: % is not allowed', TG_TABLE_NAME, TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS ingest_audit_log_append_only ON triad_v2.ingest_audit_log;
CREATE TRIGGER ingest_audit_log_append_only
    BEFORE UPDATE OR DELETE OR TRUNCATE ON triad_v2.ingest_audit_log
    FOR EACH STATEMENT EXECUTE FUNCTION triad_v2.prevent_mutation();

DROP TRIGGER IF EXISTS ledger_snapshots_append_only ON triad_v2.ledger_snapshots;
CREATE TRIGGER ledger_snapshots_append_only
    BEFORE UPDATE OR DELETE OR TRUNCATE ON triad_v2.ledger_snapshots
    FOR EACH STATEMENT EXECUTE FUNCTION triad_v2.prevent_mutation();

COMMIT;
