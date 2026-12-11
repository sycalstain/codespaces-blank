const STORAGE_KEY = "ohdapnote-v1";
const defaultSubjects = ["공통 과목", "전공 과목", "기출 문제"];
const colors = ["#968bf1", "#f5b27c", "#76cbb0", "#7bb7e3", "#e79db5"];
const starterProblems = [
  { id: "sample-1", subject: "공통 과목", question: "행정행위의 공정력과 구성요건적 효력의 차이는?", answer: "공정력은 행정행위에 하자가 있더라도 취소되기 전까지 유효한 것으로 통용되는 힘입니다. 구성요건적 효력은 다른 국가기관이 행정행위의 존재와 내용을 존중해야 하는 효력입니다.", memo: "비슷한 효력 개념을 혼동함", createdAt: daysAgo(0), reviewedAt: null, mastered: false, correctCount: 0 },
  { id: "sample-2", subject: "전공 과목", question: "수요의 가격탄력성이 1보다 클 때 가격을 인하하면 총수입은 어떻게 변하는가?", answer: "총수입이 증가합니다. 수요의 가격탄력성이 1보다 크면 가격 변화율보다 수요량 변화율이 더 크므로 가격 인하 시 총수입은 증가합니다.", memo: "탄력성과 총수입 관계 암기 부족", createdAt: daysAgo(1), reviewedAt: null, mastered: false, correctCount: 0 },
  { id: "sample-3", subject: "기출 문제", question: "옳은 것과 옳지 않은 것을 구분할 때, 선지에서 가장 먼저 확인할 것은?", answer: "문제에서 요구하는 발문(옳은 것/옳지 않은 것)을 먼저 확인하고, 핵심 키워드와 예외 표현을 표시합니다.", memo: "발문을 끝까지 읽지 않고 성급하게 선택함", createdAt: daysAgo(3), reviewedAt: daysAgo(1), mastered: true, correctCount: 2 },
  { id: "sample-4", subject: "공통 과목", question: "기회비용이란 무엇이며, 계산할 때 주의할 점은?", answer: "어떤 선택을 함으로써 포기한 대안 중 가장 가치가 큰 것입니다. 포기한 모든 대안의 합이 아니라 차선의 대안 한 가지를 기준으로 합니다.", memo: "포기한 대안 전체의 합으로 착각함", createdAt: daysAgo(5), reviewedAt: null, mastered: false, correctCount: 0 },
];

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return { subjects: [...defaultSubjects], problems: starterProblems.map((item) => ({ ...item })) };
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed.subjects) || !Array.isArray(parsed.problems)) throw new Error("저장된 학습 데이터 형식이 올바르지 않습니다.");
    return parsed;
  } catch (error) {
    console.error("학습 데이터를 불러오지 못했습니다.", error);
    return { subjects: [...defaultSubjects], problems: starterProblems.map((item) => ({ ...item })) };
  }
}

let state = loadState();
let activeView = "dashboard";
let activeSubject = "";
let reviewQueue = [];
let reviewIndex = 0;
let showAnswer = false;
let toastTimer;

const $ = (selector) => document.querySelector(selector);
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("학습 데이터를 저장하지 못했습니다.", error);
    showToast("저장 공간이 부족해요. 브라우저 저장 공간을 확인해 주세요.");
  }
}

function formatDate(value) {
  return new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric" }).format(new Date(value));
}

function render() {
  renderSubjects();
  renderStats();
  renderRecent();
  renderProgress();
  renderProblems();
  renderReview();
}

