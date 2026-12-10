#!/usr/bin/env python3
"""
🎨 Neutral Brand — Automated Image Generation & Optimization (Python)
=====================================================================
Alternative Python implementation using OpenAI DALL-E 3 or Replicate.
"""

import os
import sys
import json
import asyncio
import argparse
from pathlib import Path
from dotenv import load_dotenv

# Load .env
load_dotenv()

ROOT = Path(__file__).parent
PUBLIC_DIR = ROOT / "public"
COMBOS_DIR = PUBLIC_DIR / "combos"
GENERATED_DIR = PUBLIC_DIR / "generated"
PRODUCTS_FILE = PUBLIC_DIR / "data" / "products.json"

# ============================================================
# ★ BRAND AESTHETIC CONFIG
# ============================================================
BRAND = {
    "name": "Neutral",
    "tagline": "Neutral Is The New Luxury",
    "palette": {
        "primary": "#111111",
        "secondary": "#FAF9F6",
        "bgDark": "#FAF9F6",
        "bgDarker": "#F4F2EE",
        "textDark": "#111111",
        "textMuted": "#6E6E73",
        "accent": "#111111",
        "success": "#3E5C46",
        "border": "#E5E5E5",
    },
    "styleKeywords": [
        "luxury minimalist fashion photography",
        "neutral beige tones",
        "clean studio lighting",
        "high-end editorial aesthetic",
        "Zara Dior Nike inspired",
        "premium cotton texture visible",
        "minimalist composition",
        "soft natural shadows",
        "professional product photography",
        "4k, 8k, ultra detailed",
    ],
    "negativePrompt": "bright colors, neon, saturated, cartoon, illustration, watermark, text, logo, branding, busy background, cluttered, low quality, blurry, grainy, overexposed, harsh shadows, colorful, vibrant, patterned background",
}

IMAGE_SPECS = {
    "card": {"width": 800, "height": 1000, "format": "WEBP", "quality": 82},
    "hero": {"width": 1200, "height": 1500, "format": "WEBP", "quality": 85},
    "thumb": {"width": 400, "height": 500, "format": "WEBP", "quality": 75},
}

PRODUCT_PROMPTS = {
    "PROD-011": "Luxury oversized beige cotton t-shirt paired with crisp white tailored shorts, laid flat on warm alabaster background, minimalist composition, premium fabric texture visible, soft natural studio lighting, editorial fashion photography",
    "PROD-012": "Elegant oversized beige cotton tee with sleek black high-waisted jeans, folded neatly on warm off-white surface, refined minimalism, soft cotton and denim textures, professional product photography, neutral luxury aesthetic",
    "PROD-013": "Sophisticated oversized beige tee with flowing beige wide-leg culottes, draped gracefully on alabaster backdrop, monochromatic neutral palette, modern elegance, fabric movement captured, high-end fashion editorial style",
    "PROD-014": "Chic oversized beige cotton tee paired with tailored black culottes, bold contrast on warm neutral background, clean lines, premium cotton texture, minimalist luxury fashion photography, studio lighting",
    "PROD-015": "Versatile oversized beige tee with tailored black slim trousers, refined unisex styling on alabaster surface, minimalist composition, fabric details sharp, premium neutral wardrobe essential, editorial quality",
    "PROD-016": "Modern oversized beige tee with airy beige wide-leg pants, contemporary relaxed fit on warm off-white background, flowing silhouette, soft fabric texture, neutral tone-on-tone luxury, professional product shot",
    "PROD-017": "Elegant oversized beige tee with classic beige straight-leg pants, timeless appeal on alabaster backdrop, tailored fit, neutral spectrum harmony, premium cotton, minimalist fashion photography, 8k detail",
    "PROD-018": "Refined oversized beige tee with slim beige skinny pants, modern sophistication on warm neutral surface, form-fitting silhouette, fabric texture visible, understated luxury, editorial product photography",
    "PROD-019": "Bold oversized beige cotton tee with sleek black skinny pants, edgy minimalism on alabaster background, high contrast neutral pairing, tapered fit, premium textures, high-end fashion editorial aesthetic",
    "PROD-020": "Modern oversized beige tee with sleek black slim-fit pants, refined edge on warm off-white surface, contemporary tailoring, cotton and technical fabric textures, neutral luxury, professional studio shot",
    "PROD-021": "Effortless oversized beige tee with relaxed beige pants, understated luxury on alabaster backdrop, loose comfortable fit, monochromatic neutral elegance, soft fabric drape, premium minimalist photography",
}

