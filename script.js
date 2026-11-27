"use strict";

const storageKey = "kir.inspections";
const form = document.querySelector("#inspection-form");
const registry = document.querySelector("#registry");
const empty = document.querySelector("#empty");
const status = document.querySelector("#status");
const totalObjects = document.querySelector("#total-objects");
const totalFindings = document.querySelector("#total-findings");
const affectedObjects = document.querySelector("#affected-objects");
const chartEmpty = document.querySelector("#chart-empty");
const categoryChart = document.querySelector("#category-chart");
const dateInput = form.elements.namedItem("date");
const reportForm = document.querySelector("#report-form");
const reportStart = reportForm.elements.namedItem("start");
const reportEnd = reportForm.elements.namedItem("end");
const reportCategory = reportForm.elements.namedItem("category");
const reportResult = document.querySelector("#report-result");
const reportStatus = document.querySelector("#report-status");
const reportPrint = document.querySelector("#report-print");
const fields = [
  ["registration", "Заводской или регистрационный номер"],
  ["category", "Категория оборудования"],
  ["date", "Дата инспекции"],
  ["count", "Несоответствия"],
];

function readRegistry() {
  const raw = localStorage.getItem(storageKey);
  if (raw === null) return { entries: [] };

  try {
    const entries = JSON.parse(raw);
    if (Array.isArray(entries) && entries.every((entry) =>
      entry && fields.every(([key]) => typeof entry[key] === "string")
    )) {
      return { entries };
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  return { entries: [], damagedRecord: raw };
}

function inspectionDateKey(value, allowLongYear = false) {
  const parts = /^(\d{2})\.(\d{2})\.(\d{2}|\d{4})$/.exec(value);
  if (!parts) return "";

  const [, day, month, year] = parts;
  if (year.length === 4 && !allowLongYear) return "";

  const fullYear = year.length === 2 ? `20${year}` : year;
  const key = `${fullYear}-${month}-${day}`;
  const date = new Date(`${key}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(key) ? key : "";
}

function renderRegistry(entries) {
  empty.hidden = entries.length > 0;
  renderObjects(registry, entries);
  renderDashboard(entries);
}

function renderObjects(list, entries) {
  list.replaceChildren();

  for (const entry of entries) {
    const item = document.createElement("li");
    const details = document.createElement("dl");
    for (const [key, label] of fields) {
      const cell = document.createElement("div");
      const term = document.createElement("dt");
      const value = document.createElement("dd");
      term.textContent = label;
      value.textContent = key === "date" ? displayDate(entry.date) : entry[key];
      cell.append(term, value);
      details.append(cell);
    }
    item.append(details);
    list.append(item);
  }
}

function displayDate(value) {
  return value.replace(/\.(\d{2})(\d{2})$/, ".$2");
}

function renderMetrics(entries, objects, findingsOutput, affectedOutput) {
  let findings = 0n;
  let affected = 0;

  for (const entry of entries) {
    const count = /^\d+$/.test(entry.count) ? BigInt(entry.count) : 0n;
    findings += count;
    if (count > 0n) affected += 1;
  }

  objects.textContent = entries.length;
  findingsOutput.textContent = findings.toString();
  affectedOutput.textContent = affected;
}

function renderDashboard(entries) {
  const categories = new Map();
  let maxCategoryCount = 0;

  for (const entry of entries) {
    const categoryCount = (categories.get(entry.category) ?? 0) + 1;
    categories.set(entry.category, categoryCount);
    maxCategoryCount = Math.max(maxCategoryCount, categoryCount);
  }

  renderMetrics(entries, totalObjects, totalFindings, affectedObjects);
  chartEmpty.hidden = entries.length > 0;
  categoryChart.hidden = entries.length === 0;

  const bars = [];
  for (const [category, count] of categories) {
    const item = document.createElement("li");
    const label = document.createElement("span");
    const value = document.createElement("strong");
    const track = document.createElement("div");
    const bar = document.createElement("div");
    label.textContent = category;
    value.textContent = count;
    track.className = "chart-track";
    track.setAttribute("aria-hidden", "true");
    bar.style.width = `${count / maxCategoryCount * 100}%`;
    track.append(bar);
    item.append(label, value, track);
    bars.push(item);
  }
  categoryChart.replaceChildren(...bars);
}

function refreshRegistry() {
  try {
    const { entries, damagedRecord } = readRegistry();
    renderRegistry(entries);
    if (damagedRecord !== undefined) {
      status.textContent = "Сохранённый реестр повреждён. При добавлении объекта будет создан новый реестр, а исходные данные сохранятся в резервной копии.";
    }
  } catch (error) {
    empty.hidden = true;
    showStorageError(error, "загрузить реестр");
  }
}

function showStorageError(error, action, output = status) {
  const reasons = {
    SecurityError: "Браузер запретил доступ к локальному хранилищу. Откройте index.html напрямую в браузере и проверьте разрешения на сохранение локальных данных.",
    QuotaExceededError: "В локальном хранилище браузера нет места для записи.",
  };
  output.textContent = `Не удалось ${action}. ${reasons[error.name] ?? "Ошибка локального хранилища браузера."}`;
  console.error(error);
}

function formatDateInput(event) {
  const dateInput = event.currentTarget;
  if (!/^[\d.]*$/.test(dateInput.value)) return;

  const digits = dateInput.value.replace(/\D/g, "");
  if (digits.length > 6) return;

  const formatted = digits.match(/.{1,2}/g)?.join(".") ?? "";
  if (dateInput.value === formatted) return;

  const digitsBeforeCaret = dateInput.value.slice(0, dateInput.selectionStart).replace(/\D/g, "").length;
  dateInput.value = formatted;
  const caret = digitsBeforeCaret + Math.floor(Math.max(0, digitsBeforeCaret - 1) / 2);
  dateInput.setSelectionRange(caret, caret);
}

for (const input of [dateInput, reportStart, reportEnd]) {
  input.addEventListener("input", formatDateInput);
}

for (const option of form.elements.namedItem("category").options) {
  if (option.value) reportCategory.append(option.cloneNode(true));
}

reportForm.addEventListener("submit", (event) => {
  event.preventDefault();
  reportStatus.textContent = "";
  const start = reportStart.value.trim();
  const end = reportEnd.value.trim();
  const startKey = inspectionDateKey(start);
  const endKey = inspectionDateKey(end);
  const dateError = "Введите корректную дату в формате ДД.ММ.ГГ.";
  const startError = startKey ? "" : dateError;
  let endError = endKey ? "" : dateError;
  if (startKey && endKey && startKey > endKey) {
    endError = "Конечная дата должна быть не раньше начальной.";
  }

  for (const [input, message] of [[reportStart, startError], [reportEnd, endError]]) {
    document.querySelector(`#report-${input.name}-error`).textContent = message;
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }
  if (startError || endError) {
    (startError ? reportStart : reportEnd).focus();
    return;
  }

  let saved;
  try {
    saved = readRegistry();
  } catch (error) {
    showStorageError(error, "сформировать отчёт", reportStatus);
    return;
  }
  if (saved.damagedRecord !== undefined) {
    reportStatus.textContent = "Не удалось сформировать отчёт. Сохранённый реестр повреждён.";
    return;
  }

  const category = reportCategory.value;
  const entries = saved.entries.filter((entry) => {
    const date = inspectionDateKey(entry.date, true);
    return date >= startKey && date <= endKey && (!category || entry.category === category);
  });
  document.querySelector("#report-period").textContent = `Период: ${start}–${end}`;
  document.querySelector("#report-category").textContent = `Категория: ${category || "Все категории"}`;
  renderMetrics(entries, document.querySelector("#report-objects"),
    document.querySelector("#report-findings"), document.querySelector("#report-affected"));
  renderObjects(document.querySelector("#report-objects-list"), entries);
  document.querySelector("#report-empty").hidden = entries.length > 0;
  reportResult.hidden = false;
});

reportPrint.addEventListener("click", () => {
  document.body.classList.add("printing-report");
  window.print();
});

window.addEventListener("afterprint", () => {
  document.body.classList.remove("printing-report");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  status.textContent = "";
  const entry = Object.fromEntries(fields.map(([key]) => [
    key, form.elements.namedItem(key).value.trim(),
  ]));
  const errors = {
    registration: entry.registration ? "" : "Введите заводской или регистрационный номер.",
    category: entry.category ? "" : "Выберите категорию.",
    date: inspectionDateKey(entry.date) ? "" : "Введите корректную дату в формате ДД.ММ.ГГ.",
    count: /^\d+$/.test(entry.count) ? "" : "Введите целое число от 0.",
  };

  let firstInvalid;
  for (const [key] of fields) {
    const input = form.elements.namedItem(key);
    document.getElementById(`${key}-error`).textContent = errors[key];
    if (errors[key]) {
      input.setAttribute("aria-invalid", "true");
      firstInvalid ??= input;
    } else {
      input.removeAttribute("aria-invalid");
    }
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  entry.count = entry.count.replace(/^0+(?=\d)/, "");
  let entries;
  try {
    const saved = readRegistry();
    entries = saved.entries;
    if (entries.some((item) => item.registration === entry.registration)) {
      const registration = form.elements.namedItem("registration");
      document.querySelector("#registration-error").textContent = "Объект с таким номером уже есть в реестре.";
      registration.setAttribute("aria-invalid", "true");
      registration.focus();
      return;
    }
    entries.push(entry);
    if (saved.damagedRecord !== undefined) {
      localStorage.setItem(`${storageKey}.backup.${Date.now()}`, saved.damagedRecord);
    }
    localStorage.setItem(storageKey, JSON.stringify(entries));
  } catch (error) {
    showStorageError(error, "сохранить объект");
    return;
  }

  renderRegistry(entries);
  form.reset();
  status.textContent = "Объект добавлен в реестр.";
  form.elements.namedItem("registration").focus();
});

window.addEventListener("storage", (event) => {
  if (event.key === storageKey || event.key === null) refreshRegistry();
});

refreshRegistry();
