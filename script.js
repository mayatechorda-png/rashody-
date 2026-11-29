"use strict";

const storageKey = "rashody.v1";
const defaultCategories = ["Еда", "Транспорт", "Дом", "Другое"];
const moneyFormat = new Intl.NumberFormat("ru-RU");
const expenseForm = document.querySelector("#expense-form");
const amountField = document.querySelector("#amount");
const dateField = document.querySelector("#expense-date");
const categoryField = document.querySelector("#category");
const commentField = document.querySelector("#comment");
const categoryForm = document.querySelector("#category-form");
const categoryPanel = document.querySelector("#category-panel");
const categoryName = document.querySelector("#category-name");
const categoryToggle = document.querySelector("#toggle-category");
const storageError = document.querySelector("#storage-error");
const expenseList = document.querySelector("#expenses");
const emptyState = document.querySelector("#empty-state");
const monthTotal = document.querySelector("#month-total");

let state = { categories: [], expenses: [] };
let storageWasRead = false;

try {
  const stored = localStorage.getItem(storageKey);
  if (stored !== null) {
    state = JSON.parse(stored);
  }
  storageWasRead = true;
} catch {
  storageError.textContent = "Не удалось открыть сохранённые данные в браузере.";
  storageError.hidden = false;
}

function saveState(nextState) {
  if (!storageWasRead) {
    return false;
  }

  try {
    localStorage.setItem(storageKey, JSON.stringify(nextState));
  } catch {
    storageError.textContent = "Не удалось сохранить данные в браузере.";
    storageError.hidden = false;
    return false;
  }

  state = nextState;
  storageError.hidden = true;
  return true;
}

function localDate(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function setError(field, message = "") {
  const error = document.getElementById(field.getAttribute("aria-describedby"));
  error.textContent = message;
  error.hidden = !message;
  if (message) {
    field.setAttribute("aria-invalid", "true");
  } else {
    field.removeAttribute("aria-invalid");
  }
}

function formatMoney(amount) {
  const digits = moneyFormat.format(BigInt(amount)).replace(/[\u00a0\u202f]/g, " ");
  return `${digits} ₸`;
}

function renderCategories(selected = "") {
  categoryField.options.length = 1;
  for (const category of [...defaultCategories, ...state.categories]) {
    categoryField.add(new Option(category, category));
  }
  categoryField.value = selected;
}

function renderTotal() {
  const monthPrefix = localDate().slice(0, -2);
  const total = state.expenses.reduce((sum, expense) => {
    return expense.date.startsWith(monthPrefix) ? sum + BigInt(expense.amount) : sum;
  }, 0n);
  monthTotal.value = formatMoney(total);
}

function renderExpenses() {
  // The array starts with the last saved entry. Stable sorting preserves that order for equal dates.
  const sorted = [...state.expenses].sort((first, second) => {
    return second.date.length - first.date.length || second.date.localeCompare(first.date);
  });
  const items = document.createDocumentFragment();

  for (const expense of sorted) {
    const item = document.createElement("li");
    item.className = "expense";

    const category = document.createElement("span");
    category.className = "expense-category";
    category.textContent = expense.category;

    const amount = document.createElement("span");
    amount.className = "expense-amount";
    amount.textContent = formatMoney(expense.amount);

    const date = document.createElement("time");
    date.className = "expense-date";
    date.dateTime = expense.date;
    date.textContent = expense.date.split("-").reverse().join(".");

    item.append(category, amount, date);
    if (expense.comment) {
      const comment = document.createElement("p");
      comment.className = "expense-comment";
      comment.textContent = expense.comment;
      item.append(comment);
    }
    items.append(item);
  }

  expenseList.replaceChildren(items);
  expenseList.hidden = sorted.length === 0;
  emptyState.hidden = sorted.length > 0;
  renderTotal();
}

function setCategoryPanel(open) {
  categoryPanel.hidden = !open;
  categoryToggle.setAttribute("aria-expanded", String(open));
  categoryToggle.textContent = open ? "Отменить добавление" : "+ Добавить категорию";
  if (open) {
    categoryName.focus();
  } else {
    categoryForm.reset();
    setError(categoryName);
  }
}

categoryToggle.addEventListener("click", () => setCategoryPanel(categoryPanel.hidden));

categoryForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = categoryName.value.trim();
  if (!name) {
    setError(categoryName, "Введите название категории.");
    categoryName.focus();
    return;
  }

  const existing = [...defaultCategories, ...state.categories].find((category) => {
    return category.toLowerCase() === name.toLowerCase();
  });
  if (!existing && !saveState({ ...state, categories: [...state.categories, name] })) {
    return;
  }

  renderCategories(existing || name);
  setCategoryPanel(false);
  setError(categoryField);
  categoryField.focus();
});

expenseForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const enteredAmount = amountField.value.trim();
  const digits = enteredAmount.replace(/[ \u00a0\u202f]/g, "");
  const validAmount = /^(?:[0-9]+|[0-9]{1,3}(?:[ \u00a0\u202f][0-9]{3})+)$/.test(enteredAmount)
    && /[1-9]/.test(digits);

  setError(amountField, validAmount ? "" : "Введите целую сумму больше нуля, например 5 000.");
  setError(dateField, dateField.validity.valid ? "" : "Укажите дату траты.");
  setError(categoryField, categoryField.validity.valid ? "" : "Выберите категорию.");

  const invalidField = expenseForm.querySelector('[aria-invalid="true"]:not([form])');
  if (invalidField) {
    invalidField.focus();
    return;
  }

  const expense = {
    amount: BigInt(digits).toString(),
    category: categoryField.value,
    date: dateField.value,
    comment: commentField.value.trim(),
  };
  if (!saveState({ ...state, expenses: [expense, ...state.expenses] })) {
    return;
  }

  expenseForm.reset();
  dateField.value = localDate();
  setCategoryPanel(false);
  renderExpenses();
  amountField.focus();
});

for (const field of [amountField, dateField, categoryField, categoryName]) {
  field.addEventListener("input", () => setError(field));
}

function refreshTotalAtMidnight() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  setTimeout(() => {
    renderTotal();
    refreshTotalAtMidnight();
  }, midnight - now);
}

dateField.value = localDate();
renderCategories();
renderExpenses();
refreshTotalAtMidnight();
window.addEventListener("focus", renderTotal);
