"use strict";

const storageKey = "kir.inspections";
const inspectorsKey = "kir.inspectors";
const form = document.querySelector("#inspection-form");
const registrationInput = document.getElementById("registration");
const inspectorSelect = form.elements.namedItem("inspector");
const inspectorError = document.querySelector("#inspector-error");
const inspectorsForm = document.querySelector("#inspectors-form");
const inspectorName = inspectorsForm.elements.namedItem("name");
const inspectorsList = document.querySelector("#inspectors-list");
const inspectorsStatus = document.querySelector("#inspectors-status");
const registry = document.querySelector("#registry");
const empty = document.querySelector("#empty");
const registrySearch = document.querySelector("#registry-search");
const registryCategory = document.querySelector("#registry-category");
const registryFindings = document.querySelector("#registry-findings");
const registrySort = document.querySelector("#registry-sort");
const registryCount = document.querySelector("#registry-count");
const registryReset = document.querySelector("#registry-reset");
const registryNoResults = document.querySelector("#registry-no-results");
let registryEntries = [];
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
  ["inspector", "ФИО инспектора"],
  ["count", "Несоответствия"],
];

const selectedValueLabels = new Map([
  [form.elements.namedItem("category"), document.getElementById("inspection-category-text")],
  [inspectorSelect, document.getElementById("inspection-inspector-text")],
  [registryCategory, document.getElementById("registry-category-text")],
  [reportCategory, document.getElementById("report-category-text")],
]);
const textMeasure = document.createElement("canvas").getContext("2d");

function updateSelectedValueLabel(select) {
  const label = selectedValueLabels.get(select);
  const text = select.value ? select.selectedOptions[0].textContent : "";
  const style = getComputedStyle(select);
  textMeasure.font = style.font;
  // Leave room for the native dropdown arrow in addition to the CSS padding.
  const availableWidth = select.clientWidth - parseFloat(style.paddingLeft)
    - parseFloat(style.paddingRight) - 20;
  const visibleText = textMeasure.measureText(text).width > availableWidth ? text : "";
  if (label.textContent !== visibleText) label.textContent = visibleText;
}

const selectSizeObserver = new ResizeObserver((entries) => {
  for (const { target } of entries) updateSelectedValueLabel(target);
});
for (const select of selectedValueLabels.keys()) {
  select.addEventListener("change", () => updateSelectedValueLabel(select));
  selectSizeObserver.observe(select);
}
window.addEventListener("pageshow", () => {
  for (const select of selectedValueLabels.keys()) updateSelectedValueLabel(select);
});

function showInspectorsStatus(message, isError = false) {
  inspectorsStatus.classList.toggle("error", isError);
  inspectorsStatus.hidden = !message;
  inspectorsStatus.textContent = message;
}

function readInspectors() {
  const raw = localStorage.getItem(inspectorsKey);
  if (raw === null) return [];

  const names = JSON.parse(raw);
  if (!Array.isArray(names) || !names.every((name) =>
    typeof name === "string" && name !== "" && name === name.trim()
  ) || new Set(names).size !== names.length) {
    throw new SyntaxError();
  }
  return names;
}

function renderInspectors(names) {
  const selected = inspectorSelect.value;
  inspectorSelect.replaceChildren(
    new Option("Выберите инспектора", "", true),
    ...names.map((name) => new Option(name, name)),
  );
  inspectorSelect.value = names.includes(selected) ? selected : "";
  updateSelectedValueLabel(inspectorSelect);
  const needsInspector = names.length === 0;
  inspectorError.textContent = needsInspector ? "Добавьте инспектора в разделе «Инспекторы»." : "";
  inspectorSelect.removeAttribute("aria-invalid");

  inspectorsList.replaceChildren();
  return names.map((name) => {
    const item = document.createElement("li");
    const editor = document.createElement("form");
    editor.noValidate = true;
    const label = document.createElement("label");
    label.textContent = "ФИО инспектора";
    const input = document.createElement("input");
    input.defaultValue = name;
    input.required = true;
    input.setAttribute("aria-describedby", "inspectors-status");
    label.append(input);
    const save = document.createElement("button");
    save.type = "submit";
    save.textContent = "Сохранить";
    save.setAttribute("aria-label", `Сохранить изменения для «${name}»`);
    const cancel = document.createElement("button");
    cancel.type = "reset";
    cancel.textContent = "Отмена";
    cancel.setAttribute("aria-label", `Отменить изменения для «${name}»`);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Удалить";
    remove.setAttribute("aria-label", `Удалить «${name}»`);
    editor.append(label, save, cancel, remove);
    item.append(editor);
    inspectorsList.append(item);

    editor.addEventListener("submit", (event) => {
      event.preventDefault();
      updateInspectors(name, input);
    });
    editor.addEventListener("reset", () => {
      if (input.hasAttribute("aria-invalid")) {
        input.removeAttribute("aria-invalid");
        showInspectorsStatus("");
      }
    });
    remove.addEventListener("click", () => updateInspectors(name));
    return input;
  });
}

