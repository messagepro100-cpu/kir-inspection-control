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

// Возвращает ФИО из старой строки или записи с контактами.
function getInspectorName(record) {
  return typeof record === "string" ? record : record?.name;
}

// Читает оба формата без перезаписи старых записей.
function readInspectorRecords() {
  const records = JSON.parse(localStorage.getItem(inspectorsKey) ?? "[]");
  if (!Array.isArray(records)) throw new SyntaxError();
  const names = new Set();
  for (const record of records) {
    const name = getInspectorName(record);
    if (typeof name !== "string" || !name || name !== name.trim() || names.has(name)
      || (typeof record !== "string" && [record.email, record.phone].some(
        value => value !== undefined && typeof value !== "string"
      ))) throw new SyntaxError();
    names.add(name);
  }
  return records;
}

// Оставляет прежний список ФИО для формы объекта.
function readInspectors() {
  return readInspectorRecords().map(getInspectorName);
}

// Форматирует номер, не отбрасывая лишние цифры и неверный код.
function formatInspectorPhone(value) {
  if (!/^[+\d ()-]*$/.test(value)) return value;
  const digits = value.replace(/\D/g, "");
  if (!digits.startsWith("7")) return value;
  let phone = "+7";
  if (digits.length > 1) phone += " (" + digits.slice(1, 4);
  if (digits.length > 4) phone += ") " + digits.slice(4, 7);
  if (digits.length > 7) phone += "-" + digits.slice(7, 9);
  if (digits.length > 9) phone += "-" + digits.slice(9);
  return phone;
}

// Проверяет одно поле в обеих формах инспектора.
function inspectorFieldMessage(input) {
  const value = input.value.trim();
  if (input.name === "name") {
    const valid = value.length <= 100 && /\p{L}/u.test(value)
      && /^(?:[ -]|(?=\p{L})[\p{Script=Cyrillic}\p{Script=Latin}])+$/u.test(value);
    return valid ? "" : "Введите ФИО без цифр и специальных символов";
  }
  if (input.name === "email") {
    const valid = value.includes("@") && !input.validity.typeMismatch
      && /^[^@\s.]+(?:\.[^@\s.]+)*@[^@\s.]+(?:\.[^@\s.]+)+$/.test(value);
    return valid ? "" : "Введите корректный адрес электронной почты, например name@mail.kz";
  }
  return /^\+7 \(\d{3}\) \d{3}-\d{2}-\d{2}$/.test(formatInspectorPhone(value))
    ? "" : "Введите номер телефона полностью: +7 (XXX) XXX-XX-XX";
}

// Показывает сообщение у конкретного экземпляра поля.
function showInspectorError(input, message) {
  document.getElementById(input.getAttribute("aria-describedby")).textContent = message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

// Сохраняет позицию курсора относительно цифр при правке номера.
function maskInspectorPhone(input) {
  const position = input.selectionStart;
  const before = input.value.slice(0, position);
  const formatted = formatInspectorPhone(input.value);
  if (formatted === input.value) return;
  input.value = formatted;
  const cursor = formatInspectorPhone(before).length;
  input.setSelectionRange(cursor, cursor);
}

// Подключает проверку, исправление ошибок и отмену изменений.
function bindInspectorForm(editor, previous) {
  const inputs = editor.querySelectorAll("input");
  for (const input of inputs) {
    input.addEventListener("input", () => {
      if (input.name === "phone") maskInspectorPhone(input);
      if (input.hasAttribute("aria-invalid")) showInspectorError(input, inspectorFieldMessage(input));
    });
  }
  editor.addEventListener("reset", () => {
    for (const input of inputs) showInspectorError(input, "");
  });
  editor.addEventListener("submit", (event) => {
    event.preventDefault();
    showInspectorsStatus("");
    const record = {};
    for (const input of inputs) {
      record[input.name] = input.value.trim();
      showInspectorError(input, inspectorFieldMessage(input));
    }
    record.phone = formatInspectorPhone(record.phone);
    updateInspectors(previous, editor, record);
  });
}

// Копирует разметку полей с отдельными идентификаторами и значениями.
function appendInspectorFields(editor, record, index) {
  for (const source of inspectorsForm.querySelectorAll("label")) {
    const label = source.cloneNode(true);
    const input = label.querySelector("input");
    const error = label.querySelector("span");
    input.id += "-" + index;
    error.id = input.id + "-error";
    input.setAttribute("aria-describedby", error.id);
    input.removeAttribute("aria-invalid");
    error.textContent = "";
    input.defaultValue = input.name === "name" ? getInspectorName(record) : record[input.name] ?? "";
    input.value = input.defaultValue;
    editor.append(label);
  }
}

// Обновляет выбор ФИО и формы редактирования.
function renderInspectors(records) {
  const names = records.map(getInspectorName);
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
  return names.map((name, index) => {
    const item = document.createElement("li");
    const editor = document.createElement("form");
    editor.noValidate = true;
    appendInspectorFields(editor, records[index], index);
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
    editor.append(save, cancel, remove);
    item.append(editor);
    inspectorsList.append(item);

    bindInspectorForm(editor, name);
    remove.addEventListener("click", () => updateInspectors(name));
    return editor.elements.namedItem("name");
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

// Проверяет уникальность ФИО и сохраняет только корректные изменения.
function updateInspectors(previous, editor, record) {
  let records;
  let index;
  try {
    records = readInspectorRecords();
    const names = records.map(getInspectorName);
    index = names.indexOf(previous);
    if (previous && index === -1) {
      showInspectorsStatus("Этот вариант уже изменился в другой вкладке.", true);
      return;
    }
    if (editor) {
      if (record.name !== previous && names.includes(record.name)) {
        showInspectorError(editor.elements.namedItem("name"), "Такой инспектор уже есть в списке.");
      }
      const firstInvalid = editor.querySelector('[aria-invalid="true"]');
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }
      if (previous) records[index] = record;
      else records.push(record);
    } else {
      records.splice(index, 1);
    }
    localStorage.setItem(inspectorsKey, JSON.stringify(records));
  } catch (error) {
    showInspectorsStorageError(error, "сохранить список инспекторов");
    return;
  }

  const inputs = renderInspectors(records);
  if (!previous) inspectorsForm.reset();
  showInspectorsStatus("Список инспекторов сохранён.");
  (editor && previous ? inputs[index] : inspectorName).focus();
}

function refreshInspectors() {
  try {
    renderInspectors(readInspectorRecords());
    showInspectorsStatus("");
  } catch (error) {
    showInspectorsStorageError(error, "загрузить список инспекторов");
  }
}

bindInspectorForm(inspectorsForm);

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
  renderInspectors(readInspectorRecords());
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
