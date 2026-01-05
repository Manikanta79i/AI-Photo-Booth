import os
import shutil
import uuid
import logging
from typing import List
from pathlib import Path
import httpx

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Configuration
# API Key from user's example or env.
API_KEY = os.getenv("API_KEY", "WIzaSyB7Xzq1Vkj29U0p4rYx3h8pQfLJ7kT4gZ") 
API_URL = "https://www.airento.site/api/v1/creative"
# Configuration
BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR.parent / "frontend"
STATIC_DIR = BASE_DIR.parent / "static"
OUTPUT_DIR = STATIC_DIR / "outputs"

# Ensure output directory exists
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# Initialize FastAPI
app = FastAPI(title="AI Photo Booth API", version="2.0.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve Static Files (Outputs)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

@app.get("/health")
async def health_check():
    return {"status": "ok", "provider": "Airento API"}

@app.post("/generate")
async def generate_photo(
    person_image: UploadFile = File(...),
    outfit_image: UploadFile = File(...),
    background_image: UploadFile = File(...)
):
    try:
        # 1. Read input images
        logger.info("Reading input images...")
        person_bytes = await person_image.read()
        # We read these just to consume them, but the API only takes one image.
        # We could potentially preserve these for future use or logging.
        # outfit_bytes = await outfit_image.read()
        # background_bytes = await background_image.read()

        # 2. Prepare Prompt
        # Since we can't send the outfit/bg images, we must rely on the prompt instructions.
        prompt = (
            "Ultra-realistic DSLR photograph of the person in the user image. "
            "They should be wearing a stylish high-fashion outfit, fitted perfectly. "
            "Placed in a cinematic, professional environment with realistic lighting. "
            "85mm lens, shallow depth of field, sharp focus, real skin texture."
        )

        negative_prompt = "cartoon, anime, blurry, distorted face, extra limbs, unrealistic lighting"

        # 3. Call Airento API
        logger.info(f"Calling Airento API: {API_URL}...")
        
        headers = {
            "x-api-key": API_KEY
        }
        
        data = {
            "instruction": prompt,
            "negative_prompt": negative_prompt
        }
        
        files = {
            "user_image": ("person.jpg", person_bytes, "image/jpeg")
        }

        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(
                API_URL,
                headers=headers,
                data=data,
                files=files
            )

        # 4. Process Response
        if response.status_code != 200:
            logger.error(f"API Error: {response.text}")
            raise HTTPException(status_code=response.status_code, detail=f"API Failed: {response.text}")

        result = response.json()
        
        if result.get("status") != "success":
             raise HTTPException(status_code=500, detail=f"Generation failed: {result.get('message', 'Unknown error')}")

        image_url = result.get("image_url")
        if not image_url:
            raise HTTPException(status_code=500, detail="No image URL returned by API")

        # 5. Download and Save Image
        # The API returns a URL. We could just return that URL to the frontend.
        # BUT, to keep it consistent with our 'static/outputs' architecture and correct CORS,
        # let's download it and serve it locally.
        
        async with httpx.AsyncClient() as client:
            img_resp = await client.get(image_url)
            
        if img_resp.status_code == 200:
            filename = f"{uuid.uuid4()}.png"
            filepath = OUTPUT_DIR / filename
            with open(filepath, "wb") as f:
                f.write(img_resp.content)
            
            final_url = f"/static/outputs/{filename}"
            logger.info(f"Image saved to {filepath}")
            return {"image_url": final_url}
        else:
            # Fallback if download fails: just return the external URL
            return {"image_url": image_url}

    except HTTPException as he:
        raise he
    except Exception as e:
        logger.error(f"Unexpected error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Serve Frontend - Must be AFTER API routes
app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