function showInspectorsStorageError(error, action) {
  if (error instanceof SyntaxError) {
    showInspectorsStatus("Сохранённый список инспекторов повреждён. Восстановите данные списка из резервной копии или откройте приложение в другом профиле браузера.", true);
    return;
  }
  showInspectorsStatus("", true);
  inspectorsStatus.hidden = false;
  showStorageError(error, action, inspectorsStatus);
}

function updateInspectors(previous, input) {
  const name = input?.value.trim();
  input?.removeAttribute("aria-invalid");
  if (input && !name) {
    showInspectorsStatus("Введите ФИО инспектора.", true);
    input.setAttribute("aria-invalid", "true");
    input.focus();
    return;
  }

  let names;
  let index;
  try {
    names = readInspectors();
    index = names.indexOf(previous);
    if (previous && index === -1) {
      renderInspectors(names);
      showInspectorsStatus("Этот вариант уже изменился в другой вкладке.", true);
      inspectorName.focus();
      return;
    }
    if (name !== previous && names.includes(name)) {
      showInspectorsStatus("Такой инспектор уже есть в списке.", true);
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return;
    }

    if (!previous) names.push(name);
    else if (input) names[index] = name;
    else names.splice(index, 1);
    localStorage.setItem(inspectorsKey, JSON.stringify(names));
  } catch (error) {
    showInspectorsStorageError(error, "сохранить список инспекторов");
    return;
  }

  const inputs = renderInspectors(names);
  if (!previous) inspectorName.value = "";
  showInspectorsStatus("Список инспекторов сохранён.");
  (input && previous ? inputs[index] : inspectorName).focus();
}

function refreshInspectors() {
  try {
    renderInspectors(readInspectors());
    showInspectorsStatus("");
  } catch (error) {
    showInspectorsStorageError(error, "загрузить список инспекторов");
  }
}

inspectorsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  updateInspectors(undefined, inspectorName);
});

