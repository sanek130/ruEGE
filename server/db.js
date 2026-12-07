import mongoose from 'mongoose';

let memServer = null;

export async function connectDB() {
  let uri = process.env.MONGODB_URI;
  if (!uri && process.env.MEMORY_DB) {
    // Локальная разработка без установленной MongoDB
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memServer = await MongoMemoryServer.create({ instance: { args: ['--nounixsocket'] } });
    uri = memServer.getUri('ruege');
    console.log('[db] in-memory MongoDB:', uri);
  }
  if (!uri) throw new Error('Не задана переменная окружения MONGODB_URI (строка подключения MongoDB Atlas)');
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { maxPoolSize: 5 });
  console.log('[db] connected');
}

export async function closeDB() {
  await mongoose.disconnect();
  if (memServer) await memServer.stop();
}
