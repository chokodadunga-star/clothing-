#!/usr/bin/env node
/**
 * 🎨 Neutral Brand — Automated Image Generation & Optimization
 * ============================================================
 * Generates on-brand product images using AI, optimizes them for web,
 * and integrates them into the product catalog.
 *
 * Prerequisites:
 *   npm install sharp openai replicate dotenv
 *
 * API Keys needed in .env:
 *   OPENAI_API_KEY=sk-...          # For DALL-E 3
 *   REPLICATE_API_TOKEN=r8_...     # Alternative: for Flux/SDXL on Replicate
 *   # Optional cloud upload:
 *   CLOUDINARY_CLOUD_NAME=xxx
 *   CLOUDINARY_API_KEY=xxx
 *   CLOUDINARY_API_SECRET=xxx
 *   # Or AWS S3:
 *   AWS_ACCESS_KEY_ID=xxx
 *   AWS_SECRET_ACCESS_KEY=xxx
 *   AWS_REGION=us-east-1
 *   AWS_S3_BUCKET=your-bucket
 */

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import OpenAI from 'openai';
import Replicate from 'replicate';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const COMBOS_DIR = path.join(PUBLIC_DIR, 'combos');
const GENERATED_DIR = path.join(PUBLIC_DIR, 'generated');
const PRODUCTS_FILE = path.join(PUBLIC_DIR, 'data', 'products.json');

// ============================================================
// ★ BRAND AESTHETIC CONFIG — matches your styles.css
// ============================================================
const BRAND = {
  name: 'Neutral',
  tagline: 'Neutral Is The New Luxury',
  palette: {
    primary: '#111111',       // Jet black
    secondary: '#FAF9F6',     // Warm alabaster
    bgDark: '#FAF9F6',
    bgDarker: '#F4F2EE',
    textDark: '#111111',
    textMuted: '#6E6E73',
    accent: '#111111',
    success: '#3E5C46',
    border: '#E5E5E5',
  },
  styleKeywords: [
    'luxury minimalist fashion photography',
    'neutral beige tones',
    'clean studio lighting',
    'high-end editorial aesthetic',
    'Zara Dior Nike inspired',
    'premium cotton texture visible',
    'minimalist composition',
    'soft natural shadows',
    'professional product photography',
    '4k, 8k, ultra detailed',
  ],
  negativePrompt: [
    'bright colors', 'neon', 'saturated', 'cartoon', 'illustration',
    'watermark', 'text', 'logo', 'branding', 'busy background',
    'cluttered', 'low quality', 'blurry', 'grainy', 'overexposed',
    'harsh shadows', 'colorful', 'vibrant', 'patterned background',
  ].join(', '),
};

// ============================================================
// ★ IMAGE SPECS — optimized for web
// ============================================================
const IMAGE_SPECS = {
  // Main product card image (used in listings)
  card: { width: 800, height: 1000, format: 'webp', quality: 82 },
  // Hero/zoom image (product page)
  hero: { width: 1200, height: 1500, format: 'webp', quality: 85 },
  // Thumbnail (cart, admin)
  thumb: { width: 400, height: 500, format: 'webp', quality: 75 },
};

// ============================================================
// ★ PRODUCT PROMPTS — tailored per combo
// ============================================================
const PRODUCT_PROMPTS = {
  'PROD-011': {
    prompt: 'Luxury oversized beige cotton t-shirt paired with crisp white tailored shorts, laid flat on warm alabaster background, minimalist composition, premium fabric texture visible, soft natural studio lighting, editorial fashion photography',
  },
  'PROD-012': {
    prompt: 'Elegant oversized beige cotton tee with sleek black high-waisted jeans, folded neatly on warm off-white surface, refined minimalism, soft cotton and denim textures, professional product photography, neutral luxury aesthetic',
  },
  'PROD-013': {
    prompt: 'Sophisticated oversized beige tee with flowing beige wide-leg culottes, draped gracefully on alabaster backdrop, monochromatic neutral palette, modern elegance, fabric movement captured, high-end fashion editorial style',
  },
  'PROD-014': {
    prompt: 'Chic oversized beige cotton tee paired with tailored black culottes, bold contrast on warm neutral background, clean lines, premium cotton texture, minimalist luxury fashion photography, studio lighting',
  },
  'PROD-015': {
    prompt: 'Versatile oversized beige tee with tailored black slim trousers, refined unisex styling on alabaster surface, minimalist composition, fabric details sharp, premium neutral wardrobe essential, editorial quality',
  },
  'PROD-016': {
    prompt: 'Modern oversized beige tee with airy beige wide-leg pants, contemporary relaxed fit on warm off-white background, flowing silhouette, soft fabric texture, neutral tone-on-tone luxury, professional product shot',
  },
  'PROD-017': {
    prompt: 'Elegant oversized beige tee with classic beige straight-leg pants, timeless appeal on alabaster backdrop, tailored fit, neutral spectrum harmony, premium cotton, minimalist fashion photography, 8k detail',
  },
  'PROD-018': {
    prompt: 'Refined oversized beige tee with slim beige skinny pants, modern sophistication on warm neutral surface, form-fitting silhouette, fabric texture visible, understated luxury, editorial product photography',
  },
  'PROD-019': {
    prompt: 'Bold oversized beige cotton tee with sleek black skinny pants, edgy minimalism on alabaster background, high contrast neutral pairing, tapered fit, premium textures, high-end fashion editorial aesthetic',
  },
  'PROD-020': {
    prompt: 'Modern oversized beige tee with sleek black slim-fit pants, refined edge on warm off-white surface, contemporary tailoring, cotton and technical fabric textures, neutral luxury, professional studio shot',
  },
  'PROD-021': {
    prompt: 'Effortless oversized beige tee with relaxed beige pants, understated luxury on alabaster backdrop, loose comfortable fit, monochromatic neutral elegance, soft fabric drape, premium minimalist photography',
  },
};

