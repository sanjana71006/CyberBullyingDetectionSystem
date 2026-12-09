import mongoose from 'mongoose';

let lastDbError = null;
let retryTimer = null;

export function getDbStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    dbConnected: readyState === 1,
    dbState: readyState,
    dbError: readyState === 1 ? null : lastDbError,
  };
}

function scheduleReconnect() {
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    connectDB();
  }, 10000);
}

export async function connectDB() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    lastDbError = 'MONGODB_URI missing';
    console.warn('MONGODB_URI missing. Backend will run without database connectivity.');
    return;
  }

  if (mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2) {
    return;
  }

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    lastDbError = null;
    console.log('MongoDB connected');
  } catch (error) {
    lastDbError = error.message;
    console.error('MongoDB connection error:', error.message);
    scheduleReconnect();
  }
}
