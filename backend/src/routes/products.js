const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const { encodeCursor, decodeCursor } = require('../utils/cursor');

const router = express.Router();

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;


router.get('/products', async (req, res) => {
  try {
    const { category, cursor } = req.query;

    let limit = parseInt(req.query.limit, 10);
    if (!Number.isFinite(limit) || limit <= 0) limit = DEFAULT_LIMIT;
    limit = Math.min(limit, MAX_LIMIT);

    const decodedCursor = decodeCursor(cursor);

    // Build the filter step by step so it stays readable.
    const filter = {};

    if (category) {
      filter.category = category;
    }

    if (decodedCursor) {
      filter.$or = [
        { createdAt: { $lt: decodedCursor.createdAt } },
        {
          createdAt: decodedCursor.createdAt,
          _id: { $lt: new mongoose.Types.ObjectId(decodedCursor.id) },
        },
      ];
    }

    // Fetch one extra row beyond `limit` so we can tell whether there's
    // a next page without a separate COUNT query (which would be slow
    // at 200k+ rows and also racy under concurrent writes).
    const docs = await Product.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = docs.length > limit;
    const page = hasMore ? docs.slice(0, limit) : docs;

    const nextCursor = hasMore ? encodeCursor(page[page.length - 1]) : null;

    res.json({
      products: page,
      nextCursor,
      hasMore,
    });
  } catch (err) {
    console.error('[GET /api/products] error:', err);
    res.status(500).json({ error: 'Failed to fetch products.' });
  }
});


router.get('/categories', async (req, res) => {
  try {
    const categories = await Product.distinct('category');
    res.json({ categories: categories.sort() });
  } catch (err) {
    console.error('[GET /api/categories] error:', err);
    res.status(500).json({ error: 'Failed to fetch categories.' });
  }
});

module.exports = router;
