import { createApp } from './app.js';
import { config } from './config/env.js';
import { getDatabase } from './config/database.js';
import { initializeSchema } from './models/schema.js';
import { seedInitialData } from './services/seed.service.js';

async function bootstrap() {
  try {
    console.log('----------------------------------------------------');
    console.log(`[WorkPulse Backend] Starting server in ${config.nodeEnv} mode...`);
    console.log('----------------------------------------------------');

    // 1. Connect & Initialize Database
    const db = await getDatabase();
    await initializeSchema(db);
    console.log(`[Database] Schema tables and indexes verified successfully.`);

    // 2. Seed initial data if database is empty
    await seedInitialData(db);

    // 3. Create Express App & Listen
    const app = createApp();
    const server = app.listen(config.port, '0.0.0.0', () => {
      console.log('----------------------------------------------------');
      console.log(`[WorkPulse Backend] REST API Server is listening on http://localhost:${config.port}`);
      console.log(`[WorkPulse Backend] Health check available at http://localhost:${config.port}/health`);
      console.log('----------------------------------------------------');
    });

    // Graceful Shutdown
    const shutdown = async (signal: string) => {
      console.log(`\n[WorkPulse Backend] Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        try {
          await db.close();
          console.log('[WorkPulse Backend] Closed all database connections.');
        } catch (e: any) {
          console.error('[WorkPulse Backend] Error during database shutdown:', e.message);
        }
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err: any) {
    console.error('[WorkPulse Backend] Fatal error during startup:', err);
    process.exit(1);
  }
}

bootstrap();
