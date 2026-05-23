// In-memory store for rate limiting
// Map<user_id, { windowStart: number, acceptedCount: number, rejectedCount: number }>
export const rateLimitStore = new Map();

// In-memory store for product catalog
// Map<product_id, ProductObject>
export const productStore = new Map();

// Array of product_ids to maintain insertion order and for fast pagination
export const productIds = [];

// Set of SKUs for O(1) uniqueness check
export const skuSet = new Set();
