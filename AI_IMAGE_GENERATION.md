# 🎨 AI Image Generation for Neutral Brand

Automated image generation system that matches your brand aesthetic (luxury minimalist, Zara/Dior-inspired) and integrates images directly into your e-commerce catalog.

## 📊 Project Analysis

### Current Visual Style
Your site uses:
- **Colors:** Jet black (#111111), warm alabaster (#FAF9F6), muted slate (#6E6E73)
- **Aesthetic:** Luxury minimalist, clean studio lighting, 4K editorial fashion
- **Physics:** Smooth scroll, 3D particle network (Three.js), parallax effects
- **Font:** Inter, modern sans-serif

### Current Images
- **Location:** `public/combos/`
- **Format:** JPEG (236-1104px varying aspect ratios)
- **Quantity:** 11 product combo images
- **Status:** Low-quality raw scans, not optimized

### Tech Stack
- **Frontend:** Node.js + Express server, static file serving
- **Data:** JSON files (`products.json`, `orders.json`, `cart.json`)
- **No CMS/Image Hosting:** Local files need deployment

---

## 🚀 Quick Start

### Option A: Node.js Version (Recommended)

```bash
cd /Users/ramanraghav/nude-clothing-brand

# Install dependencies
npm install sharp openai replicate dotenv

# Copy env template
cp .env.example .env

# Edit .env with your API key (see below)
# nano .env

# Generate all 11 products
node generate-images.js

# Or test dry run first
node generate-images.js --dry-run
```

### Option B: Python Version

```bash
# Install dependencies
pip install openai replicate python-dotenv pillow cloudinary boto3

# Copy env template
cp .env.example .env

# Edit .env

# Generate all products
python generate-images.py

# Or test dry run
python generate-images.py --dry-run
```

---

## 🔑 API Keys Required

### 1. OpenAI DALL-E 3 (Primary - Best Quality)
- **Url:** https://platform.openai.com/api-keys
- **Cost:** ~₹6.5 per image (USD)
- **Prompt:** Uses 8K HD generation with brand-aligned negative prompts

Add to `.env`:
```bash
OPENAI_API_KEY=sk-your-key-here
```

### 2. Replicate (Alternative - Faster/Cheaper)
- **Url:** https://replicate.com/account/api-tokens
- **Cost:** ~₹3 per image
- **Model:** Flux 1.1 Pro (state-of-the-art open-source)

Add to `.env` (optional, if using DALL-E 3 skip this):
```bash
REPLICATE_API_TOKEN=r8_your-token-here
```

### 3. Cloudinary (Optional - CDN + Optimization)
- **Url:** https://cloudinary.com
- **Free Tier:** 25GB bandwidth/month, auto WebP/AVIF conversion
- **Cost:** Pay-as-you-go after that

Add to `.env`:
```bash
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

### 4. AWS S3 (Alternative CDN)
- **For:** if you prefer AWS infrastructure
- **Add to `.env`:**
  ```bash
  AWS_ACCESS_KEY_ID=your-access-key
  AWS_SECRET_ACCESS_KEY=your-secret-key
  AWS_REGION=us-east-1
  AWS_S3_BUCKET=your-bucket-name
  ```

---

## 📁 What Gets Generated

### Output Structure
```
public/generated/
├── PROD-011-card.webp    (800×1000, 82% quality, ~80KB)
├── PROD-011-hero.webp    (1200×1500, 85% quality, ~120KB)
├── PROD-011-thumb.webp   (400×500, 75% quality, ~40KB)
├── PROD-012-card.webp
├── PROD-012-hero.webp
└── ... (33 files total)
```

### products.json Updates
```json
{
  "id": "PROD-011",
  "name": "Neutral Oversized Tee + White Shorts",
  "price": 499,
  "image": "/generated/PROD-011-card.webp",  // Primary image
  "images": {
    "card": "/generated/PROD-011-card.webp",
    "hero": "/generated/PROD-011-hero.webp",
    "thumb": "/generated/PROD-011-thumb.webp"
  }
}
```

---

## 🎯 Customization

### Adjust Brand Aesthetic
Edit `generate-images.js` → `BRAND` object:
```javascript
const BRAND = {
  styleKeywords: [
    "luxury minimalist fashion photography",
    "neutral beige tones",
    "clean studio lighting",
    // ADD YOUR CUSTOM KEYWORDS
    "color grading like Dior Runway",
    "supermodel aesthetic",
  ],
  negativePrompt: "bright colors, neon, saturated, ...",
};
```

### Customize Product Prompts
Edit `PRODUCT_PROMPTS` object for each product:
```javascript
const PRODUCT_PROMPTS = {
  'PROD-011': {
    // ADD SPECIFIC REQUIREMENTS
    prompt: "Luxury oversized cotton tee with white shorts,
             soft studio lighting, background color #FAF9F6,
             razor-sharp focus on fabric texture",
  },
};
```

### Change Image Specifications
Edit `IMAGE_SPECS` object:
```javascript
const IMAGE_SPECS = {
  card: { width: 800, height: 1000, format: 'webp', quality: 82 },
  hero: { width: 1200, height: 1500, format: 'webp', quality: 85 },
  thumb: { width: 400, height: 500, format: 'webp', quality: 75 },
  // ADD MORE VARIANTS
};
```

---

## 🔄 Workflow

### Full Pipeline (Recommended)

```bash
# 1. Install dependencies
npm install sharp openai replicate dotenv

# 2. Configure .env
nano .env  # Add your keys

# 3. Dry run to test
node generate-images.js --dry-run

# 4. Generate all products with DALL-E 3
node generate-images.js

# 5. Review generated images
ls -lh public/generated/

# 6. Optional: Upload to Cloudinary
node generate-images.js --cloudinary

# 7. Commit and push
git add -A
git commit -m "Add AI-generated product images"
git push
```

### Incremental Generation

```bash
# Re-generate only women's clothing
node generate-images.js PROD-011 PROD-012 PROD-013 PROD-014

# Re-generate only unisex pants
node generate-images.js PROD-015 PROD-016 PROD-017 PROD-018 PROD-019 PROD-020 PROD-021

# Force regeneration (remove old files first)
rm public/generated/PROD-011-*
node generate-images.js PROD-011
```

### Cloud-Only Mode

```bash
# Generate locally, upload only
node generate-images.js PROD-011 --cloudinary

# For complete pipeline with all benefits
node generate-images.js --cloudinary --s3

# Or upload to both storage backends
node generate-images.js --cloudinary --s3
```

---

## 🚀 Deployment

### To Render Production

The generated images are stored in `public/`. When you push to GitHub:
1. Generate locally first
2. Commit `public/generated/` to repo
3. Push to GitHub → Render auto-deploys
4. Site serves images from static `public/` directory

### Using Cloudinary

If using `--cloudinary`:
1. Generate with cloud uploads enabled
2. Images are stored on Cloudinary
3. Update `.env` on Render with Cloudinary credentials
4. Replace hardcoded `/generated/` paths with Cloudinary URLs
5. Or use Cloudinary transformations for on-the-fly resizing

For mixed approach (best):
```javascript
// In products.json
{
  "image": "https://res.cloudinary.com/your-cloud/image/upload/f_auto,q_82,w_800, c_fill, h_1000/neutral-brand/PROD-011-card.webp"
}
```

---

## 🔧 Troubleshooting

### "OPENAI_API_KEY not set"
- Ensure you copied `.env.example` to `.env`
- Check the file ends with `.env` (not `.env.txt`)
- No extra spaces around keys

### "Low quality images"
```javascript
// In generate-images.js, increase HD quality:
quality: 'hd',  // Already set to HD
size: '1024x1024',  // Good resolution
```

### "Too many rate limit errors"
```bash
# Generate in batches
node generate-images.js PROD-011 PROD-012
sleep 60
node generate-images.js PROD-013 PROD-014
```

### "WebP images not displaying"
- Check `generate-images.js` outputs WebP files
- Ensure .webp extension in product image path

### "Need more control over prompts"
- Edit `PRODUCT_PROMPTS` directly
- Test with `--dry-run` first
- Review generated images before committing

---

## 💰 Cost Estimation

### DALL-E 3 (HD - Recommended)
- **Per image:** ~₹6.50 (USD 0.08)
- **11 products × 3 variants:** ~₹21.45
- **Card/webp:** Uses high-quality generation

### Replicate (Flux - Cheaper)
- **Per image:** ~₹3.00 (depends on model)
- **11 products × 3 variants:** ~₹9.90
- **Faster generation time (~30s vs ~2min)**

### Cloudinary
- **Free:** 25GB/month, 40,000 transformations
- **Paid:** ₹0.40 per 1GB bandwidth (very cheap)
- **Estimated for 33 images:** <₹10/month

### Storage/Hosting
- **Local (Render adisk):** Free (1GB included on Render)
- **Cloudinary:** Free tier covers 33 images
- **S3:** Pay per GB stored + traffic

**Total estimated cost for full images + CDN:** ~₹40-50 per batch

---

## 📚 API Wikis

- **OpenAI DALL-E 3:** https://platform.openai.com/docs/guides/images
- **Replicate Flux:** https://replicate.com/black-forest-labs/flux-1.1-pro
- **Cloudinary Docs:** https://cloudinary.com/documentation
- **Sharp Node.js:** https://sharp.pixelplumbing.com/

---

## ✅ Checklist Before Going Live

- [ ] `.env` configured with working API keys
- [ ] Generated images review (quality, lighting, brand match)
- [ ] All product variants generated (card/hero/thumb)
- [ ] `products.json` updated with new image paths
- [ ] Original combo images in `public/combos/` retained as backup
- [ ] Tested on production site (https://trendbrand.online)
- [ ] Optional: CDN upload configured
- [ ] Prepared for future regeneration (batch workflow)

---

## 🎨 Recommended Workflow

1. **Start with DALL-E 3** for best quality (run 3-4 products at a time due to rate limits)
2. **Review generated images** before full batch run
3. **Switch to Replicate** after initial premium quality batch
4. **Use Cloudinary** for staging/testing, cloud storage for production
5. **Keep source prompts** in `PRODUCT_PROMPTS` for re-running/adjusting

---

## 🆘 Support

Need help?
- Check `IMAGE_GENERATION_SETUP.md` for detailed commands
- Review generated image logs in terminal
- Verify `.env` file syntax (no extra spaces)
- Test with `--dry-run` to catch misconfigurations early