# Source Asia - Backend Assignment

This repository contains the solution for the Source Asia Backend Assignment.

> **Note on Language Choice**: The assignment prompt stated "Go preferred. Node.js is acceptable". Since the Go toolchain was not available in this environment, this solution was built using Node.js and Express.

## How to Run

1. Ensure you have Node.js installed (v18+ recommended).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
The server will start on `http://localhost:3000`.

## Part 1: Rate-limited API

### Design Choices

- **Algorithm**: Used a **Fixed Window** algorithm for simplicity and high performance (using the current minute timestamp `Math.floor(Date.now() / 60000)`). A Rolling Window would be more precise but consumes slightly more memory per user.
- **Success Status**: The `POST /request` endpoint returns `201 Created` with the body `{"message": "Request accepted"}` upon success.
- **Rejection Status**: When the rate limit is exceeded, it returns `429 Too Many Requests`.
- **Stats Endpoint**: For `/stats`, the "total rejected requests" is tracked cumulatively over the lifetime of the process for each user, while the "accepted requests" strictly shows the count for the *current 1-minute window*.

### Example curl commands

```bash
# Accept a request
curl -X POST http://localhost:3000/request \
  -H "Content-Type: application/json" \
  -d '{"user_id": "user123", "payload": {"foo": "bar"}}'

# Get stats
curl http://localhost:3000/stats
```

## Part 2: Product Catalog with media

### Design Choices

- **In-Memory Data Model**: 
  - `productStore`: A Javascript `Map` where keys are product IDs and values are the full product objects. Provides O(1) lookup.
  - `productIds`: An Array that stores just the product IDs in insertion order. This makes pagination (`limit`/`offset`) extremely fast without needing to sort or iterate the entire Map.
  - `skuSet`: A `Set` tracking all SKUs for instantaneous O(1) uniqueness validation.
- **Performance Rule**: To ensure `GET /products` stays fast with thousands of media URLs, the endpoint slices the `productIds` array for pagination, fetches the relevant products, and strips out the `image_urls` and `video_urls` arrays. It returns `image_count` and `video_count` instead.
- **Duplicate SKU Status**: Returns `409 Conflict`.
- **Validation**: Enforces a maximum of 20 URLs per array per request.

### Example curl commands

```bash
# Create product
curl -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{"name": "Widget A", "sku": "SKU-001", "image_urls": ["https://cdn.example.com/img1.jpg"]}'

# List products
curl "http://localhost:3000/products?limit=10&offset=0"

# Get details
curl http://localhost:3000/products/<id-from-create>

# Append media
curl -X POST http://localhost:3000/products/<id-from-create>/media \
  -H "Content-Type: application/json" \
  -d '{"video_urls": ["https://cdn.example.com/demo.mp4"]}'
```

## Production Considerations & Constraints

Because this service relies entirely on in-memory Node.js data structures:
- **Single Instance**: This code only functions correctly when run as a single instance. If deployed across multiple instances (e.g. via Kubernetes or PM2 cluster mode), rate limits and product data will not be shared across instances, leading to inconsistent state.
- **Data Loss**: All state is lost when the Node.js process restarts.

### Migrating to Production (PostgreSQL + CDN)

To move this to a production environment handling high traffic:
1.  **Rate Limiting**: Move the rate limiting state to **Redis** using a rolling window algorithm (e.g. Sorted Sets where score is timestamp). This allows distributed rate limiting across many API instances.
2.  **Product Storage**: Use **PostgreSQL** for the product catalog. 
    - The `products` table would have `id`, `name`, `sku` (UNIQUE constraint).
    - Media URLs could be stored in separate `product_images` and `product_videos` tables with foreign keys to `product_id`, or as `JSONB` array columns if they are strictly strings and rarely need independent querying.
3.  **Performant Listing**: The `GET /products` list query would utilize pagination at the database level (`LIMIT`/`OFFSET`, or better, cursor-based pagination). If media is in separate tables, we can avoid joining them entirely for the list endpoint, or use a `COUNT()` aggregation if we need the media counts.
4.  **CDN Integration**: Instead of accepting raw CDN URLs from the client, a true production API would usually issue pre-signed upload URLs (e.g. AWS S3) to the client. The client uploads directly to the bucket, and the backend verifies the upload and saves the relative path. The CDN sits in front of the bucket.

## Missing Requirements / Limitations
No requirements were missed. All parts (1 and 2) are fully implemented according to the instructions.
