import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';
import { getWeeklyMenuRows } from './weeklyMenu.js';

const schemaPaths = [
  path.resolve(process.cwd(), '../database/schema.sql'),
  path.resolve(process.cwd(), 'database/schema.sql')
];
const schemaPath = schemaPaths.find(p => fs.existsSync(p));

async function seed() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  if (!schemaPath) throw new Error('database/schema.sql not found');
  await pool.query(fs.readFileSync(schemaPath, 'utf8'));
  const hash = await bcrypt.hash('12345678', 10);
  if (process.argv.includes('--recover-admin')) {
    await pool.query(`INSERT INTO users (username, first_name, last_name, full_name, password_hash, role, status, must_change_password)
      VALUES ('admin','System','Administrator','System Administrator',$1,'admin','active',true)
      ON CONFLICT (username) DO UPDATE SET
        first_name=EXCLUDED.first_name,last_name=EXCLUDED.last_name,full_name=EXCLUDED.full_name,
        password_hash=EXCLUDED.password_hash,role='admin',
        team_group=NULL,student_id=NULL,status='active',must_change_password=true`, [hash]);
    console.log('Admin account recovered. Sign in with admin / 12345678 and change the password immediately.');
  } else {
    await pool.query(`INSERT INTO users (username, first_name, last_name, full_name, password_hash, role, status, must_change_password)
      VALUES ('admin','System','Administrator','System Administrator',$1,'admin','active',true)
      ON CONFLICT (username) DO NOTHING`, [hash]);
  }
  for (const menu of getWeeklyMenuRows()) {
    await pool.query(`INSERT INTO daily_menus(menu_date,day_of_week,meal_type,dish_name,description,is_current)
      VALUES(NULL,$1,$2,$3,$4,TRUE) ON CONFLICT (day_of_week,meal_type) WHERE is_current=TRUE DO NOTHING`,
    [menu.day_of_week,menu.meal_type,menu.dish_name,menu.description]);
  }
  await pool.query(`INSERT INTO food_conversion_settings(item_key,item_label,output_unit,conversion_factor) VALUES
    ('teff','Teff','injera_pieces',300),('rice','Rice','servings',12),
    ('bread','Bread','pieces',1),('general','General Food','portions',1)
    ON CONFLICT(item_key) DO NOTHING`);
  await pool.query(`INSERT INTO food_items(item_name,unit,quantity,min_alert_level) VALUES
    ('Teff','quintal',20,5),('Shiro Powder','kg',50,10),('Red Lentils','kg',60,10),
    ('Berbere','kg',25,5),('Cooking Oil','liter',40,8),('Red Onion','kg',80,15)
    ON CONFLICT(item_name) DO NOTHING`);
  await pool.query(`INSERT INTO assets(serial_code,asset_number,asset_name,brand,asset_type,campus) VALUES
    ('MAU-MITAD-001','A-001','Electric Injera Mitad','Mekdela','Cooking Equipment','Tulu Awuliya'),
    ('MAU-POT-001','A-002','Large Aluminum Cooking Pot 100L','Mekdela','Cooking Equipment','Gimba'),
    ('MAU-STOVE-001','A-003','Double Burner Industrial Stove','Mekdela','Cooking Equipment','Tulu Awuliya')
    ON CONFLICT(serial_code) DO NOTHING`);
  console.log('SCMS database seeded successfully');
  await pool.end();
}
seed().catch(err => { console.error(err.message); process.exit(1); });
