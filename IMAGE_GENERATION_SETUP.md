# 🎨 Neutral Brand — Automated Image Generation Setup

## Quick Start

```bash
cd /Users/ramanraghav/nude-clothing-brand

# 1. Install dependencies
npm install sharp openai replicate dotenv

# 2. Copy env template and add your API keys
cp .env.example .env
# Edit .env with your keys (see below)

# 3. Test run (dry run - no files written)
node generate-images.js --dry-run

# 4. Generate with OpenAI DALL-E 3 (high quality)
node generate-images.js

# 5. Or generate with Replicate Flux (faster/cheaper)
node generate-images.js --replicate

# 6. Generate specific products only
node generate-images.js PROD-011 PROD-012

# 7. With cloud upload (Cloudinary)
node generate-images.js --cloudinary

# 8. With cloud upload (AWS S3)
node generate-images.js --s3
```

---

## 🔑 Required API Keys

### Option A: OpenAI DALL-E 3 (Recommended — Best Quality)
1. Go to https://platform.openai.com/api-keys
2. Create new secret key
3. Add to `.env`:
   ```
   OPENAI_API_KEY=sk-your-key-here
   ```
   **Cost:** ~$0.08/image (HD 1024x1024)

### Option B: Replicate (Flux 1.1 Pro — Faster/Cheaper)
1. Go to https://replicate.com/account/api-tokens
2. Create token
3. Add to `.env`:
   ```
   REPLICATE_API_TOKEN=r8_your-token-here
   ```
   **Cost:** ~$0.04/image

---

## ☁️ Optional: Cloud Storage/CDN

### Cloudinary (Recommended — Auto-optimization + CDN)
1. Sign up at https://cloudinary.com
2. Get credentials from Dashboard
3. Add to `.env`:
   ```
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret
   ```

### AWS S3
1. Create S3 bucket
2. Create IAM user with S3 write permissions
3. Add to `.env`:
   ```
   AWS_ACCESS_KEY_ID=your-access-key
   AWS_SECRET_ACCESS_KEY=your-secret-key
   AWS_REGION=us-east-1
   AWS_S3_BUCKET=your-bucket-name
   ```

---

## 📁 What the Script Does

### 1. **Analyzes Your Brand Aesthetic**
- Reads your `styles.css` color palette (jet black `#111`, warm alabaster `#FAF9F6`, etc.)
- Uses your "luxury minimalist, Zara/Dior/Nike inspired" style keywords
- Applies consistent negative prompts (no bright colors, no watermarks, etc.)

### 2. **Generates On-Brand Images**
- Each product (PROD-011 through PROD-021) has a tailored prompt
- Prompts describe the exact combo: "oversized beige tee + black jeans", etc.
- Uses DALL-E 3 HD or Flux 1.1 Pro for premium quality

### 3. **Optimizes for Web (Sharp)**
| Variant | Dimensions | Format | Quality | Use Case |
|---------|------------|--------|---------|----------|
| `card` | 800×1000 | WebP | 82% | Product listings, category pages |
| `hero` | 1200×1500 | WebP | 85% | Product detail page, zoom |
| `thumb` | 400×500 | WebP | 75% | Cart, admin, quick view |

Files saved to `public/generated/` with names like `PROD-011-card.webp`

### 4. **Updates products.json Automatically**
```json
{
  "id": "PROD-011",
  "image": "/generated/PROD-011-card.webp",
  "images": {
    "card": "/generated/PROD-011-card.webp",
    "hero": "/generated/PROD-011-hero.webp",
    "thumb": "/generated/PROD-011-thumb.webp"
  }
}
```

### 5. **Optional Cloud Upload**
- Uploads to Cloudinary or S3
- Returns CDN URLs for production use

---

## 🎯 Your Current Products (11 combos @ ₹499)

| ID | Name | Category |
|----|------|----------|
| PROD-011 | Neutral Oversized Tee + White Shorts | women |
| PROD-012 | Neutral Oversized Tee + Black Jeans | women |
| PROD-013 | Neutral Oversized Tee + Beige Culottes | women |
| PROD-014 | Neutral Oversized Tee + Black Culottes | women |
| PROD-015 | Neutral Oversized Tee + Black Trousers | unisex |
| PROD-016 | Neutral Oversized Tee + Beige Wide-Leg Pants | unisex |
| PROD-017 | Neutral Oversized Tee + Beige Straight Pants | unisex |
| PROD-018 | Neutral Oversized Tee + Beige Skinny Pants | unisex |
| PROD-019 | Neutral Oversized Tee + Black Skinny Pants | unisex |
| PROD-020 | Neutral Oversized Tee + Black Slim Pants | unisex |
| PROD-021 | Neutral Oversized Tee + Beige Relaxed Pants | unisex |

---

## 🔧 Customizing Prompts

Edit `PRODUCT_PROMPTS` in `generate-images.js` to adjust:
- Lighting style
- Background
- Composition
- Model/flat-lay preference

The brand aesthetic keywords are in `BRAND.styleKeywords` — matches your CSS exactly.

---

## 🚀 Deploy to Render

After generating images locally:
1. Commit the new `public/generated/` files
2. Push to GitHub → Render auto-deploys
3. Or use `--cloudinary`/`--s3` for CDN-hosted images in production

---

## 📝 Example Runs

```bash
# Generate all 11 products with DALL-E 3
node generate-images.js

# Generate only women's products with Replicate Flux
node generate-images.js --replicate PROD-011 PROD-012 PROD-013 PROD-014

# Full pipeline: generate + optimize + upload to Cloudinary + update JSON
node generate-images.js --cloudinary

# Dry run to see what would happen
node generate-images.js --dry-run
```

---

## ⚡ Pro Tips

1. **Batch generation**: Run in batches of 3-4 to avoid rate limits
2. **Review before commit**: Check `public/generated/` images before pushing
3. **Use Cloudinary**: Free tier gives 25GB bandwidth/month + auto WebP/AVIF
4. **Fallback**: Keep original images in `public/combos/` as backup
5. **Regenerate**: Delete `public/generated/PROD-XXX-*.webp` and re-run for specific products