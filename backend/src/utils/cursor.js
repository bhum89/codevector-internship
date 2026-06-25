/**
 * Encodes a product's sort key into an opaque cursor string.
 * @param {{ createdAt: Date, _id: any }} product
 * @returns {string} base64-encoded cursor
 */
function encodeCursor(product) {
  const payload = JSON.stringify({
    createdAt: new Date(product.createdAt).toISOString(),
    id: String(product._id),
  });
  return Buffer.from(payload, 'utf8').toString('base64');
}

/**
 * Decodes an opaque cursor string back into { createdAt, id }.
 * Returns null for missing/invalid cursors (treated as "first page").
 * @param {string|undefined} cursor
 */
function decodeCursor(cursor) {
  if (!cursor) return null;

  try {
    const json = Buffer.from(cursor, 'base64').toString('utf8');
    const parsed = JSON.parse(json);

    if (!parsed.createdAt || !parsed.id) return null;

    const createdAt = new Date(parsed.createdAt);
    if (isNaN(createdAt.getTime())) return null;

    return { createdAt, id: parsed.id };
  } catch (err) {
    // Malformed cursor (tampered with, corrupted, or from an old API
    // version) - treat as "no cursor", i.e. start from the first page,
    // rather than crashing the request.
    return null;
  }
}

module.exports = { encodeCursor, decodeCursor };
