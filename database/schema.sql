CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY, username VARCHAR(100) UNIQUE NOT NULL,
  first_name VARCHAR(75) NOT NULL DEFAULT '', last_name VARCHAR(75) NOT NULL DEFAULT '',
  full_name VARCHAR(150) NOT NULL, email VARCHAR(255) NULL, phone VARCHAR(30) NULL,
  password_hash TEXT NOT NULL, role VARCHAR(30) CHECK (role IN ('admin','dean','manager','store_property','team_leader','server','checker','student')) NOT NULL,
  team_group VARCHAR(30) CHECK (team_group IN ('cooker','server','bread_maker','azegaj')) NULL,
  student_id VARCHAR(50) NULL, status VARCHAR(20) CHECK (status IN ('active','inactive')) DEFAULT 'active',
  must_change_password BOOLEAN DEFAULT TRUE, avatar_url VARCHAR(255) NULL,
  theme_preference VARCHAR(10) DEFAULT 'bright' CHECK (theme_preference IN ('bright','dark')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_name VARCHAR(75) NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_name VARCHAR(75) NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(30);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique
  ON users(LOWER(BTRIM(email))) WHERE email IS NOT NULL AND BTRIM(email)<>'';
UPDATE users SET
  first_name=split_part(BTRIM(full_name), ' ', 1),
  last_name=BTRIM(regexp_replace(BTRIM(full_name), '^[^[:space:]]+[[:space:]]*', ''))
WHERE first_name='' AND last_name='';
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS theme_preference VARCHAR(10) DEFAULT 'bright';
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_theme_preference_check;
ALTER TABLE users ADD CONSTRAINT users_theme_preference_check
  CHECK (theme_preference IN ('bright','dark'));
CREATE TABLE IF NOT EXISTS user_sessions (
  session_id UUID PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_label VARCHAR(150) NOT NULL,
  user_agent TEXT,
  ip_address VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_active_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_revoked BOOLEAN DEFAULT FALSE
);
WITH ranked_sessions AS (
  SELECT session_id,
    ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC, session_id DESC) AS session_rank
  FROM user_sessions
  WHERE is_revoked=FALSE
)
UPDATE user_sessions
SET is_revoked=TRUE
FROM ranked_sessions
WHERE user_sessions.session_id=ranked_sessions.session_id
  AND ranked_sessions.session_rank>1;
CREATE UNIQUE INDEX IF NOT EXISTS user_sessions_single_active_per_user
  ON user_sessions(user_id) WHERE is_revoked=FALSE;
