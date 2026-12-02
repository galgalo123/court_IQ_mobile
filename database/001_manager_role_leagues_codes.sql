-- Moves the database to the four-role model (Manager, Player, Coach, Medical),
-- lets a team play in several leagues, and makes team codes reusable until replaced.
-- Run once, with the backend stopped:
--   psql -U postgres -h localhost -d courtiq -f database/001_manager_role_leagues_codes.sql
-- Fixtures are a new table, so the backend creates it on start-up.

BEGIN;

-- Roles: Statistician becomes Manager. Hibernate made a CHECK constraint from the old enum.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
UPDATE users SET role = 'MANAGER', approved = TRUE
  WHERE id IN (SELECT user_id FROM team_members WHERE manager);
UPDATE users SET role = 'COACH' WHERE role = 'STATISTICIAN';
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('MANAGER', 'PLAYER', 'COACH', 'MEDICAL'));

-- Teams: one league per team becomes a list of leagues, and teams get a country.
CREATE TABLE IF NOT EXISTS team_leagues (
  team_id   BIGINT       NOT NULL REFERENCES teams (id),
  league_id VARCHAR(255) NOT NULL
);
INSERT INTO team_leagues (team_id, league_id)
  SELECT id, CASE WHEN league_id = 'university' THEN 'kusa' ELSE league_id END FROM teams;
ALTER TABLE teams DROP COLUMN league_id;
ALTER TABLE teams ADD COLUMN IF NOT EXISTS country VARCHAR(255);
UPDATE teams SET country = 'Kenya' WHERE country IS NULL;

-- Team codes: no expiry or single use. A code works until the manager replaces it.
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS created_at TIMESTAMP(6) WITH TIME ZONE;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMP(6) WITH TIME ZONE;
UPDATE invitations SET created_at = expires_at - INTERVAL '7 days' WHERE created_at IS NULL;
ALTER TABLE invitations DROP COLUMN expires_at;
ALTER TABLE invitations DROP COLUMN used;
ALTER TABLE invitations DROP COLUMN used_by_user_id;

COMMIT;
