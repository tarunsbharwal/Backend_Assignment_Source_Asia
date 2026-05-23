async function runTests() {
  console.log('Testing Products API...');
  
  // 1. Create a product
  const createRes = await fetch('http://localhost:3000/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Product',
      sku: 'TEST-001',
      image_urls: ['https://example.com/img1.jpg']
    })
  });
  
  if (createRes.status !== 201) {
    console.error('Failed to create product:', await createRes.text());
    return;
  }
  
  const product = await createRes.json();
  console.log('Product created:', product.id);
  
  // 2. Duplicate SKU
  const dupRes = await fetch('http://localhost:3000/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Dup', sku: 'TEST-001' })
  });
  
  if (dupRes.status !== 409) {
    console.error('Expected 409 for dup SKU, got', dupRes.status);
    return;
  }
  console.log('Duplicate SKU rejected correctly');
  
  // 3. Add Media
  const mediaRes = await fetch(`http://localhost:3000/products/${product.id}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      video_urls: ['https://example.com/vid1.mp4']
    })
  });
  
  if (mediaRes.status !== 200) {
    console.error('Failed to add media:', await mediaRes.text());
    return;
  }
  console.log('Media added correctly');
  
  // 4. Get product list
  const listRes = await fetch('http://localhost:3000/products?limit=10&offset=0');
  const listData = await listRes.json();
  console.log('Product list:', listData);
  if (listData.items[0].image_count !== 1 || listData.items[0].video_count !== 1) {
    console.error('List did not summarize media correctly');
  }
  if (listData.items[0].image_urls) {
    console.error('List included full media arrays!');
  }
  
  console.log('All tests passed.');
}

runTests();
