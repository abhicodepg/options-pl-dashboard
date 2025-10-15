import Dexie from 'dexie';
export const db = new Dexie('tradingJournalDB');
db.version(1).stores({ entries: '++id,date,title,content,pnl,type' });
export default db;
