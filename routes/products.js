import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { productStore, productIds, skuSet } from '../store.js';

const router = express.Router();

const MAX_URLS_PER_ARRAY = 20;
const MAX_URL_LENGTH = 2048;

function isValidUrl(urlString) {
  if (typeof urlString !== 'string') return false;
  if (urlString.length > MAX_URL_LENGTH) return false;
  try {
    const url = new URL(urlString);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (e) {
    return false;
  }
}

function validateUrls(urls) {
  if (!Array.isArray(urls)) return false;
  if (urls.length > MAX_URLS_PER_ARRAY) return false;
  return urls.every(isValidUrl);
}

// POST /products
router.post('/', (req, res) => {
  const { name, sku, image_urls = [], video_urls = [] } = req.body;

  if (!name || typeof name !== 'string' || name.trim() === '') {
    return res.status(400).json({ error: 'name is required and must be a non-empty string' });
  }

  if (!sku || typeof sku !== 'string' || sku.trim() === '') {
    return res.status(400).json({ error: 'sku is required and must be a non-empty string' });
  }

  if (!validateUrls(image_urls)) {
    return res.status(400).json({ error: `image_urls must be an array of valid URLs, max length ${MAX_URLS_PER_ARRAY}, each up to ${MAX_URL_LENGTH} chars` });
  }

  if (!validateUrls(video_urls)) {
    return res.status(400).json({ error: `video_urls must be an array of valid URLs, max length ${MAX_URLS_PER_ARRAY}, each up to ${MAX_URL_LENGTH} chars` });
  }

  if (skuSet.has(sku)) {
    return res.status(409).json({ error: 'Conflict: sku already exists' });
  }

  const id = uuidv4();
  const product = {
    id,
    name: name.trim(),
    sku: sku.trim(),
    image_urls,
    video_urls,
    created_at: new Date().toISOString()
  };

  productStore.set(id, product);
  productIds.push(id);
  skuSet.add(product.sku);

  return res.status(201).json(product);
});

// GET /products
router.get('/', (req, res) => {
  // Pagination
  const limit = parseInt(req.query.limit, 10) || 20;
  const offset = parseInt(req.query.offset, 10) || 0;

  if (limit < 0 || offset < 0) {
    return res.status(400).json({ error: 'limit and offset must be non-negative integers' });
  }

  const maxLimit = 100;
  const actualLimit = Math.min(limit, maxLimit);

  // Fast slice using the array of IDs
  const pageIds = productIds.slice(offset, offset + actualLimit);

  // Map to summary objects without serializing large media arrays
  const items = pageIds.map(id => {
    const p = productStore.get(id);
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      image_count: p.image_urls.length,
      video_count: p.video_urls.length,
      created_at: p.created_at,
      thumbnail_url: p.image_urls.length > 0 ? p.image_urls[0] : null
    };
  });

  return res.status(200).json({
    items,
    total: productIds.length,
    limit: actualLimit,
    offset
  });
});

// GET /products/:id
router.get('/:id', (req, res) => {
  const { id } = req.params;
  const product = productStore.get(id);

  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }

  return res.status(200).json(product);
});

// POST /products/:id/media
router.post('/:id/media', (req, res) => {
  const { id } = req.params;
  const { image_urls, video_urls } = req.body;

  const product = productStore.get(id);
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }

  if (image_urls === undefined && video_urls === undefined) {
    return res.status(400).json({ error: 'At least one of image_urls or video_urls must be provided' });
  }

  const newImages = image_urls || [];
  const newVideos = video_urls || [];

  if (!validateUrls(newImages)) {
    return res.status(400).json({ error: `image_urls must be an array of valid URLs, max length ${MAX_URLS_PER_ARRAY}, each up to ${MAX_URL_LENGTH} chars` });
  }

  if (!validateUrls(newVideos)) {
    return res.status(400).json({ error: `video_urls must be an array of valid URLs, max length ${MAX_URLS_PER_ARRAY}, each up to ${MAX_URL_LENGTH} chars` });
  }

  if (newImages.length === 0 && newVideos.length === 0) {
    return res.status(400).json({ error: 'No media provided' });
  }

  // Enforce total limits per product if necessary, but the prompt says
  // "Enforce a maximum number of URLs per request". So appending 20 at a time is fine.
  
  product.image_urls.push(...newImages);
  product.video_urls.push(...newVideos);

  return res.status(200).json(product);
});

export default router;
