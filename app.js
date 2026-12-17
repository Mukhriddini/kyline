"use strict";

const SAMPLE_ENV = `# Основные настройки сервера
NODE_ENV=production
PORT=3000
appName=MyService
BACKUP_PORT=70000

# Сеть и контакты
API_URL=https://api.myapp.ru
WRONG_URL=ftp://files.local
ADMIN_EMAIL=dev@company.ru
SUPPORT_EMAIL=broken-mail@site

# Секреты и ключи
JWT_SECRET=Str0ng!Pass99
DB_PASSWORD=qwerty
STRIPE_API_KEY="Sk_Live_987654321"
NODE_ENV=staging
BROKEN LINE WITHOUT EQUALS`;

const ENV_PAIR = /^\s*(?<key>[^=\s]+)\s*=(?<value>.*)$/;
const KEY_FORMAT = /^[A-Z][A-Z0-9_]*$/;
const SECRET_SUFFIX = /(SECRET|PASSWORD|TOKEN|KEY)$/;
const SECRET_STRENGTH = /^(?=.{10,}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?!.*\s).+$/;
const PORT_SUFFIX = /PORT$/;
const URL_SUFFIX = /URL$/;
const EMAIL_NAME = /EMAIL/;
const PORT_VALUE = /^\d+$/;
const URL_VALUE = /^https?:\/\/(?:localhost(?::\d{1,5})?(?:\/[^\s]*)?|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?::\d{1,5})?(?:\/[^\s]*)?)$/i;
const EMAIL_VALUE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;
const EMAIL_PLACEHOLDER = "admin@example.com"; // taste-skill-ignore: required safe .env template value

const input = document.querySelector("#env-input");
const resultsBody = document.querySelector("#results-body");
const filterButtons = [...document.querySelectorAll("[data-filter]")];
const sampleButton = document.querySelector("#insert-sample");
const validateButton = document.querySelector("#validate-config");
const generateButton = document.querySelector("#generate-example");
const copyButton = document.querySelector("#copy-example");
const downloadButton = document.querySelector("#download-example");
const exampleOutput = document.querySelector("#example-output");
const outputState = document.querySelector("#output-state");
const actionStatus = document.querySelector("#action-status");
const resultsCaption = document.querySelector("#results-caption");
const inputMeta = document.querySelector("#input-meta");

let currentResults = [];
let activeFilter = "all";
let generatedExample = "";
let hasCheckedConfig = false;

