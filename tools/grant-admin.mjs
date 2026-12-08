import { connectDB, closeDB } from '../server/db.js';
import { ActivityLog, User, isId } from '../server/models/index.js';

const id = process.argv[2];
if (!process.env.MONGODB_URI || !isId(id)) {
  throw new Error('Укажите MONGODB_URI и ObjectId аккаунта, владельца которого уже проверили.');
}
await connectDB();
try {
  const account = await User.findByIdAndUpdate(id, { role: 'admin' }, { new: true }).select('_id role');
  if (!account) throw new Error('Аккаунт не найден.');
  await ActivityLog.create({ action: 'user.role.bootstrap', details: { id: account._id, role: account.role } });
  console.log('Роль администратора выдана:', String(account._id));
} finally {
  await closeDB();
}