function renderSubjects() {
  $("#nav-count").textContent = state.problems.length;
  $("#subject-list").innerHTML = state.subjects.map((subject) => {
    const count = state.problems.filter((problem) => problem.subject === subject).length;
    return `<button class="subject-link ${activeSubject === subject ? "selected" : ""}" data-subject="${escapeHTML(subject)}"><span class="subject-dot"></span>${escapeHTML(subject)}<span class="subject-total">${count}</span></button>`;
  }).join("");
  const currentFilter = $("#subject-filter").value;
  $("#subject-filter").innerHTML = `<option value="">모든 과목</option>${state.subjects.map((subject) => `<option value="${escapeHTML(subject)}">${escapeHTML(subject)}</option>`).join("")}`;
  if (state.subjects.includes(currentFilter)) $("#subject-filter").value = currentFilter;
  const subjectSelect = $("#problem-subject");
  const previous = subjectSelect.value;
  subjectSelect.innerHTML = state.subjects.map((subject) => `<option value="${escapeHTML(subject)}">${escapeHTML(subject)}</option>`).join("");
  if (state.subjects.includes(previous)) subjectSelect.value = previous;
}

function renderStats() {
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 7);
  const reviewCount = state.problems.filter((item) => !item.mastered).length;
  const weekCount = state.problems.filter((item) => new Date(item.createdAt) >= weekStart).length;
  const masteredCount = state.problems.filter((item) => item.mastered).length;
  $("#stat-total").innerHTML = `${state.problems.length}<span>개</span>`;
  $("#stat-review").innerHTML = `${reviewCount}<span>개</span>`;
  $("#stat-week").innerHTML = `${weekCount}<span>개</span>`;
  $("#stat-mastered").innerHTML = `${masteredCount}<span>개</span>`;
}

function problemRow(problem, index, actions = true) {
  const status = problem.mastered ? '<span class="status-pill mastered">정복 완료</span>' : '<span class="status-pill">복습 필요</span>';
  return `<article class="problem-row">
    <div class="problem-number">${String(index + 1).padStart(2, "0")}</div>
    <div class="problem-copy"><div class="problem-title" title="${escapeHTML(problem.question)}">${escapeHTML(problem.question)}</div>
    <div class="problem-meta"><span class="subject-tag">${escapeHTML(problem.subject)}</span><span>·</span><span>${formatDate(problem.createdAt)}</span><span>·</span>${status}</div>
    ${actions ? `<div class="problem-actions"><button class="mini-action" data-action="review" data-id="${escapeHTML(problem.id)}">복습</button><button class="mini-action" data-action="edit" data-id="${escapeHTML(problem.id)}">수정</button><button class="mini-action" data-action="delete" data-id="${escapeHTML(problem.id)}">삭제</button></div>` : ""}
    </div></article>`;
}

function emptyState(message, symbol = "✦") {
  return `<div class="empty-state"><span class="empty-symbol">${symbol}</span>${message}</div>`;
}

function renderRecent() {
  const recent = [...state.problems].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 4);
  $("#recent-list").innerHTML = recent.length ? recent.map((problem, index) => problemRow(problem, index, false)).join("") : emptyState("아직 기록한 오답이 없어요.<br>첫 번째 오답을 기록해 볼까요?");
}

function renderProgress() {
  const counts = state.subjects.map((subject) => ({
    subject,
    count: state.problems.filter((problem) => problem.subject === subject).length,
  })).filter((item) => item.count > 0);
  const max = Math.max(1, ...counts.map((item) => item.count));
  $("#subject-progress").innerHTML = counts.length ? counts.map((item) => `<div class="progress-item"><div class="progress-item-head"><span>${escapeHTML(item.subject)}</span><span>${item.count}개</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.max(8, item.count / max * 100)}%"></div></div></div>`).join("") : emptyState("오답을 기록하면<br>과목별 현황을 볼 수 있어요.", "▤");
}

