Absolutely — here is a **Markdown-formatted README.md** that you can paste **directly** into your `README.md` file with no modifications needed.

It is short, clean, professional, and fits perfectly for your SCORM Builder POC.

---

# **SCORM Builder POC**

A lightweight FastAPI application that converts a **course ZIP file** into a **SCORM 1.2–compliant package** using a custom HTML/JS SCORM player template.

---

## 🚀 Features

* Upload a course ZIP through a simple web UI
* Automatically builds a **SCORM 1.2 package**
* Includes your SCORM player template (HTML/CSS/JS)
* Moves course content into `assets/`
* Generates `imsmanifest.xml`
* Produces a ready-to-upload SCORM ZIP for LMS platforms (SCORM Cloud, Moodle, Docebo, TalentLMS, etc.)

---

## 📁 Course ZIP Requirements

Your uploaded course ZIP must follow one of these structures:

```
course-root/
  course.json
  modules/
  images/
  videos/
```

or

```
course-root/
  course.json
  assets/
    modules/
    images/
    videos/
```

During SCORM generation, the app restructures it as:

```
SCORM_ROOT/
  index.html
  css/
  js/
  scorm/
  assets/
    course.json
    modules/
    images/
    videos/
  imsmanifest.xml
```

---

## ⚙️ Setup

```bash
git clone <repo-url>
cd scorm_poc

python -m venv venv
source venv/bin/activate    # Windows: venv\Scripts\activate

pip install -r requirements.txt
uvicorn app.main:app --reload
```

Then open:

```
http://localhost:8000/
```

---

## 🧩 How SCORM Generation Works

1. User uploads a course ZIP through the UI

2. FastAPI reads the bytes and calls:

   ```
   create_scorm_from_course_zip(zip_bytes, build_root)
   ```

3. The builder:

   * extracts the ZIP
   * copies the SCORM player template
   * moves the course into `/assets/`
   * collects all files
   * generates `imsmanifest.xml`
   * zips everything into:

     ```
     <course-id>_scorm12.zip
     ```

4. The app returns a download link.

---

## 🧪 Testing the SCORM Output

Upload the generated ZIP to any SCORM-compatible LMS:

* **SCORM Cloud** (recommended)
* Moodle
* TalentLMS
* Docebo
* Cornerstone

Launch the course to verify tracking & UI behavior.

---

## 📦 Project Structure

```
app/
  main.py              # FastAPI routes + page rendering
  scorm_utils.py       # SCORM build logic
  templates/
    index.html         # Web UI
  static/
    css/
    js/
  generated_scorm/     # Output SCORM packages
  build_work/          # Temporary working directory
```

Internal POC – customize as needed.

