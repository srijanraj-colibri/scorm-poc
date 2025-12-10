const form = document.getElementById("upload-form");
const fileInput = document.getElementById("course-zip");
const buildBtn = document.getElementById("build-btn");
const downloadBtn = document.getElementById("download-btn");
const loader = document.getElementById("loader");
const statusEl = document.getElementById("status");

let downloadUrl = null;

function setStatus(msg) {
    statusEl.textContent = msg;
}

form.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (!fileInput.files.length) {
        setStatus("Please select a ZIP file.");
        return;
    }

    const formData = new FormData();
    formData.append("course_zip", fileInput.files[0]);

    buildBtn.disabled = true;
    loader.classList.remove("hidden");
    downloadBtn.classList.add("hidden");
    setStatus("Building SCORM package...");

    try {
        const res = await fetch("/api/build-scorm", {
            method: "POST",
            body: formData
        });

        const data = await res.json();
        downloadUrl = data.download_url;

        loader.classList.add("hidden");
        downloadBtn.classList.remove("hidden");
        setStatus("SCORM build ready!");

    } catch (err) {
        loader.classList.add("hidden");
        setStatus("Build failed: " + err.message);
    }

    buildBtn.disabled = false;
});

downloadBtn.addEventListener("click", () => {
    if (downloadUrl) window.location.href = downloadUrl;
});
