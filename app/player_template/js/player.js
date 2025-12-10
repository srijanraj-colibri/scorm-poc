// player.js

// ---------- SCORM HELPERS ----------

function getScormAPI() {
    return window.ScormAPI || null;
  }
  
  function initScorm() {
    const api = getScormAPI();
    if (!api) return;
    try {
      api.LMSInitialize("");
      api.LMSSetValue("cmi.core.lesson_status", "incomplete");
      api.LMSCommit("");
    } catch (e) {
      console.warn("SCORM init failed", e);
    }
  }
  
  function completeScorm() {
    const api = getScormAPI();
    if (!api) return;
    try {
      api.LMSSetValue("cmi.core.lesson_status", "completed");
      api.LMSSetValue("cmi.core.score.raw", "100");
      api.LMSCommit("");
      api.LMSFinish("");
    } catch (e) {
      console.warn("SCORM completion failed", e);
    }
  }
  
  // ---------- THEME HANDLING ----------
  
  function applyTheme(theme) {
    document.body.dataset.theme = theme;
  }
  
  function updateThemeToggle(theme) {
    const btn = document.getElementById("theme-toggle");
    if (!btn) return;
    btn.textContent = theme === "dark" ? "☀ Light" : "🌙 Dark";
  }
  
  function initTheme() {
    const stored = localStorage.getItem("player_theme");
    const theme = stored === "dark" ? "dark" : "light";
    applyTheme(theme);
    updateThemeToggle(theme);
  
    const btn = document.getElementById("theme-toggle");
    btn.addEventListener("click", () => {
      const current = document.body.dataset.theme === "dark" ? "dark" : "light";
      const next = current === "dark" ? "light" : "dark";
      applyTheme(next);
      updateThemeToggle(next);
      localStorage.setItem("player_theme", next);
    });
  }
  
  // ---------- COURSE LOADING ----------
  
  async function loadJson(path) {
    const resp = await fetch(path);
    if (!resp.ok) {
      throw new Error(`Failed to load ${path}: ${resp.status}`);
    }
    return await resp.json();
  }
  
  async function loadCourse() {
    const course = await loadJson("assets/course.json");
  
    // Header
    const titleEl = document.getElementById("course-title");
    const descEl = document.getElementById("course-description");
    titleEl.textContent = course.title || course.id || "Untitled Course";
    if (course.description) {
      descEl.textContent = course.description;
    } else if (course.overview) {
      descEl.textContent = course.overview;
    }
  
    const modules = course.modules || [];
    renderModules(modules);
  }
  
  // ---------- UI STATE ----------
  
  let currentModuleJson = null;
  let currentLessons = [];
  let currentLessonIndex = -1;
  
  // ---------- UI RENDERING ----------
  function renderModules(modules) {
    const container = document.getElementById("modules-list");
    container.innerHTML = "";
  
    modules.forEach((mod, index) => {
      const modId = mod.id || `module-${index}`;
  
      const modItem = document.createElement("div");
      modItem.className = "module-item";
      modItem.dataset.moduleId = modId;
  
      const header = document.createElement("div");
      header.className = "module-header";
  
      const headerLeft = document.createElement("div");
      headerLeft.className = "module-header-left";
  
      const title = document.createElement("div");
      title.className = "module-title";
      title.textContent = mod.title || mod.id;
  
      const meta = document.createElement("div");
      meta.className = "module-meta";
      meta.textContent = mod.estimate_time || "";
  
      headerLeft.appendChild(title);
      headerLeft.appendChild(meta);
  
      const chevron = document.createElement("div");
      chevron.className = "module-chevron";
      chevron.textContent = "▸";
  
      header.appendChild(headerLeft);
      header.appendChild(chevron);
      modItem.appendChild(header);
  
      const lessonsContainer = document.createElement("div");
      lessonsContainer.className = "module-lessons";
      modItem.appendChild(lessonsContainer);
  
      header.addEventListener("click", async () => {
        await handleModuleHeaderClick(mod, modItem, lessonsContainer);
      });
  
      container.appendChild(modItem);
    });
  
    // 🔹 AUTO-OPEN FIRST MODULE & FIRST LESSON
    if (modules.length > 0) {
      const firstModuleItem = container.querySelector(".module-item");
      if (firstModuleItem) {
        const firstHeader = firstModuleItem.querySelector(".module-header");
        if (firstHeader) {
          firstHeader.click(); // triggers handleModuleHeaderClick → activateModule → selectLessonByIndex(0)
        }
      }
    }
  }
  
  async function handleModuleHeaderClick(mod, modItem, lessonsContainer) {
    const modulesRoot = document.getElementById("modules-list");
  
    // Accordion behavior: close other modules
    modulesRoot.querySelectorAll(".module-item").forEach((item) => {
      if (item !== modItem) {
        item.classList.remove("expanded");
        const lc = item.querySelector(".module-lessons");
        if (lc) lc.innerHTML = "";
      }
    });
  
    const isExpanded = modItem.classList.contains("expanded");
    if (isExpanded) {
      // Collapse this module
      modItem.classList.remove("expanded");
      lessonsContainer.innerHTML = "";
      return;
    }
  
    // Expand this module
    modItem.classList.add("expanded");
    await activateModule(mod, modItem, lessonsContainer);
  }
  
  async function activateModule(mod, modItem, lessonsContainer) {
    // Clear and load lessons for this module
    lessonsContainer.innerHTML = "";
  
    const modulePath = "assets/" + (mod.file || "modules/" + mod.id + ".json");
    let moduleJson;
    try {
      moduleJson = await loadJson(modulePath);
    } catch (e) {
      console.error(e);
      renderError(`Failed to load module: ${mod.title || mod.id}`);
      return;
    }
  
    currentModuleJson = moduleJson;
    currentLessons = moduleJson.lessons || [];
    currentLessonIndex = -1;
  
    if (!currentLessons.length) {
      renderError("No lessons defined in this module.");
      updatePrevNextButtons();
      return;
    }
  
    // Render lessons list
    currentLessons.forEach((lesson, idx) => {
      const lessonItem = document.createElement("button");
      lessonItem.type = "button";
      lessonItem.className = "lesson-item";
      lessonItem.textContent = lesson.title || lesson.id || `Lesson ${idx + 1}`;
      lessonItem.dataset.lessonIndex = idx.toString();
  
      lessonItem.addEventListener("click", () => {
        selectLessonByIndex(idx, lessonsContainer);
      });
  
      lessonsContainer.appendChild(lessonItem);
    });
  
    // Auto-open first lesson
    selectLessonByIndex(0, lessonsContainer);
  }
  
  function selectLessonByIndex(idx, lessonsContainer) {
    currentLessonIndex = idx;
  
    // Set active state in UI
    lessonsContainer.querySelectorAll(".lesson-item").forEach((btn) => {
      btn.classList.remove("active");
    });
    const activeBtn = lessonsContainer.querySelector(
      `.lesson-item[data-lesson-index="${idx}"]`
    );
    if (activeBtn) {
      activeBtn.classList.add("active");
    }
  
    const lesson = currentLessons[idx];
    renderLesson(lesson, currentModuleJson);
    updatePrevNextButtons();
  }
  
  function updatePrevNextButtons() {
    const prevBtn = document.getElementById("prev-lesson");
    const nextBtn = document.getElementById("next-lesson");
  
    if (!currentLessons.length || currentLessonIndex < 0) {
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      return;
    }
  
    prevBtn.disabled = currentLessonIndex <= 0;
    nextBtn.disabled = currentLessonIndex >= currentLessons.length - 1;
  }
  
  function renderLesson(lesson, moduleJson) {
    const lessonTitle = document.getElementById("lesson-title");
    const lessonMeta = document.getElementById("lesson-meta");
    const body = document.getElementById("lesson-body");
  
    lessonTitle.textContent = lesson.title || lesson.id || "Untitled Lesson";
  
    const duration =
      lesson.durationEstimate || moduleJson.durationEstimate || "";
    lessonMeta.textContent = duration ? `Estimated time: ${duration}` : "";
  
    body.innerHTML = "";
  
    const blocks = Array.isArray(lesson.content)
      ? lesson.content
      : lesson.content
      ? [lesson.content]
      : [];
  
    if (!blocks.length) {
      const p = document.createElement("p");
      p.className = "placeholder";
      p.textContent = "No content defined for this lesson.";
      body.appendChild(p);
      return;
    }
  
    blocks.forEach((block) => {
      if (block.type === "text") {
        const div = document.createElement("div");
        let html = block.html || "";
        // fix image/video relative paths in inline HTML
        html = html.replace(/src=['"]images\//g, 'src="assets/images/');
        html = html.replace(/src=['"]videos\//g, 'src="assets/videos/');
        div.innerHTML = html;
        body.appendChild(div);
      } else if (block.type === "image") {
        const img = document.createElement("img");
        img.src = "assets/" + (block.src || "");
        img.alt = block.alt || "";
        body.appendChild(img);
        if (block.caption) {
          const cap = document.createElement("p");
          cap.style.fontSize = "0.8rem";
          cap.style.opacity = "0.8";
          cap.textContent = block.caption;
          body.appendChild(cap);
        }
      } else if (block.type === "video") {
        const video = document.createElement("video");
        video.controls = true;
        video.src = "assets/" + (block.src || "");
      
        // NEW: apply width/height if provided
        if (block.width) video.style.width = typeof block.width === "number" ? block.width + "px" : block.width;
        if (block.height) video.style.height = typeof block.height === "number" ? block.height + "px" : block.height;
      
        if (block.poster) {
          video.poster = "assets/" + block.poster;
        }
      
        body.appendChild(video);
      
        if (block.caption) {
          const cap = document.createElement("p");
          cap.style.fontSize = "0.8rem";
          cap.style.opacity = "0.8";
          cap.textContent = block.caption;
          body.appendChild(cap);
        }
      }
    });
  }
  
  function renderError(message) {
    const lessonTitle = document.getElementById("lesson-title");
    const lessonMeta = document.getElementById("lesson-meta");
    const body = document.getElementById("lesson-body");
  
    lessonTitle.textContent = "Error";
    lessonMeta.textContent = "";
    body.innerHTML = "";
  
    const p = document.createElement("p");
    p.className = "placeholder";
    p.textContent = message;
    body.appendChild(p);
  }
  
  // ---------- INIT ----------
  
  window.addEventListener("load", () => {
    initScorm();
    initTheme();
    loadCourse().catch((e) => {
      console.error(e);
      renderError("Failed to load course.json");
    });
  
    const completeBtn = document.getElementById("mark-complete");
    completeBtn.addEventListener("click", () => {
      completeScorm();
      alert("Course marked as completed in the LMS.");
    });
  
    const prevBtn = document.getElementById("prev-lesson");
    const nextBtn = document.getElementById("next-lesson");
  
    prevBtn.addEventListener("click", () => {
      if (currentLessons.length && currentLessonIndex > 0) {
        // Find the current module's lessons container
        const modulesRoot = document.getElementById("modules-list");
        const expandedModule = modulesRoot.querySelector(".module-item.expanded");
        if (!expandedModule) return;
        const lessonsContainer = expandedModule.querySelector(".module-lessons");
        selectLessonByIndex(currentLessonIndex - 1, lessonsContainer);
      }
    });
  
    nextBtn.addEventListener("click", () => {
      if (
        currentLessons.length &&
        currentLessonIndex < currentLessons.length - 1
      ) {
        const modulesRoot = document.getElementById("modules-list");
        const expandedModule = modulesRoot.querySelector(".module-item.expanded");
        if (!expandedModule) return;
        const lessonsContainer = expandedModule.querySelector(".module-lessons");
        selectLessonByIndex(currentLessonIndex + 1, lessonsContainer);
      }
    });
  });
  