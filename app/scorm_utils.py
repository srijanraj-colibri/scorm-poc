import io
import json
import os
import shutil
import uuid
import zipfile
from pathlib import Path
import xml.etree.ElementTree as ET

# -----------------------------
# Namespaces for SCORM manifest
# -----------------------------

NS_IMSCP = "http://www.imsproject.org/xsd/imscp_rootv1p1p2"
NS_ADLCP = "http://www.adlnet.org/xsd/adlcp_rootv1p2"
NS_XSI = "http://www.w3.org/2001/XMLSchema-instance"

ET.register_namespace("", NS_IMSCP)
ET.register_namespace("adlcp", NS_ADLCP)
ET.register_namespace("xsi", NS_XSI)

# -----------------------------
# Player template location
# -----------------------------

# This folder should contain your SCORM player template:
# index.html, js, css, scorm_api_wrapper.js, etc.
PLAYER_TEMPLATE_DIR = Path(__file__).parent / "player_template"


# -----------------------------
# Low-level helpers
# -----------------------------

def collect_files_for_manifest(base_dir: Path) -> list[str]:
    """
    Collect all file paths (relative) under base_dir.

    These will be added as <file href="..."> entries inside imsmanifest.xml
    so the LMS knows which files are part of the resource.
    """
    files: list[str] = []
    for path in base_dir.rglob("*"):
        if path.is_file():
            rel = path.relative_to(base_dir).as_posix()
            files.append(rel)
    return files


def build_scorm_manifest(course: dict, output_path: Path) -> None:
    """
    Build a SCORM 1.2 imsmanifest.xml for a single-SCO course.

    Expected course dict:
      {
        "id": "cybersecurity-essentials-training-2025",
        "title": "Cybersecurity Essentials Training 2025",
        "masteryScore": 0,
        "files": [ "index.html", "scorm/scorm_api_wrapper.js", "assets/course.json", ... ]
      }
    """
    attrs = {
        "identifier": f"MANIFEST_{course['id']}",
        "version": "1.0",
        f"{{{NS_XSI}}}schemaLocation": (
            f"{NS_IMSCP} imscp_rootv1p1p2.xsd "
            f"{NS_ADLCP} adlcp_rootv1p2.xsd"
        ),
    }

    manifest = ET.Element("manifest", attrs)

    # <metadata>
    metadata = ET.SubElement(manifest, "metadata")
    ET.SubElement(metadata, "schema").text = "ADL SCORM"
    ET.SubElement(metadata, "schemaversion").text = "1.2"

    # <organizations>
    orgs = ET.SubElement(manifest, "organizations", {"default": "ORG_1"})
    org = ET.SubElement(orgs, "organization", {"identifier": "ORG_1"})
    ET.SubElement(org, "title").text = course["title"]

    # Single SCO item
    item = ET.SubElement(
        org,
        "item",
        {
            "identifier": "ITEM_SCO1",
            "identifierref": "RES_SCO1",
            "isvisible": "true",
        },
    )
    ET.SubElement(item, "title").text = course["title"]

    # Mastery score (0 for now; can be wired to your JSON later)
    mastery = ET.SubElement(item, f"{{{NS_ADLCP}}}masteryscore")
    mastery.text = str(course.get("masteryScore", 0))

    # <resources>
    resources = ET.SubElement(manifest, "resources")
    res = ET.SubElement(
        resources,
        "resource",
        {
            "identifier": "RES_SCO1",
            "type": "webcontent",
            f"{{{NS_ADLCP}}}scormtype": "sco",
            "href": "index.html",  # Entry point of your template player
        },
    )

    for path in course["files"]:
        ET.SubElement(res, "file", {"href": path})

    tree = ET.ElementTree(manifest)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    tree.write(output_path, encoding="utf-8", xml_declaration=True)


def build_scorm_zip(source_dir: Path, zip_path: Path) -> None:
    """
    Zip the SCORM root directory into a SCORM package zip.
    """
    source_dir = Path(source_dir)
    zip_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(source_dir):
            for file in files:
                full = Path(root) / file
                rel = full.relative_to(source_dir)
                zf.write(full, rel.as_posix())


# -----------------------------
# High-level: from course ZIP → SCORM ZIP
# -----------------------------

def create_scorm_from_course_zip(zip_bytes: bytes, build_root: Path) -> Path:
    """
    Main utility function:

    - Takes raw ZIP bytes of a course with structure like:

        course-root/
          course.json
          modules/
          images/
          videos/

    - Extracts them to a temp folder
    - Copies the SCORM player template into SCORM root
    - Copies the course into SCORM_ROOT/assets/
    - Builds SCORM 1.2 imsmanifest.xml for a single SCO
    - Returns path to generated SCORM zip
    """

    build_root = Path(build_root)
    build_root.mkdir(parents=True, exist_ok=True)

    # Unique ID per build (so concurrent uploads don't clash)
    course_session_id = f"course_{uuid.uuid4().hex[:8]}"

    raw_extract_dir = build_root / f"{course_session_id}_raw"
    raw_extract_dir.mkdir(parents=True, exist_ok=True)

    scorm_root = build_root / course_session_id
    scorm_root.mkdir(parents=True, exist_ok=True)

    # 1. Extract uploaded course zip to raw_extract_dir
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        zf.extractall(raw_extract_dir)

    # 2. Determine the course root:
    #    - If ZIP has exactly one top-level folder, use that
    #    - Otherwise, treat the extract dir itself as root
    entries = [p for p in raw_extract_dir.iterdir()]
    if len(entries) == 1 and entries[0].is_dir():
        course_root = entries[0]
    else:
        course_root = raw_extract_dir

    # 3. Copy player template into SCORM root
    if not PLAYER_TEMPLATE_DIR.exists():
        raise ValueError(f"Player template folder not found: {PLAYER_TEMPLATE_DIR}")

    shutil.copytree(PLAYER_TEMPLATE_DIR, scorm_root, dirs_exist_ok=True)

    # 4. Copy entire course root into assets/ under SCORM root
    assets_dir = scorm_root / "assets"
    assets_dir.mkdir(parents=True, exist_ok=True)
    shutil.copytree(course_root, assets_dir, dirs_exist_ok=True)

    # 5. Read course.json from assets/
    course_json_path = assets_dir / "course.json"
    if not course_json_path.exists():
        raise ValueError("course.json not found in course root")

    course_data = json.loads(course_json_path.read_text(encoding="utf-8"))

    title = course_data.get("title") or course_data.get("id") or "Untitled Course"
    course_identifier = course_data.get("id") or course_session_id

    # 6. Collect all files under SCORM root for manifest
    files_for_manifest = collect_files_for_manifest(scorm_root)

    course_manifest_model = {
        "id": course_identifier,
        "title": title,
        "masteryScore": 0,  # can later map from course_data if you add it
        "files": files_for_manifest,
    }

    # 7. Build imsmanifest.xml
    manifest_path = scorm_root / "imsmanifest.xml"
    build_scorm_manifest(course_manifest_model, manifest_path)

    # 8. Build final SCORM zip
    scorm_zip_path = build_root / f"{course_identifier}_scorm12.zip"
    build_scorm_zip(scorm_root, scorm_zip_path)

    return scorm_zip_path
