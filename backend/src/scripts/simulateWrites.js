

require('dotenv').config();
const { connectDB } = require('../config/db');
const Product = require('../models/Product');
const mongoose = require('mongoose');

function parseArg(name, fallback) {
  const arg = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!arg) return fallback;
  return parseInt(arg.split('=')[1], 10);
}

const INSERT_COUNT = parseArg('inserts', 50);
const UPDATE_COUNT = parseArg('updates', 50);

const CATEGORIES = [
  'Electronics', 'Home & Kitchen', 'Clothing', 'Books', 'Sports & Outdoors',
  'Toys & Games', 'Beauty & Personal Care', 'Automotive', 'Grocery',
  'Office Supplies', 'Pet Supplies', 'Garden & Outdoor',
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomPrice() {
  return Math.round((1 + Math.random() * 998) * 100) / 100;
}

async function run() {
  await connectDB();

  // --- 1. Insert brand-new products (simulates new catalog items arriving) ---
  const now = new Date();
  const newProducts = Array.from({ length: INSERT_COUNT }, (_, i) => ({
    name: `LIVE-INSERTED Product #${i + 1}`,
    category: pick(CATEGORIES),
    price: randomPrice(),
    createdAt: now,
    updatedAt: now,
  }));

  await Product.insertMany(newProducts, { ordered: false });
  console.log(`[simulate] Inserted ${INSERT_COUNT} brand-new products at ${now.toISOString()}`);

  // --- 2. Update random EXISTING products (simulates price/edits) ---
  // Pick random existing docs (excluding the ones we just inserted) and
  // bump their price + updatedAt, WITHOUT touching createdAt.
  const sample = await Product.aggregate([
    { $match: { name: { $not: /^LIVE-INSERTED/ } } },
    { $sample: { size: UPDATE_COUNT } },
    { $project: { _id: 1 } },
  ]);

  // Update each sampled product individually with a fresh random price.
 
  const updateTimestamp = new Date();
  const bulkOps = sample.map((doc) => ({
    updateOne: {
      filter: { _id: doc._id },
      update: {
        $set: {
          price: randomPrice(),
          updatedAt: updateTimestamp,
          // createdAt is deliberately NOT included here - it must never
          // change on an update, since the feed's sort order (and the
          // pagination correctness guarantee) depends on it staying fixed.
        },
      },
    },
  }));

  if (bulkOps.length === 0) {
    console.log('[simulate] No existing products found to update.');
  } else {
    const updateResult = await Product.bulkWrite(bulkOps);
    console.log(
      `[simulate] Updated ${updateResult.modifiedCount} existing products ` +
      `(price + updatedAt changed, createdAt left untouched -> their position ` +
      `in the newest-first feed does not change).`
    );
  }

  await mongoose.connection.close();
  process.exit(0);
}

run().catch((err) => {
  console.error('[simulate] Failed:', err);
  process.exit(1);
});