// ============================================================
// ★ INIT CLIENTS
// ============================================================
const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;
const replicate = process.env.REPLICATE_API_TOKEN ? new Replicate({ auth: process.env.REPLICATE_API_TOKEN }) : null;

function log(msg, type = 'info') {
  const prefix = { info: 'ℹ️', success: '✅', error: '❌', warn: '⚠️', gen: '🎨', opt: '🗜️' }[type] || '•';
  console.log(`${prefix}  ${msg}`);
}

async function ensureDirs() {
  await fs.promises.mkdir(GENERATED_DIR, { recursive: true });
  await fs.promises.mkdir(COMBOS_DIR, { recursive: true });
}

// ============================================================
// ★ GENERATE WITH DALL-E 3
// ============================================================
async function generateWithDalle(productId, customPrompt) {
  if (!openai) throw new Error('OPENAI_API_KEY not set');
  const basePrompt = PRODUCT_PROMPTS[productId]?.prompt || customPrompt;
  const fullPrompt = `${basePrompt}, ${BRAND.styleKeywords.join(', ')}`;

  log(`Generating with DALL-E 3: ${productId}`, 'gen');
  const response = await openai.images.generate({
    model: 'dall-e-3',
    prompt: fullPrompt,
//     negative_prompt: BRAND.negativePrompt,
    size: '1024x1024',
    quality: 'hd',
    n: 1,
//     response_format: 'b64_json',
  });
  const imgRes = await fetch(response.data[0].url); return Buffer.from(await imgRes.arrayBuffer());
}

// ============================================================
// ★ GENERATE WITH REPLICATE (Flux/SDXL)
// ============================================================
async function generateWithReplicate(productId, customPrompt) {
  if (!replicate) throw new Error('REPLICATE_API_TOKEN not set');
  const basePrompt = PRODUCT_PROMPTS[productId]?.prompt || customPrompt;
  const fullPrompt = `${basePrompt}, ${BRAND.styleKeywords.join(', ')}`;

  log(`Generating with Replicate (Flux): ${productId}`, 'gen');
  const output = await replicate.run('black-forest-labs/flux-1.1-pro', {
    input: {
      prompt: fullPrompt,
      negative_prompt: BRAND.negativePrompt,
      aspect_ratio: '4:5',
      output_format: 'webp',
      output_quality: 90,
      num_inference_steps: 30,
    },
  });
  // Replicate returns URL(s), fetch the image
  const res = await fetch(output[0]);
  return Buffer.from(await res.arrayBuffer());
}

// ============================================================
// ★ OPTIMIZE & RESIZE WITH SHARP
// ============================================================
async function optimizeImage(inputBuffer, productId, variant = 'card') {
  const spec = IMAGE_SPECS[variant];
  const outputName = `${productId}-${variant}.webp`;
  const outputPath = path.join(GENERATED_DIR, outputName);

  await sharp(inputBuffer)
    .resize(spec.width, spec.height, {
      fit: 'cover',
      position: 'center',
      kernel: sharp.kernel.lanczos3,
    })
    .webp({ quality: spec.quality, effort: 6 })
    .toFile(outputPath);

  const stats = await fs.promises.stat(outputPath);
  log(`Optimized ${variant}: ${outputName} (${(stats.size/1024).toFixed(1)} KB)`, 'opt');
  return `/generated/${outputName}`;
}