function parseEnv(text) {
  const seenKeys = new Set();
  const results = [];

  text.split(/\r?\n/).forEach((line, index) => {
    if (/^[\t ]*$/.test(line) || /^\s*#/.test(line)) return;

    const match = line.match(ENV_PAIR);
    if (!match || !match.groups) {
      results.push({
        line: index + 1,
        key: "",
        value: line.trim(),
        displayValue: line.trim(),
        errors: ["Синтаксическая ошибка: ожидается КЛЮЧ=ЗНАЧЕНИЕ"],
        syntaxError: true,
        secret: false,
      });
      return;
    }

    const key = match.groups.key;
    const rawValue = match.groups.value;
    const value = rawValue.trim().replace(/^["']|["']$/g, "").trim();
    const errors = [];

    if (seenKeys.has(key)) errors.push("Дубликат ключа");
    else seenKeys.add(key);

    if (!KEY_FORMAT.test(key)) errors.push("Имя ключа должно быть в формате UPPER_SNAKE_CASE");
    if (!value) errors.push("Значение не может быть пустым");

    if (value) {
      if (PORT_SUFFIX.test(key) && (!PORT_VALUE.test(value) || Number(value) < 1 || Number(value) > 65535)) {
        errors.push("Порт должен быть числом от 1 до 65535");
      }
      if (URL_SUFFIX.test(key) && !URL_VALUE.test(value)) {
        errors.push("URL должен начинаться с http:// или https:// и содержать корректный домен");
      }
      if (EMAIL_NAME.test(key) && !EMAIL_VALUE.test(value)) {
        errors.push("Укажите email вида имя@домен.зона");
      }
      if (SECRET_SUFFIX.test(key) && !SECRET_STRENGTH.test(value)) {
        errors.push("Секрет: от 10 символов, строчная и заглавная буквы, цифра, без пробелов");
      }
    }

    const secret = SECRET_SUFFIX.test(key);
    results.push({
      line: index + 1,
      key,
      value,
      displayValue: secret ? "••••••••" : (value || "(пусто)"),
      errors,
      syntaxError: false,
      secret,
    });
  });

  return results;
}

function createCell(tagName, className, value) {
  const cell = document.createElement(tagName);
  if (className) cell.className = className;
  if (value !== undefined) cell.textContent = value;
  return cell;
}

function renderResults() {
  const visibleResults = activeFilter === "errors"
    ? currentResults.filter((result) => result.errors.length > 0)
    : currentResults;

  resultsBody.replaceChildren();
  if (visibleResults.length === 0) {
    const row = document.createElement("tr");
    row.className = "empty-row";
    const cell = createCell("td", "", hasCheckedConfig ? "Ошибок для выбранного фильтра нет." : "Результаты появятся после проверки файла.");
    cell.colSpan = 4;
    row.append(cell);
    resultsBody.append(row);
    return;
  }

  visibleResults.forEach((result) => {
    const row = document.createElement("tr");
    row.append(createCell("td", "row-number", String(result.line)));
    row.append(createCell("td", "row-key", result.key || "—"));

    const valueCell = document.createElement("td");
    const value = createCell("span", `row-value${result.secret ? " is-secret" : ""}`, result.displayValue);
    if (result.secret) value.setAttribute("aria-label", "Секретное значение скрыто");
    valueCell.append(value);
    row.append(valueCell);

    const statusCell = document.createElement("td");
    const status = document.createElement("div");
    status.className = `status-cell${result.errors.length ? " is-error" : ""}`;
    const dot = createCell("span", "status-dot");
    dot.setAttribute("aria-hidden", "true");
    const description = createCell("div", "status-text");
    if (result.errors.length) {
      const list = document.createElement("ul");
      result.errors.forEach((error) => list.append(createCell("li", "", error)));
      description.append(list);
    } else {
      description.textContent = "Валидно";
    }
    status.append(dot, description);
    statusCell.append(status);
    row.append(statusCell);
    resultsBody.append(row);
  });
}

function updateSummary() {
  const total = currentResults.length;
  const errors = currentResults.filter((result) => result.errors.length > 0).length;
  const syntax = currentResults.filter((result) => result.syntaxError).length;
  const valid = total - errors;

  document.querySelector("#stat-total").textContent = String(total);
  document.querySelector("#stat-valid").textContent = String(valid);
  document.querySelector("#stat-errors").textContent = String(errors);
  document.querySelector("#stat-syntax").textContent = String(syntax);
  resultsCaption.textContent = total
    ? `${valid} строк без замечаний · ${errors} ${errors === 1 ? "строка требует" : "строк требуют"} внимания.`
    : "Настройки не найдены: проверьте, что файл содержит строки КЛЮЧ=ЗНАЧЕНИЕ.";
  inputMeta.textContent = `${input.value.split(/\r?\n/).length} строк в редакторе`;
}

function validateConfig() {
  currentResults = parseEnv(input.value);
  hasCheckedConfig = true;
  updateSummary();
  renderResults();
  actionStatus.textContent = "";
  actionStatus.classList.remove("is-error");
}

function clearStaleResults() {
  if (!hasCheckedConfig) return;
  hasCheckedConfig = false;
  currentResults = [];
  document.querySelector("#stat-total").textContent = "0";
  document.querySelector("#stat-valid").textContent = "0";
  document.querySelector("#stat-errors").textContent = "0";
  document.querySelector("#stat-syntax").textContent = "0";
  resultsCaption.textContent = "Исходник изменён. Проверьте конфиг повторно.";
  renderResults();
}

function generateSafeExample(text) {
  return text
    .replace(/^(\s*[^\s=]*(?:SECRET|PASSWORD|TOKEN|KEY)\s*=).*$/gm, "$1CHANGE_ME")
    .replace(/^(\s*[^\s=]*EMAIL[^\s=]*\s*=).*$/gm, `$1${EMAIL_PLACEHOLDER}`);
}

function setActionMessage(message, isError = false) {
  actionStatus.textContent = message;
  actionStatus.classList.toggle("is-error", isError);
}

sampleButton.addEventListener("click", () => {
  input.value = SAMPLE_ENV;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.focus();
});

validateButton.addEventListener("click", validateConfig);

input.addEventListener("input", () => {
  inputMeta.textContent = `${input.value.split(/\r?\n/).length} строк в редакторе`;
  clearStaleResults();
  if (generatedExample) {
    generatedExample = "";
    copyButton.disabled = true;
    downloadButton.disabled = true;
    outputState.textContent = "Исходник изменён · сформируйте заново";
    exampleOutput.replaceChildren(createCell("code", "", "Исходник изменён. Сформируйте шаблон заново."));
    setActionMessage("");
  }
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((filterButton) => {
      const selected = filterButton === button;
      filterButton.classList.toggle("is-selected", selected);
      filterButton.setAttribute("aria-pressed", String(selected));
    });
    renderResults();
  });
});

generateButton.addEventListener("click", () => {
  generatedExample = generateSafeExample(input.value);
  const code = createCell("code", "", generatedExample || "");
  exampleOutput.replaceChildren(code);
  outputState.textContent = "Готово · секреты заменены";
  copyButton.disabled = false;
  downloadButton.disabled = false;
  setActionMessage("Шаблон создан. Проверьте его перед коммитом.");
});

copyButton.addEventListener("click", async () => {
  if (!generatedExample) return;
  try {
    await navigator.clipboard.writeText(generatedExample);
    setActionMessage("Содержимое .env.example скопировано.");
  } catch {
    setActionMessage("Браузер запретил доступ к буферу обмена.", true);
  }
});

downloadButton.addEventListener("click", () => {
  if (!generatedExample) return;
  const blob = new Blob([generatedExample], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = ".env.example";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  setActionMessage("Файл .env.example скачан.");
});

document.querySelectorAll(".side-nav .nav-link").forEach((link) => {
  link.addEventListener("click", () => {
    document.querySelectorAll(".side-nav .nav-link").forEach((item) => {
      item.classList.toggle("is-active", item === link);
      if (item === link) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
  });
});
