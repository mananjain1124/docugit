const mongoose = require('mongoose');

let mongod = null;

async function connectDB() {
  let uri = process.env.NODE_ENV === 'test' ? null : process.env.MONGO_URI;

  if (!uri) {
    // DEV / TEST ONLY: Use in-memory MongoDB when no MONGO_URI is set or during tests
    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongod = await MongoMemoryServer.create();
      uri = mongod.getUri();
      console.log('📦 Using ephemeral memory MongoDB (Data resets on restart)');
    } catch (err) {
      console.error('❌ mongodb-memory-server not available. Set MONGO_URI in .env');
      if (process.env.NODE_ENV === 'test') throw err;
      process.exit(1);
    }
  } else {
    console.log('🌐 Connecting to MongoDB Atlas...');
  }

  try {
    const opts = {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    };

    await mongoose.connect(uri, opts);
    console.log('✅ MongoDB connected successfully');
  } catch (err) {
    console.error('❌ MongoDB connection error:', err.message);
    console.error('   Hint: If using Atlas, whitelist your IP at Atlas → Network Access → 0.0.0.0/0');
    if (process.env.NODE_ENV === 'test') throw err;
    process.exit(1);
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
}

module.exports = { connectDB, disconnectDB };
