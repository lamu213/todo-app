(function () {
  "use strict";

  const STORAGE_KEY = "todoApp.tasks";

  /* ─── State ─── */
  let tasks = loadTasks();
  let currentFilter = "all";

  /* ─── DOM refs ─── */
  const form = document.getElementById("todo-form");
  const titleInput = document.getElementById("title-input");
  const deadlineInput = document.getElementById("deadline-input");
  const locationInput = document.getElementById("location-input");
  const priorityInput = document.getElementById("priority-input");
  const listEl = document.getElementById("todo-list");
  const filterBtns = document.querySelectorAll(".filter-btn");
  const toastEl = document.getElementById("toast");

  /* ─── Set default deadline to tomorrow ─── */
  {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    deadlineInput.value = tomorrow.toISOString().split("T")[0];
  }

  /* ─── Persistence ─── */
  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  /* ─── Urgency logic ─── */
  const MS_PER_DAY = 86400000;

  function getUrgency(deadline) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const d = new Date(deadline + "T00:00:00");
    const diff = Math.ceil((d.getTime() - now.getTime()) / MS_PER_DAY);

    if (diff < 0) return { level: "red", label: "Overdue", days: diff };
    if (diff === 0) return { level: "orange", label: "Due today", days: 0 };
    if (diff <= 3) return { level: "yellow", label: `${diff} day${diff > 1 ? "s" : ""} left`, days: diff };
    return { level: "green", label: `${diff} days left`, days: diff };
  }

  function getUrgencyBarWidth(urgency) {
    const map = { red: 100, orange: 80, yellow: 50, green: 25 };
    return map[urgency.level] || 0;
  }

  /* ─── Render ─── */
  function render() {
    const filtered = tasks.filter((t) => {
      if (currentFilter === "pending") return !t.completed;
      if (currentFilter === "completed") return t.completed;
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><p>No tasks here yet. Add one above!</p></div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((t, idx) => {
        const realIdx = tasks.indexOf(t);
        const urgency = getUrgency(t.deadline);
        const barWidth = getUrgencyBarWidth(urgency);
        const completedClass = t.completed ? "completed" : "";

        return `
          <div class="todo-card ${completedClass}" data-index="${realIdx}">
            <div class="card-header">
              <span class="task-title">${escapeHtml(t.title)}</span>
              <span class="priority-badge priority-${t.priority}">${t.priority}</span>
            </div>

            <div class="card-meta">
              <span class="meta-item">
                <span class="icon">📅</span>
                <span class="deadline">
                  <span class="urgency-indicator urgency-${urgency.level}"></span>
                  ${formatDate(t.deadline)}
                </span>
                <span class="urgency-text urgency-text-${urgency.level}">${urgency.label}</span>
              </span>
              ${
                t.location
                  ? `<span class="meta-item"><span class="icon">📍</span>${escapeHtml(t.location)}</span>`
                  : ""
              }
            </div>

            <div class="urgency-bar-wrap">
              <div class="urgency-bar urgency-bar-${urgency.level}" style="width:${barWidth}%"></div>
            </div>

            <div class="countdown countdown-${urgency.level}">
              ${urgency.level === "red" ? "⏰ OVERDUE" : urgency.level === "orange" ? "🔥 TODAY" : `⏳ ${urgency.label}`}
            </div>

            <div class="card-actions">
              ${
                !t.completed
                  ? `<button class="btn-complete" data-action="complete" data-index="${realIdx}">Complete</button>`
                  : ""
              }
              <button class="btn-delete" data-action="delete" data-index="${realIdx}">Delete</button>
            </div>
          </div>
        `;
      })
      .join("");

    saveTasks();
  }

  /* ─── Helpers ─── */
  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastEl._hide);
    toastEl._hide = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  /* ─── Actions ─── */
  function addTask(title, deadline, location, priority) {
    tasks.push({
      id: Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      title,
      deadline,
      location: location.trim() || "",
      priority,
      completed: false,
      createdAt: Date.now(),
    });
    render();
    showToast("Task added ✦");
  }

  function toggleComplete(index) {
    if (index < 0 || index >= tasks.length) return;
    tasks[index].completed = !tasks[index].completed;
    render();
    showToast(tasks[index].completed ? "Task completed ✓" : "Task reopened");
  }

  function deleteTask(index) {
    if (index < 0 || index >= tasks.length) return;
    const card = listEl.querySelector(`.todo-card[data-index="${index}"]`);
    if (card) {
      card.classList.add("removing");
      card.addEventListener("animationend", () => {
        tasks.splice(index, 1);
        render();
        showToast("Task deleted");
      }, { once: true });
    } else {
      tasks.splice(index, 1);
      render();
      showToast("Task deleted");
    }
  }

  /* ─── Event listeners ─── */

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = titleInput.value.trim();
    const deadline = deadlineInput.value;
    const location = locationInput.value.trim();
    const priority = priorityInput.value;
    if (!title || !deadline) return;
    addTask(title, deadline, location, priority);
    form.reset();
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    deadlineInput.value = tomorrow.toISOString().split("T")[0];
    titleInput.focus();
  });

  listEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const idx = parseInt(btn.dataset.index, 10);
    if (btn.dataset.action === "complete") toggleComplete(idx);
    if (btn.dataset.action === "delete") deleteTask(idx);
  });

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentFilter = btn.dataset.filter;
      render();
    });
  });

  /* ─── Initial render ─── */
  render();
})();
