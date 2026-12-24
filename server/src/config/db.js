import mongoose from 'mongoose';

/**
 * Connects Mongoose to the configured MongoDB URI.
 */
export async function connectDB(uri) {
  const conn = await mongoose.connect(uri);
  return conn;
}

/**
 * Cleanly closes the active Mongoose connection.
 */
export async function disconnectDB() {
  await mongoose.disconnect();
}
