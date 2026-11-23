require('dotenv').config();
const mongoose = require('mongoose');

async function testConnection() {
  console.log('\n======================================================');
  console.log('       OfficeGit: MongoDB Atlas Diagnostic Tool       ');
  console.log('======================================================\n');

  const uri = process.env.MONGO_URI;

  if (!uri) {
    console.log('⚠️  MONGO_URI is NOT defined in server/.env');
    console.log('ℹ️  Currently, OfficeGit will use ephemeral in-memory MongoDB for local dev.');
    console.log('\nTo connect to MongoDB Atlas:');
    console.log('1. Go to https://cloud.mongodb.com');
    console.log('2. Click Database -> Connect -> Drivers (Node.js)');
    console.log('3. Copy your connection string and add it to server/.env:');
    console.log('   MONGO_URI="mongodb+srv://<username>:<password>@cluster.mongodb.net/officegit?retryWrites=true&w=majority"');
    console.log('4. Ensure your IP is whitelisted under Network Access (use 0.0.0.0/0 for anywhere).\n');
    process.exit(0);
  }

  if (uri.includes('<db_password>') || uri.includes('<password>')) {
    console.log('⚠️  PASSWORD PLACEHOLDER DETECTED:');
    console.log('   Your connection string still contains "<db_password>" or "<password>".');
    console.log('   Please replace "<db_password>" (including the angle brackets < >) with your actual database password in server/.env.\n');
    process.exit(1);
  }

  // Mask credentials for display
  const maskedUri = uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
  console.log(`🔍 Testing connection to: ${maskedUri}\n`);

  try {
    const opts = {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    };

    console.log('⏳ Attempting handshake with MongoDB cluster...');
    const startTime = Date.now();
    await mongoose.connect(uri, opts);
    const duration = Date.now() - startTime;

    console.log('\n✅ SUCCESS: Successfully connected to MongoDB Atlas!');
    console.log(`⏱️  Latency: ${duration}ms`);
    console.log(`📂 Connected Database: "${mongoose.connection.name}"`);
    console.log(`🖥️  Host: ${mongoose.connection.host}`);
    console.log('\nYour project is ready to use MongoDB Atlas for persistent storage.\n');

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.log('\n❌ CONNECTION FAILED!');
    console.log(`Error Message: ${err.message}\n`);

    console.log('── Diagnostic Assistance ─────────────────────────────');
    if (err.message.includes('querySrv ENOTFOUND') || err.message.includes('ENOTFOUND')) {
      console.log('🔍 Issue: Cluster hostname could not be found.');
      console.log('💡 Fix:');
      console.log('   1. Verify your cluster is active and not deleted/paused in MongoDB Atlas.');
      console.log('   2. Double check the cluster URL (e.g., cluster0.xxxxx.mongodb.net).');
      console.log('   3. If your local ISP blocks SRV DNS queries, try using Google DNS (8.8.8.8) or Cloudflare (1.1.1.1).');
    } else if (err.message.includes('AuthenticationFailed') || err.message.includes('bad auth')) {
      console.log('🔍 Issue: Invalid database username or password.');
      console.log('💡 Fix:');
      console.log('   1. Check your credentials in Atlas -> Database Access.');
      console.log('   2. If your password has special characters (e.g. #, @, %, &), they MUST be URL-encoded:');
      console.log('      "#" -> "%23",  "@" -> "%40",  "%" -> "%25",  "&" -> "%26"');
    } else if (err.message.includes('timed out') || err.message.includes('serverSelectionTimeoutMS')) {
      console.log('🔍 Issue: Connection timed out.');
      console.log('💡 Fix:');
      console.log('   1. Go to MongoDB Atlas -> Security -> Network Access.');
      console.log('   2. Click "Add IP Address" -> Click "Allow Access From Anywhere" (0.0.0.0/0).');
      console.log('   3. Confirm the change and wait ~60 seconds for Atlas to update firewall rules.');
    } else {
      console.log('🔍 General troubleshooting:');
      console.log('   Verify your connection string matches the format provided by MongoDB Atlas drivers.');
    }
    console.log('──────────────────────────────────────────────────────\n');

    process.exit(1);
  }
}

testConnection();