// ============================================================
// ★ OPTIONAL: UPLOAD TO CLOUDINARY
// ============================================================
async function uploadToCloudinary(localPath, publicId) {
  if (!process.env.CLOUDINARY_CLOUD_NAME) return null;
  const cloudinary = (await import('cloudinary')).v2;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  const result = await cloudinary.uploader.upload(localPath, {
    public_id: `neutral-brand/${publicId}`,
    folder: 'neutral-brand',
    resource_type: 'image',
  });
  log(`Uploaded to Cloudinary: ${result.secure_url}`, 'success');
  return result.secure_url;
}

// ============================================================
// ★ OPTIONAL: UPLOAD TO AWS S3
// ============================================================
async function uploadToS3(localPath, key) {
  if (!process.env.AWS_S3_BUCKET) return null;
  const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
  const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
  const client = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });
  const fileContent = await fs.promises.readFile(localPath);
  await client.send(new PutObjectCommand({
    Bucket: process.env.AWS_S3_BUCKET,
    Key: `neutral-brand/${key}`,
    Body: fileContent,
    ContentType: 'image/webp',
    CacheControl: 'public, max-age=31536000',
  }));
  const url = `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/neutral-brand/${key}`;
  log(`Uploaded to S3: ${url}`, 'success');
  return url;
}

// ============================================================
// ★ UPDATE PRODUCTS.JSON
// ============================================================
async function updateProductsJson(imageMap) {
  const products = JSON.parse(await fs.promises.readFile(PRODUCTS_FILE, 'utf8'));
  let updated = 0;
  for (const product of products) {
    if (imageMap[product.id]) {
      product.image = imageMap[product.id].card;
      product.images = {
        card: imageMap[product.id].card,
        hero: imageMap[product.id].hero,
        thumb: imageMap[product.id].thumb,
      };
      updated++;
    }
  }
  await fs.promises.writeFile(PRODUCTS_FILE, JSON.stringify(products, null, 2));
  log(`Updated ${updated} products in products.json`, 'success');
}

// ============================================================
// ★ MAIN PIPELINE
// ============================================================
async function main() {
  const args = process.argv.slice(2);
  const onlyIds = args.filter(a => !a.startsWith('--'));
  const useReplicate = args.includes('--replicate');
  const useCloudinary = args.includes('--cloudinary');
  const useS3 = args.includes('--s3');
  const dryRun = args.includes('--dry-run');

  log('🎨 Neutral Brand — Image Generation Pipeline');
  log(`Mode: ${useReplicate ? 'Replicate (Flux)' : 'OpenAI DALL-E 3'}`);
  if (useCloudinary) log('Cloud upload: Cloudinary');
  if (useS3) log('Cloud upload: AWS S3');
  if (dryRun) log('DRY RUN - no files written', 'warn');

  await ensureDirs();

  const products = JSON.parse(await fs.promises.readFile(PRODUCTS_FILE, 'utf8'));
  const targetProducts = onlyIds.length
    ? products.filter(p => onlyIds.includes(p.id))
    : products;

  if (targetProducts.length === 0) {
    log('No matching products found', 'error');
    return;
  }

  log(`Processing ${targetProducts.length} product(s)...`);

  const imageMap = {};

  for (const product of targetProducts) {
    try {
      let imageBuffer;
      if (useReplicate) {
        imageBuffer = await generateWithReplicate(product.id);
      } else {
        imageBuffer = await generateWithDalle(product.id);
      }

      if (dryRun) continue;

      // Generate all variants
      const cardPath = await optimizeImage(imageBuffer, product.id, 'card');
      const heroPath = await optimizeImage(imageBuffer, product.id, 'hero');
      const thumbPath = await optimizeImage(imageBuffer, product.id, 'thumb');

      imageMap[product.id] = { card: cardPath, hero: heroPath, thumb: thumbPath };

      // Optional cloud upload
      if (useCloudinary) {
        const localCard = path.join(GENERATED_DIR, `${product.id}-card.webp`);
        await uploadToCloudinary(localCard, `${product.id}-card`);
      }
      if (useS3) {
        const localCard = path.join(GENERATED_DIR, `${product.id}-card.webp`);
        await uploadToS3(localCard, `${product.id}-card.webp`);
      }

      log(`Completed: ${product.name}`, 'success');

    } catch (err) {
      log(`Failed ${product.id}: ${err.message}`, 'error');
    }
  }

  if (!dryRun && Object.keys(imageMap).length > 0) {
    await updateProductsJson(imageMap);
    log('🎉 All done! Check public/generated/ and products.json', 'success');
  }
}

main().catch(err => {
  log(`Fatal: ${err.message}`, 'error');
  process.exit(1);
});