CREATE TABLE IF NOT EXISTS admin_password_reset_otps (
  user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  otp_hash TEXT NULL,
  reset_token_hash TEXT NULL,
  attempt_count INT NOT NULL DEFAULT 0,
  verified_at TIMESTAMPTZ NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS students (
  student_id VARCHAR(50) PRIMARY KEY,
  first_name VARCHAR(75) NOT NULL DEFAULT '', last_name VARCHAR(75) NOT NULL DEFAULT '',
  full_name VARCHAR(150) NOT NULL, department VARCHAR(150),
  campus VARCHAR(30) DEFAULT 'Tulu Awuliya' CHECK (campus IN ('Tulu Awuliya','Gimba','Mekane Selam')),
  cafe_status VARCHAR(20) DEFAULT 'cafe' CHECK (cafe_status IN ('cafe','non_cafe')),
  qr_code VARCHAR(255) UNIQUE, card_uid VARCHAR(100) NULL, photo_path VARCHAR(255) NULL, face_descriptor TEXT NULL,
  status VARCHAR(20) DEFAULT 'active',
  status_reason VARCHAR(200) NULL,
  status_note TEXT NULL,
  status_schedule VARCHAR(30) NULL,
  status_from_date DATE NULL,
  status_to_date DATE NULL,
  status_start_time TIME NULL,
  status_end_time TIME NULL,
  status_changed_at TIMESTAMP NULL,
  status_changed_by INT NULL REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE students ADD COLUMN IF NOT EXISTS first_name VARCHAR(75) NOT NULL DEFAULT '';
ALTER TABLE students ADD COLUMN IF NOT EXISTS last_name VARCHAR(75) NOT NULL DEFAULT '';
UPDATE students SET
  first_name=split_part(BTRIM(full_name), ' ', 1),
  last_name=BTRIM(regexp_replace(BTRIM(full_name), '^[^[:space:]]+[[:space:]]*', ''))
WHERE first_name='' AND last_name='';
ALTER TABLE students ADD COLUMN IF NOT EXISTS card_uid VARCHAR(100);
ALTER TABLE students ADD COLUMN IF NOT EXISTS status_reason VARCHAR(200);
ALTER TABLE students ADD COLUMN IF NOT EXISTS status_note TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS status_schedule VARCHAR(30);
ALTER TABLE students ADD COLUMN IF NOT EXISTS status_from_date DATE;
ALTER TABLE students ADD COLUMN IF NOT EXISTS status_to_date DATE;
ALTER TABLE students ADD COLUMN IF NOT EXISTS status_start_time TIME;
ALTER TABLE students ADD COLUMN IF NOT EXISTS status_end_time TIME;
ALTER TABLE students ADD COLUMN IF NOT EXISTS status_changed_at TIMESTAMP;
ALTER TABLE students ADD COLUMN IF NOT EXISTS status_changed_by INT REFERENCES users(id);
CREATE UNIQUE INDEX IF NOT EXISTS students_card_uid_unique
  ON students(LOWER(BTRIM(card_uid))) WHERE card_uid IS NOT NULL;
CREATE TABLE IF NOT EXISTS meal_logs (
  id SERIAL PRIMARY KEY, student_id VARCHAR(50) REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE CASCADE,
  meal_type VARCHAR(20) CHECK (meal_type IN ('breakfast','lunch','dinner')), meal_date DATE DEFAULT CURRENT_DATE,
  verified_by INT NULL, verified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (student_id, meal_type, meal_date)
);
CREATE TABLE IF NOT EXISTS daily_menus (
  id SERIAL PRIMARY KEY, menu_date DATE DEFAULT CURRENT_DATE, meal_type VARCHAR(20) NOT NULL,
  dish_name VARCHAR(150) NOT NULL, description TEXT,
  UNIQUE (menu_date, meal_type)
);
ALTER TABLE daily_menus ADD COLUMN IF NOT EXISTS day_of_week VARCHAR(9);
ALTER TABLE daily_menus ADD COLUMN IF NOT EXISTS is_current BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE daily_menus ALTER COLUMN menu_date DROP DEFAULT;
UPDATE daily_menus SET day_of_week=CASE EXTRACT(ISODOW FROM menu_date)::int
  WHEN 1 THEN 'Monday' WHEN 2 THEN 'Tuesday' WHEN 3 THEN 'Wednesday'
  WHEN 4 THEN 'Thursday' WHEN 5 THEN 'Friday' WHEN 6 THEN 'Saturday' WHEN 7 THEN 'Sunday'
END
WHERE day_of_week IS NULL AND menu_date IS NOT NULL;
WITH unassigned_schedule_rows AS (
  SELECT menu.id,
    ROW_NUMBER() OVER (
      PARTITION BY menu.day_of_week,menu.meal_type
      ORDER BY menu.menu_date DESC NULLS LAST,menu.id DESC
    ) AS schedule_rank
  FROM daily_menus AS menu
  WHERE menu.day_of_week IS NOT NULL AND menu.is_current=FALSE
    AND NOT EXISTS (
      SELECT 1 FROM daily_menus AS current_menu
      WHERE current_menu.day_of_week=menu.day_of_week
        AND current_menu.meal_type=menu.meal_type
        AND current_menu.is_current=TRUE
    )
)
UPDATE daily_menus AS menu SET is_current=TRUE
FROM unassigned_schedule_rows AS ranked
WHERE menu.id=ranked.id AND ranked.schedule_rank=1;
UPDATE daily_menus SET menu_date=NULL WHERE is_current=TRUE;
ALTER TABLE daily_menus DROP CONSTRAINT IF EXISTS daily_menus_weekday_check;
ALTER TABLE daily_menus ADD CONSTRAINT daily_menus_weekday_check
  CHECK (day_of_week IS NULL OR day_of_week IN ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'));
ALTER TABLE daily_menus DROP CONSTRAINT IF EXISTS daily_menus_current_day_check;
ALTER TABLE daily_menus ADD CONSTRAINT daily_menus_current_day_check
  CHECK (is_current=FALSE OR day_of_week IS NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS daily_menus_current_weekday_meal_idx
  ON daily_menus(day_of_week,meal_type) WHERE is_current=TRUE;
CREATE TABLE IF NOT EXISTS food_items (
  id SERIAL PRIMARY KEY, item_name VARCHAR(150) UNIQUE NOT NULL,
  unit VARCHAR(20) CHECK (unit IN ('kg','liter','quintal','piece','pack','carton')) NOT NULL,
  quantity NUMERIC(10,2) DEFAULT 0, min_alert_level NUMERIC(10,2) DEFAULT 10,
  category VARCHAR(30) DEFAULT 'general'
);
ALTER TABLE food_items DROP CONSTRAINT IF EXISTS food_items_unit_check;
ALTER TABLE food_items ADD CONSTRAINT food_items_unit_check
  CHECK (unit IN ('kg','liter','quintal','piece','pack','carton'));
ALTER TABLE food_items ADD COLUMN IF NOT EXISTS category VARCHAR(30) DEFAULT 'general';
CREATE TABLE IF NOT EXISTS food_stock_logs (
  id SERIAL PRIMARY KEY, food_item_id INT REFERENCES food_items(id) ON DELETE CASCADE,
  movement_type VARCHAR(10) CHECK (movement_type IN ('IN','OUT')), quantity NUMERIC(10,2) NOT NULL,
  meal_type VARCHAR(30) DEFAULT 'general', issued_to VARCHAR(100) NULL, log_date DATE DEFAULT CURRENT_DATE,
  source VARCHAR(150), notes TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE food_stock_logs ADD COLUMN IF NOT EXISTS source VARCHAR(150);
CREATE TABLE IF NOT EXISTS feedbacks (
  id SERIAL PRIMARY KEY, student_id VARCHAR(50) REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE CASCADE,
  meal_type VARCHAR(20), feedback_date DATE DEFAULT CURRENT_DATE,
  food_quality SMALLINT CHECK (food_quality BETWEEN 1 AND 5), food_quantity SMALLINT CHECK (food_quantity BETWEEN 1 AND 5),
  worker_service SMALLINT CHECK (worker_service BETWEEN 1 AND 5), comment TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (student_id, meal_type, feedback_date)
);
CREATE TABLE IF NOT EXISTS workers (
  id SERIAL PRIMARY KEY, first_name VARCHAR(75) NOT NULL DEFAULT '', last_name VARCHAR(75) NOT NULL DEFAULT '',
  full_name VARCHAR(150) NOT NULL,
  worker_role VARCHAR(30) CHECK (worker_role IN ('head_cooker','cooker','server','bread_maker','azegaj','cleaner','asset_guard')),
  team_group VARCHAR(30) CHECK (team_group IN ('cooker','server','bread_maker','azegaj')),
  workstation VARCHAR(40) NULL,
 is_leader BOOLEAN DEFAULT FALSE, phone VARCHAR(30), photo_path VARCHAR(255) NULL, face_descriptor TEXT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE workers ADD COLUMN IF NOT EXISTS first_name VARCHAR(75) NOT NULL DEFAULT '';
ALTER TABLE workers ADD COLUMN IF NOT EXISTS last_name VARCHAR(75) NOT NULL DEFAULT '';
ALTER TABLE workers ADD COLUMN IF NOT EXISTS photo_path VARCHAR(255);
ALTER TABLE workers ADD COLUMN IF NOT EXISTS face_descriptor TEXT;
UPDATE workers SET
  first_name=split_part(BTRIM(full_name), ' ', 1),
  last_name=BTRIM(regexp_replace(BTRIM(full_name), '^[^[:space:]]+[[:space:]]*', ''))
WHERE first_name='' AND last_name='';
UPDATE workers SET is_leader=false WHERE is_leader IS NULL OR (is_leader=true AND team_group IS NULL);
WITH ranked_team_leaders AS (
  SELECT id,ROW_NUMBER() OVER (PARTITION BY team_group ORDER BY created_at DESC NULLS LAST,id DESC) AS leader_rank
  FROM workers
  WHERE is_leader=true AND team_group IS NOT NULL
)
UPDATE workers AS worker SET is_leader=false
FROM ranked_team_leaders AS ranked
WHERE worker.id=ranked.id AND ranked.leader_rank>1;
ALTER TABLE workers DROP CONSTRAINT IF EXISTS workers_leader_team_check;
ALTER TABLE workers ADD CONSTRAINT workers_leader_team_check
  CHECK (is_leader IS NOT TRUE OR team_group IS NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS workers_one_team_leader_idx
  ON workers(team_group) WHERE is_leader=true;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS workstation VARCHAR(40);
ALTER TABLE workers DROP CONSTRAINT IF EXISTS workers_workstation_check;
ALTER TABLE workers ADD CONSTRAINT workers_workstation_check CHECK (
  workstation IS NULL OR workstation IN (
    'gate_counter','wot_server','injera_server','serving_assistant',
    'plate_collector','dish_washer','clean_plate_presenter'
  )
);
ALTER TABLE workers DROP CONSTRAINT IF EXISTS workers_worker_role_check;
ALTER TABLE workers ADD CONSTRAINT workers_worker_role_check
  CHECK (worker_role IN ('head_cooker','cooker','server','bread_maker','azegaj','cleaner','asset_guard'));
CREATE TABLE IF NOT EXISTS worker_activity_logs (
  id SERIAL PRIMARY KEY,
  worker_id INT NULL REFERENCES workers(id) ON DELETE SET NULL,
  worker_name VARCHAR(150) NOT NULL,
  actor_user_id INT NULL REFERENCES users(id) ON DELETE SET NULL,
  actor_name VARCHAR(150) NOT NULL,
  action_type VARCHAR(30) NOT NULL CHECK (action_type IN ('registered','role_team_changed','leader_changed','workstation_changed')),
  old_team_group VARCHAR(30),
  new_team_group VARCHAR(30),
  old_worker_role VARCHAR(30),
  new_worker_role VARCHAR(30),
  old_workstation VARCHAR(40),
  new_workstation VARCHAR(40),
  old_is_leader BOOLEAN,
  new_is_leader BOOLEAN,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE worker_activity_logs ADD COLUMN IF NOT EXISTS old_workstation VARCHAR(40);
ALTER TABLE worker_activity_logs ADD COLUMN IF NOT EXISTS new_workstation VARCHAR(40);
ALTER TABLE worker_activity_logs DROP CONSTRAINT IF EXISTS worker_activity_logs_action_type_check;
ALTER TABLE worker_activity_logs ADD CONSTRAINT worker_activity_logs_action_type_check
  CHECK (action_type IN ('registered','role_team_changed','leader_changed','workstation_changed'));
CREATE INDEX IF NOT EXISTS worker_activity_logs_created_at_idx
  ON worker_activity_logs(created_at DESC,id DESC);
CREATE TABLE IF NOT EXISTS worker_attendance (
  id SERIAL PRIMARY KEY, worker_id INT REFERENCES workers(id) ON DELETE CASCADE,
  work_date DATE DEFAULT CURRENT_DATE, shift VARCHAR(20) CHECK (shift IN ('morning','afternoon','evening')),
  status VARCHAR(20) CHECK (status IN ('present','late','absent')),
  UNIQUE (worker_id, work_date, shift)
);
CREATE TABLE IF NOT EXISTS material_handovers (
  id SERIAL PRIMARY KEY, item_name VARCHAR(150) NOT NULL, quantity NUMERIC(10,2) NOT NULL, unit VARCHAR(20),
  source_type VARCHAR(20) CHECK (source_type IN ('azegaj','store')), target_group VARCHAR(30) CHECK (target_group IN ('cooker','bread_maker','server')),
  handed_by VARCHAR(100), received_by VARCHAR(100), handover_date DATE DEFAULT CURRENT_DATE, notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS meal_waste_logs (
  id SERIAL PRIMARY KEY, log_date DATE DEFAULT CURRENT_DATE,
  meal_type VARCHAR(20) CHECK (meal_type IN ('breakfast','lunch','dinner')),
  prepared_portions INT DEFAULT 0, served_portions INT DEFAULT 0, wasted_kg NUMERIC(10,2) DEFAULT 0,
  notes TEXT, recorded_by INT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS assets (
  id SERIAL PRIMARY KEY, serial_code VARCHAR(100) UNIQUE NOT NULL, asset_number VARCHAR(100),
  asset_name VARCHAR(150) NOT NULL, brand VARCHAR(100), asset_type VARCHAR(100),
  campus VARCHAR(30) DEFAULT 'Tulu Awuliya', purchase_date DATE,
  condition_status VARCHAR(20) DEFAULT 'good' CHECK (condition_status IN ('good','fair','damaged','replaced')),
  quantity INT DEFAULT 1 CHECK (quantity >= 0),
  assigned_team VARCHAR(30) DEFAULT 'unassigned'
);
ALTER TABLE assets ADD COLUMN IF NOT EXISTS quantity INT DEFAULT 1;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS assigned_team VARCHAR(30) DEFAULT 'unassigned';
UPDATE assets SET quantity=1 WHERE quantity IS NULL;
UPDATE assets SET assigned_team='unassigned' WHERE assigned_team IS NULL;
ALTER TABLE assets DROP CONSTRAINT IF EXISTS assets_quantity_check;
ALTER TABLE assets ADD CONSTRAINT assets_quantity_check CHECK (quantity >= 0);
ALTER TABLE assets DROP CONSTRAINT IF EXISTS assets_assigned_team_check;
ALTER TABLE assets ADD CONSTRAINT assets_assigned_team_check
  CHECK (assigned_team IN ('unassigned','azegaj','cooker','bread_maker','server'));
CREATE TABLE IF NOT EXISTS asset_damage_reports (
  id SERIAL PRIMARY KEY, asset_id INT REFERENCES assets(id) ON DELETE CASCADE,
  reported_by_role VARCHAR(30), team_group VARCHAR(30), damaged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  reason TEXT, notes TEXT, photo_path VARCHAR(255) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE asset_damage_reports ADD COLUMN IF NOT EXISTS notes TEXT;
CREATE TABLE IF NOT EXISTS replacement_requests (
  id SERIAL PRIMARY KEY, damage_report_id INT REFERENCES asset_damage_reports(id) ON DELETE CASCADE,
  status VARCHAR(30) DEFAULT 'pending_manager',
  manager_notes TEXT, store_notes TEXT, dean_remarks TEXT, requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE replacement_requests DROP CONSTRAINT IF EXISTS replacement_requests_status_check;
ALTER TABLE replacement_requests ADD CONSTRAINT replacement_requests_status_check
  CHECK (status IN ('pending_manager','pending_store','fulfilled_from_store','out_of_stock','escalated_to_dean','dean_approved','rejected','purchased'));
CREATE TABLE IF NOT EXISTS asset_assignments (
  id SERIAL PRIMARY KEY, asset_id INT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  assigned_team VARCHAR(30) NOT NULL CHECK (assigned_team IN ('unassigned','azegaj','cooker','bread_maker','server')),
  assigned_by_user_id INT NULL REFERENCES users(id),
  assignment_type VARCHAR(30) DEFAULT 'assignment',
  quantity INT DEFAULT 1 CHECK (quantity > 0),
  notes TEXT, status VARCHAR(30) DEFAULT 'pending_signature'
    CHECK (status IN ('pending_signature','accepted_signed')),
  signed_by_user_id INT NULL REFERENCES users(id),
  signed_by_name VARCHAR(150), signed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE asset_assignments ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'pending_signature';
ALTER TABLE asset_assignments ADD COLUMN IF NOT EXISTS signed_by_user_id INT NULL REFERENCES users(id);
ALTER TABLE asset_assignments ADD COLUMN IF NOT EXISTS signed_by_name VARCHAR(150);
ALTER TABLE asset_assignments ADD COLUMN IF NOT EXISTS signed_at TIMESTAMP NULL;
ALTER TABLE asset_assignments ADD COLUMN IF NOT EXISTS from_team VARCHAR(30);
WITH assignment_sources AS (
  SELECT id,LAG(assigned_team,1,'unassigned') OVER (PARTITION BY asset_id ORDER BY created_at,id) AS previous_team
  FROM asset_assignments
)
UPDATE asset_assignments AS assignment SET from_team=source.previous_team
FROM assignment_sources AS source
WHERE assignment.id=source.id AND assignment.from_team IS NULL;
UPDATE asset_assignments SET status='pending_signature' WHERE status IS NULL;
ALTER TABLE asset_assignments DROP CONSTRAINT IF EXISTS asset_assignments_status_check;
ALTER TABLE asset_assignments ADD CONSTRAINT asset_assignments_status_check
  CHECK (status IN ('pending_signature','accepted_signed'));
CREATE TABLE IF NOT EXISTS contact_messages (
  id SERIAL PRIMARY KEY, sender_name VARCHAR(150) NOT NULL, student_id VARCHAR(50) NULL,
  campus VARCHAR(30) DEFAULT 'Tulu Awuliya', subject VARCHAR(200), message TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS signed_handovers (
  id SERIAL PRIMARY KEY,
  chain_root_id INT NULL REFERENCES signed_handovers(id),
  parent_handover_id INT NULL REFERENCES signed_handovers(id),
  item_name VARCHAR(150) NOT NULL,
  quantity NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
  unit VARCHAR(20) NOT NULL CHECK (unit IN ('kg','liter','quintal','piece','pack','carton')),
  stage VARCHAR(30) NOT NULL CHECK (stage IN (
    'store_to_azegaj','store_to_cooker','store_to_bread',
    'azegaj_to_cooker','azegaj_to_bread','cooker_to_server','bread_to_server'
  )),
  from_group VARCHAR(30) NOT NULL CHECK (from_group IN ('store','azegaj','cooker','bread_maker','server')),
  to_group VARCHAR(30) NOT NULL CHECK (to_group IN ('azegaj','cooker','bread_maker','server')),
  item_category VARCHAR(30) NOT NULL CHECK (item_category IN ('raw_needs_prep','ready_ingredient','prepared_ingredient','cooked_food')),
  menu_id INT NULL REFERENCES daily_menus(id),
  menu_reference TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending_signature' CHECK (status IN (
    'pending_acceptance','pending_signature','pending_sign','accepted_signed','completed_forwarded'
  )),
  issued_by_user_id INT NULL REFERENCES users(id),
  issued_by_name VARCHAR(150),
  issued_at TIMESTAMP,
  sent_by_user_id INT NULL REFERENCES users(id),
  sent_by_name VARCHAR(150) NOT NULL,
  sent_signed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_by_name VARCHAR(150) NULL,
  accepted_signed_at TIMESTAMP NULL,
  notes TEXT,
  input_quantity NUMERIC(10,2) NULL,
  input_unit VARCHAR(20) NULL,
  output_quantity NUMERIC(10,2) NULL,
  output_unit VARCHAR(30) NULL,
  conversion_factor NUMERIC(10,2) NULL,
  student_count INT NULL CHECK (student_count >= 0),
  per_student NUMERIC(10,4) NULL,
  distributed_quantity NUMERIC(10,2) NULL,
  variance_quantity NUMERIC(10,2) NULL,
  distribution_status VARCHAR(30) NULL CHECK (distribution_status IN ('not_started','on_track','shortfall','surplus')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE signed_handovers DROP CONSTRAINT IF EXISTS signed_handovers_unit_check;
ALTER TABLE signed_handovers ADD CONSTRAINT signed_handovers_unit_check
  CHECK (unit IN ('kg','liter','quintal','piece','pack','carton'));
ALTER TABLE signed_handovers ADD COLUMN IF NOT EXISTS input_quantity NUMERIC(10,2);
ALTER TABLE signed_handovers ADD COLUMN IF NOT EXISTS input_unit VARCHAR(20);
ALTER TABLE signed_handovers ADD COLUMN IF NOT EXISTS output_quantity NUMERIC(10,2);
ALTER TABLE signed_handovers ADD COLUMN IF NOT EXISTS output_unit VARCHAR(30);
ALTER TABLE signed_handovers ADD COLUMN IF NOT EXISTS conversion_factor NUMERIC(10,2);
ALTER TABLE signed_handovers ADD COLUMN IF NOT EXISTS student_count INT;
ALTER TABLE signed_handovers ADD COLUMN IF NOT EXISTS per_student NUMERIC(10,4);
ALTER TABLE signed_handovers ADD COLUMN IF NOT EXISTS distributed_quantity NUMERIC(10,2);
ALTER TABLE signed_handovers ADD COLUMN IF NOT EXISTS variance_quantity NUMERIC(10,2);
ALTER TABLE signed_handovers ADD COLUMN IF NOT EXISTS distribution_status VARCHAR(30);
CREATE TABLE IF NOT EXISTS food_conversion_settings (
  id SERIAL PRIMARY KEY,
  item_key VARCHAR(50) UNIQUE NOT NULL,
  item_label VARCHAR(100) NOT NULL,
  output_unit VARCHAR(30) NOT NULL,
  conversion_factor NUMERIC(10,2) NOT NULL CHECK (conversion_factor > 0),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (
  role IN ('admin','dean','manager','store_property','team_leader','server','checker','student')
);
ALTER TABLE signed_handovers DROP CONSTRAINT IF EXISTS signed_handovers_status_check;
ALTER TABLE signed_handovers ADD CONSTRAINT signed_handovers_status_check CHECK (
  status IN ('pending_acceptance','pending_signature','pending_sign','accepted_signed','completed_forwarded')
);