def log(msg, type="info"):
    prefix = {"info": "ℹ️", "success": "✅", "error": "❌", "warn": "⚠️", "gen": "🎨", "opt": "🗜️"}.get(type, "•")
    print(f"{prefix}  {msg}")

async def ensure_dirs():
    GENERATED_DIR.mkdir(parents=True, exist_ok=True)
    COMBOS_DIR.mkdir(parents=True, exist_ok=True)

async def generate_with_dalle(product_id, custom_prompt=None):
    """Generate using OpenAI DALL-E 3"""
    try:
        from openai import AsyncOpenAI
    except ImportError:
        raise Exception("Install openai: pip install openai")

    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise Exception("OPENAI_API_KEY not set in .env")

    client = AsyncOpenAI(api_key=api_key)
    base_prompt = PRODUCT_PROMPTS.get(product_id, custom_prompt or "")
    full_prompt = f"{base_prompt}, {', '.join(BRAND['styleKeywords'])}"

    log(f"Generating with DALL-E 3: {product_id}", "gen")
    response = await client.images.generate(
        model="dall-e-3",
        prompt=full_prompt,
        negative_prompt=BRAND["negativePrompt"],
        size="1024x1024",
        quality="hd",
        n=1,
        response_format="b64_json",
    )
    import base64
    return base64.b64decode(response.data[0].b64_json)

async def generate_with_replicate(product_id, custom_prompt=None):
    """Generate using Replicate (Flux)"""
    try:
        import replicate
    except ImportError:
        raise Exception("Install replicate: pip install replicate")

    api_token = os.getenv("REPLICATE_API_TOKEN")
    if not api_token:
        raise Exception("REPLICATE_API_TOKEN not set in .env")

    base_prompt = PRODUCT_PROMPTS.get(product_id, custom_prompt or "")
    full_prompt = f"{base_prompt}, {', '.join(BRAND['styleKeywords'])}"

    log(f"Generating with Replicate (Flux): {product_id}", "gen")
    output = await asyncio.to_thread(
        replicate.run,
        "black-forest-labs/flux-1.1-pro",
        input={
            "prompt": full_prompt,
            "negative_prompt": BRAND["negativePrompt"],
            "aspect_ratio": "4:5",
            "output_format": "webp",
            "output_quality": 90,
            "num_inference_steps": 30,
        },
    )
    import aiohttp
    async with aiohttp.ClientSession() as session:
        async with session.get(output[0]) as resp:
            return await resp.read()

async def optimize_image(image_bytes, product_id, variant="card"):
    """Optimize with Pillow (or use sharp via subprocess for better WebP)"""
    try:
        from PIL import Image
        import io
    except ImportError:
        raise Exception("Install Pillow: pip install Pillow")

    spec = IMAGE_SPECS[variant]
    output_name = f"{product_id}-{variant}.webp"
    output_path = GENERATED_DIR / output_name

    img = Image.open(io.BytesIO(image_bytes))
    # Convert to RGB if needed
    if img.mode in ("RGBA", "LA", "P"):
        bg = Image.new("RGB", img.size, (250, 249, 246))  # brand alabaster
        if img.mode == "P":
            img = img.convert("RGBA")
        bg.paste(img, mask=img.split()[-1] if img.mode in ("RGBA", "LA") else None)
        img = bg
    elif img.mode != "RGB":
        img = img.convert("RGB")

    # Resize with high-quality Lanczos
    img = img.resize((spec["width"], spec["height"]), Image.Resampling.LANCZOS)

    # Save as WebP
    img.save(output_path, "WEBP", quality=spec["quality"], method=6)

    size_kb = output_path.stat().st_size / 1024
    log(f"Optimized {variant}: {output_name} ({size_kb:.1f} KB)", "opt")
    return f"/generated/{output_name}"

async def upload_to_cloudinary(local_path, public_id):
    if not os.getenv("CLOUDINARY_CLOUD_NAME"):
        return None
    try:
        import cloudinary
        import cloudinary.uploader
    except ImportError:
        raise Exception("Install cloudinary: pip install cloudinary")

    cloudinary.config(
        cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
        api_key=os.getenv("CLOUDINARY_API_KEY"),
        api_secret=os.getenv("CLOUDINARY_API_SECRET"),
    )
    result = cloudinary.uploader.upload(
        str(local_path),
        public_id=f"neutral-brand/{public_id}",
        folder="neutral-brand",
        resource_type="image",
    )
    log(f"Uploaded to Cloudinary: {result['secure_url']}", "success")
    return result["secure_url"]

