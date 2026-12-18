import 'dotenv/config';
import bcrypt from 'bcryptjs';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { getWeeklyMenuRows } from './weeklyMenu.js';

const schemaPath = fileURLToPath(new URL('../../database/schema.sql', import.meta.url));

export async function initDb() {
  const schema = await fs.readFile(schemaPath, 'utf8');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(schema);
    await client.query(`
      DO $$
      DECLARE campus_constraint RECORD;
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid='students'::regclass
            AND contype='c'
            AND pg_get_constraintdef(oid) LIKE '%Mekane Selam%'
        ) THEN
          FOR campus_constraint IN
            SELECT conname FROM pg_constraint
            WHERE conrelid='students'::regclass
              AND contype='c'
              AND pg_get_constraintdef(oid) LIKE '%campus%'
          LOOP
            EXECUTE format('ALTER TABLE students DROP CONSTRAINT %I', campus_constraint.conname);
          END LOOP;
          ALTER TABLE students ADD CONSTRAINT students_campus_check
            CHECK (campus IN ('Tulu Awuliya','Gimba','Mekane Selam'));
        END IF;
      END $$;
    `);
    await client.query(`
      DO $$
      DECLARE fk RECORD;
      BEGIN
        FOR fk IN
          SELECT conname FROM pg_constraint
          WHERE conrelid='meal_logs'::regclass AND contype='f'
            AND pg_get_constraintdef(oid) LIKE '%REFERENCES students(student_id)%'
        LOOP
          EXECUTE format('ALTER TABLE meal_logs DROP CONSTRAINT %I', fk.conname);
        END LOOP;
        ALTER TABLE meal_logs ADD CONSTRAINT meal_logs_student_id_fkey
          FOREIGN KEY (student_id) REFERENCES students(student_id)
          ON UPDATE CASCADE ON DELETE CASCADE;

        FOR fk IN
          SELECT conname FROM pg_constraint
          WHERE conrelid='feedbacks'::regclass AND contype='f'
            AND pg_get_constraintdef(oid) LIKE '%REFERENCES students(student_id)%'
        LOOP
          EXECUTE format('ALTER TABLE feedbacks DROP CONSTRAINT %I', fk.conname);
        END LOOP;
        ALTER TABLE feedbacks ADD CONSTRAINT feedbacks_student_id_fkey
          FOREIGN KEY (student_id) REFERENCES students(student_id)
          ON UPDATE CASCADE ON DELETE CASCADE;
      END $$;
    `);

    await client.query(`
      UPDATE users SET status='active'
      WHERE username='admin' AND role='admin'
        AND (status IS NULL OR LOWER(BTRIM(status))='active')
    `);
    const admin = await client.query(
      "SELECT id,role,status,password_hash FROM users WHERE username = 'admin' LIMIT 1"
    );
    if (admin.rowCount === 0) {
      const passwordHash = await bcrypt.hash('12345678', 10);
      await client.query(
        `INSERT INTO users (username, first_name, last_name, full_name, password_hash, role, status, must_change_password)
         VALUES ('admin', 'System', 'Administrator', 'System Administrator', $1, 'admin', 'active', true)
         ON CONFLICT (username) DO NOTHING`,
        [passwordHash]
      );

      const verifiedAdmin = await client.query(
        "SELECT id FROM users WHERE username = 'admin' AND role = 'admin' LIMIT 1"
      );
      if (verifiedAdmin.rowCount === 0) {
        throw new Error('Could not create the initial admin account: username "admin" is already in use');
      }
    } else if (admin.rows[0].role !== 'admin') {
      throw new Error('Cannot initialize the admin account: username "admin" belongs to a non-admin user');
    } else if (admin.rows[0].status !== 'active'
      || !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(admin.rows[0].password_hash || '')) {
      console.warn('Admin account is inactive or has an invalid password hash. Run "npm run recover-admin" to explicitly recover it.');
    }

    for (const menu of getWeeklyMenuRows()) {
      await client.query(
        `INSERT INTO daily_menus (menu_date, day_of_week, meal_type, dish_name, description, is_current)
         VALUES (NULL,$1,$2,$3,$4,TRUE)
         ON CONFLICT (day_of_week, meal_type) WHERE is_current=TRUE DO NOTHING`,
        [menu.day_of_week, menu.meal_type, menu.dish_name, menu.description]
      );
    }
    await client.query(
      `INSERT INTO food_items (item_name, unit, quantity, min_alert_level) VALUES
        ('Teff', 'quintal', 20, 5),
        ('Shiro', 'kg', 50, 10),
        ('Berbere', 'kg', 25, 5),
        ('Cooking Oil', 'liter', 40, 8)
       ON CONFLICT DO NOTHING`
    );
    await client.query(`INSERT INTO food_conversion_settings(item_key,item_label,output_unit,conversion_factor) VALUES
      ('teff','Teff','injera_pieces',300),
      ('rice','Rice','servings',12),
      ('bread','Bread','pieces',1),
      ('general','General Food','portions',1)
      ON CONFLICT(item_key) DO NOTHING`);
    await client.query(
      `INSERT INTO assets (serial_code, asset_number, asset_name, brand, asset_type, campus) VALUES
        ('MAU-MITAD-001', 'A-001', 'Electric Injera Mitad', 'Mekdela', 'Cooking Equipment', 'Tulu Awuliya'),
        ('MAU-POT-001', 'A-002', 'Large Aluminum Cooking Pot 100L', 'Mekdela', 'Cooking Equipment', 'Gimba')
       ON CONFLICT DO NOTHING`
    );

    await client.query('COMMIT');
    console.log('Database schema & admin verified!');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