function getVisibleProblems() {
  const query = $("#search-input").value.trim().toLocaleLowerCase();
  const subject = $("#subject-filter").value;
  const status = $("#status-filter").value;
  return [...state.problems].filter((problem) => {
    const matchesText = !query || `${problem.question} ${problem.answer} ${problem.memo} ${problem.subject}`.toLocaleLowerCase().includes(query);
    const matchesSubject = !subject || problem.subject === subject;
    const matchesStatus = !status || (status === "mastered" ? problem.mastered : !problem.mastered);
    const matchesSidebar = !activeSubject || problem.subject === activeSubject;
    return matchesText && matchesSubject && matchesStatus && matchesSidebar;
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function renderProblems() {
  const problems = getVisibleProblems();
  $("#list-summary").textContent = `총 ${problems.length}개의 오답`;
  $("#all-problems-list").innerHTML = problems.length ? problems.map((problem, index) => problemRow(problem, index)).join("") : emptyState(state.problems.length ? "조건에 맞는 오답이 없어요. 검색어나 필터를 바꿔보세요." : "아직 기록한 오답이 없어요.<br>첫 번째 오답을 기록해 볼까요?");
}

function renderReview() {
  const area = $("#review-area");
  const problem = reviewQueue[reviewIndex];
  if (!problem) {
    const pending = state.problems.filter((item) => !item.mastered);
    area.innerHTML = `<div class="review-empty"><div class="review-empty-icon">${pending.length ? "↻" : "✓"}</div><h2>${pending.length ? "복습할 문제를 골라볼까요?" : "오늘 복습할 문제가 없어요!"}</h2><p>${pending.length ? "복습이 필요한 문제를 모아 한 문제씩 풀어볼 수 있어요." : "오답을 기록하거나, 정복한 문제를 다시 복습해 보세요."}</p><button class="button button-primary" data-review-start>${pending.length ? "복습 시작하기" : "오답 기록하기"}</button></div>`;
    return;
  }
  const answer = problem.answer.trim() || "아직 해설을 적지 않았어요. 수정 버튼으로 정답과 해설을 추가해 보세요.";
  area.innerHTML = `<article class="review-card">
    <div class="review-progress"><span>오늘의 복습</span><span>${reviewIndex + 1} / ${reviewQueue.length}</span></div>
    <div class="review-progress-track"><div class="review-progress-fill" style="width:${(reviewIndex + 1) / reviewQueue.length * 100}%"></div></div>
    <span class="review-subject">${escapeHTML(problem.subject)}</span>
    <div class="review-question">${escapeHTML(problem.question)}</div>
    ${showAnswer ? `<div class="review-answer"><div class="answer-heading">정답 / 해설</div>${escapeHTML(answer)}</div>${problem.memo ? `<div class="review-memo">틀린 이유 · ${escapeHTML(problem.memo)}</div>` : ""}` : ""}
    <div class="review-actions">${showAnswer ? `<button class="button button-quiet" data-review-next>다음 문제 →</button><div class="review-actions-right"><button class="button button-quiet" data-review-again>다시 복습</button><button class="button button-correct" data-review-correct>✓ 맞혔어요</button></div>` : `<span></span><button class="button button-primary" data-review-reveal>정답 확인하기</button>`}</div>
  </article>`;
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function openProblemModal(problem) {
  $("#problem-form").reset();
  $("#problem-id").value = problem?.id || "";
  $("#modal-title").textContent = problem ? "오답 수정하기" : "오답 기록하기";
  if (problem) {
    $("#problem-subject").value = problem.subject;
    $("#problem-question").value = problem.question;
    $("#problem-answer").value = problem.answer;
    $("#problem-memo").value = problem.memo;
  } else if (activeSubject && state.subjects.includes(activeSubject)) {
    $("#problem-subject").value = activeSubject;
  }
  $("#problem-modal").showModal();
  $("#problem-question").focus();
}

function startReview(problems = state.problems.filter((item) => !item.mastered)) {
  reviewQueue = [...problems];
  reviewIndex = 0;
  showAnswer = false;
  setView("review");
}

function setView(view) {
  activeView = view;
  activeSubject = view === "problems" ? activeSubject : "";
  document.querySelectorAll(".page-view").forEach((section) => section.classList.add("hidden"));
  $(`#${view}-view`).classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  $("#page-title").textContent = ({ dashboard: "대시보드", problems: "내 오답노트", review: "복습하기" })[view];
  if (view === "problems") renderProblems();
  renderSubjects();
}

$("#today-label").textContent = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(new Date());
render();

document.querySelectorAll(".nav-item").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
["#header-add", "#problems-add"].forEach((selector) => $(selector).addEventListener("click", () => openProblemModal()));
$("#start-review").addEventListener("click", () => startReview());
$("#all-problems").addEventListener("click", () => setView("problems"));
$("#close-modal").addEventListener("click", () => $("#problem-modal").close());
$("#cancel-modal").addEventListener("click", () => $("#problem-modal").close());
$("#problem-modal").addEventListener("click", (event) => { if (event.target === $("#problem-modal")) $("#problem-modal").close(); });
$("#problem-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const id = $("#problem-id").value;
  const existing = state.problems.find((item) => item.id === id);
  const problem = {
    id: id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`),
    subject: $("#problem-subject").value,
    question: $("#problem-question").value.trim(),
    answer: $("#problem-answer").value.trim(),
    memo: $("#problem-memo").value.trim(),
    createdAt: existing?.createdAt || new Date().toISOString(),
    reviewedAt: existing?.reviewedAt || null,
    mastered: existing?.mastered || false,
    correctCount: existing?.correctCount || 0,
  };
  if (existing) state.problems = state.problems.map((item) => item.id === id ? problem : item);
  else state.problems.unshift(problem);
  saveState();
  $("#problem-modal").close();
  render();
  showToast(existing ? "오답을 수정했어요." : "오답을 기록했어요. 잘하셨어요!");
});

$("#all-problems-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const problem = state.problems.find((item) => item.id === button.dataset.id);
  if (!problem) return;
  if (button.dataset.action === "edit") openProblemModal(problem);
  if (button.dataset.action === "review") startReview([problem]);
  if (button.dataset.action === "delete" && window.confirm("이 오답을 삭제할까요?")) {
    state.problems = state.problems.filter((item) => item.id !== problem.id);
    saveState();
    render();
    showToast("오답을 삭제했어요.");
  }
});

["#search-input", "#subject-filter", "#status-filter"].forEach((selector) => $(selector).addEventListener("input", renderProblems));
$("#subject-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-subject]");
  if (!button) return;
  activeSubject = activeSubject === button.dataset.subject ? "" : button.dataset.subject;
  setView("problems");
  $("#subject-filter").value = "";
  renderSubjects();
  renderProblems();
});

$("#add-subject").addEventListener("click", () => {
  $("#subject-form").reset();
  $("#subject-modal").showModal();
  $("#subject-name").focus();
});
$("#close-subject-modal").addEventListener("click", () => $("#subject-modal").close());
$("#cancel-subject").addEventListener("click", () => $("#subject-modal").close());
$("#subject-modal").addEventListener("click", (event) => { if (event.target === $("#subject-modal")) $("#subject-modal").close(); });
$("#subject-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const subject = $("#subject-name").value.trim();
  if (!subject) return;
  if (state.subjects.some((item) => item.toLocaleLowerCase() === subject.toLocaleLowerCase())) {
    showToast("이미 등록된 과목이에요.");
    return;
  }
  state.subjects.push(subject);
  saveState();
  $("#subject-modal").close();
  render();
  showToast(`${subject} 과목을 추가했어요.`);
});

$("#review-area").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.hasAttribute("data-review-start")) {
    if (!state.problems.some((item) => !item.mastered)) openProblemModal();
    else startReview();
  }
  if (button.hasAttribute("data-review-reveal")) {
    showAnswer = true;
    renderReview();
  }
  if (button.hasAttribute("data-review-again")) {
    showAnswer = false;
    reviewIndex = (reviewIndex + 1) % reviewQueue.length;
    renderReview();
  }
  if (button.hasAttribute("data-review-next")) {
    showAnswer = false;
    reviewIndex += 1;
    renderReview();
  }
  if (button.hasAttribute("data-review-correct")) {
    const problem = reviewQueue[reviewIndex];
    const current = state.problems.find((item) => item.id === problem.id);
    if (current) {
      current.correctCount += 1;
      current.reviewedAt = new Date().toISOString();
      current.mastered = current.correctCount >= 2;
      saveState();
    }
    showAnswer = false;
    reviewIndex += 1;
    render();
    showToast(current?.mastered ? "두 번 맞혔어요! 문제를 정복했어요." : "잘했어요! 한 번 더 맞히면 정복 완료예요.");
  }
});

