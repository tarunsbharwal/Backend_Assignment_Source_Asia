import express from 'express';
import rateLimitRouter from './routes/rateLimit.js';
import productsRouter from './routes/products.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON bodies
app.use(express.json());

// Part 1: Rate-limited API
app.use('/', rateLimitRouter);

// Part 2: Product Catalog with media
app.use('/products', productsRouter);

// Basic error handling for malformed JSON
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Bad Request: Invalid JSON' });
  }
  next();
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
