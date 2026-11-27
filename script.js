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

function isValidDate(value) {
  const parts = /^(\d{2})\.(\d{2})\.(\d{2})$/.exec(value);
  if (!parts) return false;

  const [, day, month, shortYear] = parts.map(Number);
  const year = 2000 + shortYear;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function renderRegistry(entries) {
  registry.replaceChildren();
  empty.hidden = entries.length > 0;

  for (const entry of entries) {
    const item = document.createElement("li");
    const details = document.createElement("dl");
    for (const [key, label] of fields) {
      const cell = document.createElement("div");
      const term = document.createElement("dt");
      const value = document.createElement("dd");
      term.textContent = label;
      value.textContent = key === "date" ? entry.date.replace(/\.(\d{2})(\d{2})$/, ".$2") : entry[key];
      cell.append(term, value);
      details.append(cell);
    }
    item.append(details);
    registry.append(item);
  }
  renderDashboard(entries);
}

function renderDashboard(entries) {
  const categories = new Map();
  let findings = 0n;
  let affected = 0;
  let maxCategoryCount = 0;

  for (const entry of entries) {
    const categoryCount = (categories.get(entry.category) ?? 0) + 1;
    categories.set(entry.category, categoryCount);
    maxCategoryCount = Math.max(maxCategoryCount, categoryCount);

    const count = /^\d+$/.test(entry.count) ? BigInt(entry.count) : 0n;
    findings += count;
    if (count > 0n) affected += 1;
  }

  totalObjects.textContent = entries.length;
  totalFindings.textContent = findings.toString();
  affectedObjects.textContent = affected;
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

function showStorageError(error, action) {
  const reasons = {
    SecurityError: "Браузер запретил доступ к локальному хранилищу. Откройте index.html напрямую в браузере и проверьте разрешения на сохранение локальных данных.",
    QuotaExceededError: "В локальном хранилище браузера нет места для записи.",
  };
  status.textContent = `Не удалось ${action}. ${reasons[error.name] ?? "Ошибка локального хранилища браузера."}`;
  console.error(error);
}

dateInput.addEventListener("input", () => {
  if (!/^[\d.]*$/.test(dateInput.value)) return;

  const digits = dateInput.value.replace(/\D/g, "");
  if (digits.length > 6) return;

  const formatted = digits.match(/.{1,2}/g)?.join(".") ?? "";
  if (dateInput.value === formatted) return;

  const digitsBeforeCaret = dateInput.value.slice(0, dateInput.selectionStart).replace(/\D/g, "").length;
  dateInput.value = formatted;
  const caret = digitsBeforeCaret + Math.floor(Math.max(0, digitsBeforeCaret - 1) / 2);
  dateInput.setSelectionRange(caret, caret);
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
    date: isValidDate(entry.date) ? "" : "Введите корректную дату в формате ДД.ММ.ГГ.",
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
