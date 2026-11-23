import { connectDB, closeDB } from '../db.js';
import { seedIfEmpty } from './index.js';

await connectDB();
await seedIfEmpty();
await closeDB();
