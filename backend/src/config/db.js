const mongoose = require('mongoose');


async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Create a .env file (see .env.example) ' +
      'with your MongoDB Atlas connection string.'
    );
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    
    maxPoolSize: 10,
  });

  console.log(`[db] connected to MongoDB: ${mongoose.connection.name}`);

  mongoose.connection.on('error', (err) => {
    console.error('[db] connection error:', err);
  });

  return mongoose.connection;
}

module.exports = { connectDB };
