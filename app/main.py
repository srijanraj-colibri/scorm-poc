from fastapi import FastAPI, UploadFile, File, Request, HTTPException
from fastapi.responses import FileResponse
from fastapi.templating import Jinja2Templates
from fastapi.staticfiles import StaticFiles

from pathlib import Path
import uuid
import shutil

from . import scorm_utils 


app = FastAPI(title="SCORM Builder POC")


BASE_DIR = Path(__file__).resolve().parent

BUILD_ROOT = BASE_DIR / "build_work"
BUILD_ROOT.mkdir(exist_ok=True)

GEN_DIR = BASE_DIR / "generated_scorm"
GEN_DIR.mkdir(exist_ok=True)

templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))

app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")



@app.get("/")
def home(request: Request):
    """
    Renders the HTML page with:
      - file upload
      - build button
      - loader
      - download button
    """
    return templates.TemplateResponse("index.html", {"request": request})



@app.post("/api/build-scorm")
async def build_scorm(course_zip: UploadFile = File(...)):
    """
    Accepts a course ZIP upload, calls create_scorm_from_course_zip,
    then copies the resulting SCORM zip into generated_scorm/ and
    returns a download URL.
    """
    zip_bytes = await course_zip.read()

    try:
        scorm_zip_path = scorm_utils.create_scorm_from_course_zip(
            zip_bytes=zip_bytes,
            build_root=BUILD_ROOT,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"SCORM build failed: {e}")

    scorm_zip_path = Path(scorm_zip_path)

    if not scorm_zip_path.exists():
        raise HTTPException(
            status_code=500,
            detail=f"SCORM build function returned path that does not exist: {scorm_zip_path}",
        )

    unique_name = f"{scorm_zip_path.stem}-{uuid.uuid4().hex[:8]}.zip"
    stored_file = GEN_DIR / unique_name
    shutil.copy2(scorm_zip_path, stored_file)

    return {"download_url": f"/download/{unique_name}"}



@app.get("/download/{filename}")
def download_scorm(filename: str):
    """
    Serves a generated SCORM package .zip from generated_scorm/.
    """
    file_path = GEN_DIR / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    return FileResponse(
        path=file_path,
        media_type="application/zip",
        filename=filename,
    )