async def upload_to_s3(local_path, key):
    if not os.getenv("AWS_S3_BUCKET"):
        return None
    try:
        import boto3
    except ImportError:
        raise Exception("Install boto3: pip install boto3")

    s3 = boto3.client(
        "s3",
        aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
        aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
        region_name=os.getenv("AWS_REGION", "us-east-1"),
    )
    await asyncio.to_thread(
        s3.upload_file,
        str(local_path),
        os.getenv("AWS_S3_BUCKET"),
        f"neutral-brand/{key}",
        ExtraArgs={"ContentType": "image/webp", "CacheControl": "public, max-age=31536000"},
    )
    url = f"https://{os.getenv('AWS_S3_BUCKET')}.s3.{os.getenv('AWS_REGION', 'us-east-1')}.amazonaws.com/neutral-brand/{key}"
    log(f"Uploaded to S3: {url}", "success")
    return url

async def update_products_json(image_map):
    with open(PRODUCTS_FILE, "r") as f:
        products = json.load(f)

    updated = 0
    for product in products:
        if product["id"] in image_map:
            product["image"] = image_map[product["id"]]["card"]
            product["images"] = {
                "card": image_map[product["id"]]["card"],
                "hero": image_map[product["id"]]["hero"],
                "thumb": image_map[product["id"]]["thumb"],
            }
            updated += 1

    with open(PRODUCTS_FILE, "w") as f:
        json.dump(products, f, indent=2)
    log(f"Updated {updated} products in products.json", "success")

async def main():
    parser = argparse.ArgumentParser(description="Neutral Brand Image Generator")
    parser.add_argument("products", nargs="*", help="Product IDs to generate (default: all)")
    parser.add_argument("--replicate", action="store_true", help="Use Replicate Flux instead of DALL-E 3")
    parser.add_argument("--cloudinary", action="store_true", help="Upload to Cloudinary")
    parser.add_argument("--s3", action="store_true", help="Upload to AWS S3")
    parser.add_argument("--dry-run", action="store_true", help="Dry run - no files written")
    args = parser.parse_args()

    log("🎨 Neutral Brand — Image Generation Pipeline (Python)")
    log(f"Mode: {'Replicate (Flux)' if args.replicate else 'OpenAI DALL-E 3'}")
    if args.cloudinary: log("Cloud upload: Cloudinary")
    if args.s3: log("Cloud upload: AWS S3")
    if args.dry_run: log("DRY RUN - no files written", "warn")

    await ensure_dirs()

    with open(PRODUCTS_FILE, "r") as f:
        products = json.load(f)

    target_products = [p for p in products if not args.products or p["id"] in args.products]

    if not target_products:
        log("No matching products found", "error")
        return

    log(f"Processing {len(target_products)} product(s)...")

    image_map = {}

    for product in target_products:
        try:
            if args.replicate:
                image_bytes = await generate_with_replicate(product["id"])
            else:
                image_bytes = await generate_with_dalle(product["id"])

            if args.dry_run:
                continue

            card_path = await optimize_image(image_bytes, product["id"], "card")
            hero_path = await optimize_image(image_bytes, product["id"], "hero")
            thumb_path = await optimize_image(image_bytes, product["id"], "thumb")

            image_map[product["id"]] = {"card": card_path, "hero": hero_path, "thumb": thumb_path}

            if args.cloudinary:
                local_card = GENERATED_DIR / f"{product['id']}-card.webp"
                await upload_to_cloudinary(local_card, f"{product['id']}-card")
            if args.s3:
                local_card = GENERATED_DIR / f"{product['id']}-card.webp"
                await upload_to_s3(local_card, f"{product['id']}-card.webp")

            log(f"Completed: {product['name']}", "success")

        except Exception as err:
            log(f"Failed {product['id']}: {err}", "error")

    if not args.dry_run and image_map:
        await update_products_json(image_map)
        log("🎉 All done! Check public/generated/ and products.json", "success")

if __name__ == "__main__":
    asyncio.run(main())