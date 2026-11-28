import { getDatabase } from '../config/database.js';
import { initializeSchema } from '../models/schema.js';
import { seedInitialData } from '../services/seed.service.js';

async function runSeed() {
  try {
    console.log('[Seed Script] Connecting to database...');
    const db = await getDatabase();
    console.log('[Seed Script] Initializing schema...');
    await initializeSchema(db);
    console.log('[Seed Script] Running seed...');
    await seedInitialData(db);
    console.log('[Seed Script] Seed completed successfully!');
    await db.close();
    process.exit(0);
  } catch (err) {
    console.error('[Seed Script] Failed to seed database:', err);
    process.exit(1);
  }
}

runSeed();
