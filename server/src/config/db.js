import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { PostgresAdapter } from '../adapters/PostgresAdapter.js';
import { MongoAdapter } from '../adapters/MongoAdapter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env files
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

let currentAdapter = null;

export function getDatabaseAdapter() {
  if (currentAdapter) return currentAdapter;

  const adapterType = (process.env.DB_ADAPTER || 'postgres').toLowerCase();

  if (adapterType === 'mongodb' || adapterType === 'mongo') {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/graphdb';
    console.log(`[AdapterFactory] Instantiating MongoAdapter with URI: ${mongoUri}`);
    currentAdapter = new MongoAdapter(mongoUri);
  } else {
    const pgUri = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
    if (!pgUri) {
      throw new Error('DATABASE_URL or DATABASE_URL_UNPOOLED is required for PostgresAdapter');
    }
    console.log(`[AdapterFactory] Instantiating PostgresAdapter (Neon)`);
    currentAdapter = new PostgresAdapter(pgUri);
  }

  return currentAdapter;
}

export async function switchDatabaseAdapter(adapterType) {
  const normalized = (adapterType || 'postgres').toLowerCase();
  const oldAdapter = currentAdapter;

  let newAdapter;
  if (normalized === 'mongodb' || normalized === 'mongo') {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/graphdb';
    console.log(`[AdapterFactory] Switching to MongoAdapter (${mongoUri})`);
    newAdapter = new MongoAdapter(mongoUri);
  } else {
    const pgUri = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
    console.log(`[AdapterFactory] Switching to PostgresAdapter (Neon)`);
    newAdapter = new PostgresAdapter(pgUri);
  }

  // Connect new adapter first before swapping to avoid in-flight request failures
  await newAdapter.connect();
  currentAdapter = newAdapter;
  process.env.DB_ADAPTER = normalized === 'mongodb' || normalized === 'mongo' ? 'mongodb' : 'postgres';

  // Disconnect previous adapter cleanly
  if (oldAdapter) {
    try {
      await oldAdapter.disconnect();
    } catch (e) {
      // Ignored: cleanup of previous adapter
    }
  }

  return currentAdapter;
}