function readRegistry() {
  const raw = localStorage.getItem(storageKey);
  if (raw === null) return { entries: [] };

  try {
    const entries = JSON.parse(raw);
    if (Array.isArray(entries) && entries.every((entry) =>
      entry && fields.every(([key]) => key === "inspector" || typeof entry[key] === "string")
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
  registryEntries = entries;
  empty.hidden = entries.length > 0;
  renderRegistryResults();
  renderDashboard(entries);
}

function renderRegistryResults() {
  const query = registrySearch.value.trim().toLowerCase();
  const category = registryCategory.value;
  const findings = registryFindings.value;
  const matches = registryEntries.filter((entry) =>
    (!query || entry.registration.toLowerCase().includes(query)) &&
    (!category || entry.category === category) &&
    (findings !== "positive" || /^0*[1-9]\d*$/.test(entry.count)) &&
    (findings !== "zero" || /^0+$/.test(entry.count))
  );
  registryNoResults.textContent = registryEntries.length > 0 && matches.length === 0
    ? "Объекты не найдены"
    : "";

  if (registrySort.value) {
    const direction = registrySort.value === "newest" ? -1 : 1;
    const dates = new Map(matches.map((entry) => [entry, inspectionDateKey(entry.date, true)]));
    matches.sort((first, second) => {
      const firstDate = dates.get(first);
      const secondDate = dates.get(second);
      if (!firstDate || !secondDate) return Number(!firstDate) - Number(!secondDate);
      return direction * firstDate.localeCompare(secondDate);
    });
  }
  renderObjects(registry, matches);
  registryCount.textContent = `Показано ${matches.length} из ${registryEntries.length}`;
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
      let content = entry[key];
      if (key === "date") content = displayDate(content);
      if (key === "inspector" && (typeof content !== "string" || !content.trim())) {
        content = "Не указано";
      }
      value.textContent = content;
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
    QuotaExceededError: "В локальном хранилище браузера нет места для записи. Освободите место или откройте приложение в другом профиле браузера.",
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

const allowedCategories = new Set();
for (const option of form.elements.namedItem("category").options) {
  if (option.value) {
    allowedCategories.add(option.value);
    reportCategory.append(option.cloneNode(true));
    registryCategory.append(option.cloneNode(true));
  }
}

reportForm.addEventListener("submit", (event) => {
  event.preventDefault();
  reportResult.hidden = true;
  reportPrint.disabled = true;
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
  reportPrint.disabled = false;
});

reportPrint.addEventListener("click", () => {
  if (reportResult.hidden || reportPrint.disabled) return;
  document.body.classList.add("printing-report");
  window.print();
});

window.addEventListener("afterprint", () => {
  document.body.classList.remove("printing-report");
});

const feedbackForm = document.getElementById("feedback-form");
const feedbackStatus = document.getElementById("feedback-status");

feedbackForm.addEventListener("submit", (event) => {
  event.preventDefault();
  feedbackForm.reset();
  feedbackStatus.textContent = "Спасибо, сообщение получено";
});

// Возвращает сообщение об ошибке для номера объекта.
function validateRegistration(registration) {
  if (registration === "") return "Введите заводской или регистрационный номер.";
  if (registration.length > 100) return "Номер должен содержать не более 100 символов.";
  if (registration.length < 3 || !/^[А-Яа-яЁёA-Za-z0-9]+(?:-[А-Яа-яЁёA-Za-z0-9]+)*$/.test(registration)) {
    return "Введите минимум 3 символа: русские или английские буквы, цифры. Дефис ставьте только между буквами или цифрами.";
  }
  return "";
}

// Проверяет уникальность номера в загруженном реестре.
function duplicateError(registration, entries) {
  const registrationKey = registration.toLowerCase();
  return entries.some((item) => item.registration.toLowerCase() === registrationKey)
    ? "Объект с таким номером уже есть в реестре." : "";
}

// Проверяет выбор по свежему списку и обновляет устаревшие варианты.
function validateInspector(name) {
  const names = readInspectors();
  if (names.includes(name)) return "";
  renderInspectors(names);
  return names.length === 0
    ? "Добавьте инспектора в разделе «Инспекторы»."
    : "Выберите инспектора из списка.";
}

// Проверяет дату инспекции по местному календарю.
function validateInspectionDate(value) {
  if (value === "") return "Введите дату инспекции.";
  const dateKey = inspectionDateKey(value);
  if (!dateKey) return "Введите корректную дату в формате ДД.ММ.ГГ.";
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  const todayKey = `${today.getFullYear()}-${month}-${day}`;
  return dateKey > todayKey ? "Дата инспекции не может быть позже сегодняшней." : "";
}

// Проверяет количество несоответствий.
function validateCount(value) {
  const count = Number(value);
  return /^\d+$/.test(value) && !Number.isNaN(count) && count <= 10000
    ? "" : "Введите целое число от 0 до 10 000.";
}

const validators = {
  registration: validateRegistration,
  category: (value) => allowedCategories.has(value) ? "" : "Выберите категорию из списка.",
  date: validateInspectionDate,
  inspector: validateInspector,
  count: validateCount,
};

// Показывает сообщение под полем и выделяет его рамкой.
function setFieldError(input, message) {
  document.getElementById(`${input.name}-error`).textContent = message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

// Повторно проверяет только исправляемое поле без переноса фокуса.
function recheckField(event) {
  const input = event.target;
  if (!input.hasAttribute("aria-invalid")) return;
  const value = input.value.trim();
  try {
    let message = validators[input.name](value);
    if (input === registrationInput && !message) {
      message = duplicateError(value, readRegistry().entries);
    }
    setFieldError(input, message);
  } catch (error) {
    if (input === inspectorSelect) showInspectorsStorageError(error, "загрузить список инспекторов");
    else showStorageError(error, "загрузить реестр");
  }
}

for (const [key] of fields) {
  const input = form.elements.namedItem(key);
  input.addEventListener("input", recheckField);
  input.addEventListener("change", recheckField);
}

// Проверяет поля формы перед добавлением объекта в реестр.
form.addEventListener("submit", (event) => {
  event.preventDefault();
  status.textContent = "";
  const entry = Object.fromEntries(fields.map(([key]) => [
    key, form.elements.namedItem(key).value.trim(),
  ]));
  const errors = {};
  let saved;
  try {
    saved = readRegistry();
  } catch (error) {
    showStorageError(error, "загрузить реестр");
  }

  try {
    errors.inspector = validators.inspector(entry.inspector);
  } catch (error) {
    status.textContent = "Не удалось сохранить объект. Проверьте список в разделе «Инспекторы».";
    showInspectorsStorageError(error, "загрузить список инспекторов");
    errors.inspector = inspectorsStatus.textContent;
  }

  let firstInvalid;
  for (const [key] of fields) {
    const input = form.elements.namedItem(key);
    if (input !== inspectorSelect) errors[key] = validators[key](entry[key]);
    if (input === registrationInput && !errors[key] && saved) {
      errors[key] = duplicateError(entry.registration, saved.entries);
    }
    setFieldError(input, errors[key]);
    if (errors[key]) firstInvalid ??= input;
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  if (!saved) return;
  entry.count = entry.count.replace(/^0+(?=\d)/, "");
  const entries = saved.entries;
  try {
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
  updateSelectedValueLabel(form.elements.namedItem("category"));
  updateSelectedValueLabel(inspectorSelect);
  status.textContent = "Объект добавлен в реестр.";
  registrationInput.focus();
});

registrySearch.addEventListener("input", renderRegistryResults);
registryCategory.addEventListener("change", renderRegistryResults);
registryFindings.addEventListener("change", renderRegistryResults);
registrySort.addEventListener("change", renderRegistryResults);
registryReset.addEventListener("click", () => {
  registrySearch.value = "";
  registryCategory.value = "";
  registryFindings.value = "";
  registrySort.value = "";
  updateSelectedValueLabel(registryCategory);
  renderRegistryResults();
});

window.addEventListener("storage", (event) => {
  if (event.key === storageKey || event.key === null) refreshRegistry();
  if (event.key === inspectorsKey || event.key === null) refreshInspectors();
});

refreshInspectors();
refreshRegistry();
