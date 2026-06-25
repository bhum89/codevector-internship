
require('dotenv').config();
const { connectDB } = require('../config/db');
const Product = require('../models/Product');
const mongoose = require('mongoose');

const TOTAL_PRODUCTS = 200_000;
const BATCH_SIZE = 5_000;

const CATEGORIES = [
  'Electronics',
  'Home & Kitchen',
  'Clothing',
  'Books',
  'Sports & Outdoors',
  'Toys & Games',
  'Beauty & Personal Care',
  'Automotive',
  'Grocery',
  'Office Supplies',
  'Pet Supplies',
  'Garden & Outdoor',
];


const CATEGORY_WEIGHTS = [22, 15, 14, 5, 10, 8, 9, 6, 4, 3, 2, 2];

const ADJECTIVES = [
  'Premium', 'Classic', 'Compact', 'Wireless', 'Heavy-Duty', 'Eco-Friendly',
  'Portable', 'Deluxe', 'Essential', 'Advanced', 'Rustic', 'Modern',
  'Lightweight', 'Professional', 'Everyday', 'Limited Edition', 'Smart',
  'Organic', 'Durable', 'Travel-Size',
];

const NOUNS = [
  'Backpack', 'Blender', 'Notebook', 'Headphones', 'Water Bottle', 'Desk Lamp',
  'Running Shoes', 'Coffee Maker', 'Yoga Mat', 'Sunglasses', 'Phone Case',
  'Wallet', 'Bluetooth Speaker', 'Office Chair', 'Garden Hose', 'Cat Bed',
  'Tool Kit', 'Throw Blanket', 'Cutting Board', 'Sticker Pack', 'Power Bank',
  'Picture Frame', 'Hiking Boots', 'Board Game', 'Skin Serum',
];

function pickWeighted(items, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomPrice() {
  // Price between 1.00 and 999.99, two decimal places.
  return Math.round((1 + Math.random() * 998) * 100) / 100;
}

function randomName() {
  return `${pick(ADJECTIVES)} ${pick(NOUNS)}`;
}


 
function buildTimestampPool(poolSize) {
  const now = Date.now();
  const twoYearsMs = 2 * 365 * 24 * 60 * 60 * 1000;
  const pool = [];
  for (let i = 0; i < poolSize; i++) {
    const offset = Math.floor(Math.random() * twoYearsMs);
    pool.push(new Date(now - offset));
  }
  return pool;
}

async function seed() {
  await connectDB();

  const existingCount = await Product.countDocuments();
  if (existingCount > 0) {
    console.log(
      `[seed] Collection already has ${existingCount} documents. ` +
      `Drop the collection first if you want a fresh seed (see README).`
    );
    process.exit(0);
  }

  console.log(`[seed] Generating ${TOTAL_PRODUCTS} products in memory...`);

  // Pool of ~2,000 distinct timestamps reused across 200,000 products
  // means, on average, ~100 products share each exact timestamp -
  // a deliberate stress test for the (createdAt, _id) tiebreaker.
  const timestampPool = buildTimestampPool(2_000);

  const startGen = Date.now();
  let inserted = 0;
  let batch = [];

  for (let i = 0; i < TOTAL_PRODUCTS; i++) {
    const createdAt = pick(timestampPool);

    batch.push({
      name: randomName(),
      category: pickWeighted(CATEGORIES, CATEGORY_WEIGHTS),
      price: randomPrice(),
      createdAt,
      // On initial seed, updatedAt == createdAt (never edited yet).
      updatedAt: createdAt,
    });

    if (batch.length === BATCH_SIZE) {
      await Product.insertMany(batch, { ordered: false });
      inserted += batch.length;
      console.log(`[seed] Inserted ${inserted} / ${TOTAL_PRODUCTS}`);
      batch = [];
    }
  }

  // Insert any remaining documents that didn't fill a full batch.
  if (batch.length > 0) {
    await Product.insertMany(batch, { ordered: false });
    inserted += batch.length;
    console.log(`[seed] Inserted ${inserted} / ${TOTAL_PRODUCTS}`);
  }

  const elapsedSec = ((Date.now() - startGen) / 1000).toFixed(1);
  console.log(`[seed] Done. Inserted ${inserted} products in ${elapsedSec}s.`);

  await mongoose.connection.close();
  process.exit(0);
}

seed().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
