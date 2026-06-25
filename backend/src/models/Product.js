const mongoose = require('mongoose');

/**
 * Product schema.
 *
 * Design notes (important for the pagination strategy below):
 *
 * - We rely on Mongo's auto-generated `_id` (an ObjectId) as a tiebreaker
 *   for sorting. ObjectIds are unique and roughly time-ordered, which makes
 *   them a perfect secondary sort key when many products share the exact
 *   same `createdAt` timestamp (very likely at 200k+ scale from a bulk seed).
 *
 * - `createdAt` is a real field we set ourselves (not Mongoose's automatic
 *   timestamps), because we need full control over it during seeding
 *   (e.g. spreading 200k rows across a wide time range) and because the
 *   pagination cursor is built directly from this field.
 *
 * - `updatedAt` is tracked separately and is NOT part of the main feed's
 *   sort order. This is a deliberate choice: editing an existing product
 *   (e.g. changing its price) must not change its position in the
 *   "newest first" list. If it did, a product you already paged past
 *   could jump back above your current page and you'd see it twice -
 *   or worse, a product could jump below you and you'd never see the
 *   edit. Keeping the sort key (createdAt, _id) immutable for existing
 *   rows is what gives us the "no duplicates, no missing items" guarantee
 *   even while writes are happening concurrently.
 */
const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      required: true,
      // No standalone index here on purpose: the compound index below,
      // { category: 1, createdAt: -1, _id: -1 }, already covers any
      // query that filters on `category` alone (a compound index serves
      // queries on its leading prefix). A separate single-field index
      // would be redundant - extra write overhead on every insert/update
      // with no query it serves better than the compound index already does.
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    createdAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    // We manage createdAt/updatedAt ourselves above, so disable
    // Mongoose's automatic timestamps to avoid confusion/overwrites.
    timestamps: false,
    versionKey: false,
  }
);

/**
 * Compound index for the main "browse all, newest first" feed.
 * Supports: sort by (createdAt desc, _id desc) AND the keyset
 * WHERE clause used for cursor pagination, without a full scan.
 */
productSchema.index({ createdAt: -1, _id: -1 });

/**
 * Compound index for "browse within a category, newest first".
 * Mongo can use the leading `category` field for the equality filter
 * and the trailing (createdAt, _id) for the sort + cursor range, all
 * in a single index scan - this is the index that makes filtered
 * pagination just as fast as unfiltered pagination.
 */
productSchema.index({ category: 1, createdAt: -1, _id: -1 });

module.exports = mongoose.model('Product', productSchema);
