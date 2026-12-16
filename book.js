const cartKey = "victory-pages-cart";
const catalogGrid = document.querySelector("[data-store-books]");
const featuredGrid = document.querySelector("[data-featured-books]");
const filterList = document.querySelector("[data-book-filters]");
const searchField = document.querySelector("[data-book-search]");
const resultCount = document.querySelector("[data-result-count]");
const emptyState = document.querySelector("[data-empty-state]");
const toast = document.querySelector(".toast");

let activeCategory = "all";
let cart = readCart();
let savedBookIds = readSavedBooks();
let showSavedOnly = false;
let toastTimer;

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(cartKey) || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((item) =>
      item && Number.isInteger(item.book_id) && Number.isInteger(item.quantity)
      && item.quantity >= 1 && item.quantity <= 10
    );
  } catch {
    return [];
  }
}

function readSavedBooks() {
  try {
    const saved = JSON.parse(localStorage.getItem("victory-pages-shelf") || "[]");
    if (!Array.isArray(saved)) return [];
    return [...new Set(saved.filter((id) => Number.isInteger(id) && id > 0))];
  } catch {
    return [];
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  })[character]);
}

function toggleSavedBook(id) {
  if (savedBookIds.includes(id)) {
    savedBookIds = savedBookIds.filter((savedId) => savedId !== id);
    showToast("Removed from your shelf.");
  } else {
    savedBookIds.push(id);
    showToast("Saved to your shelf.");
  }
  updateShelfCounts();
  loadBooks();
}

function money(cents) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2600);
}

function updateCartCount() {
  const count = cart.reduce((total, item) => total + item.quantity, 0);
  document.querySelectorAll("[data-cart-count]").forEach((element) => {
    element.textContent = count;
  });
  localStorage.setItem(cartKey, JSON.stringify(cart));
}

function updateShelfCounts() {
  document.querySelectorAll("[data-shelf-total], [data-shelf-count]").forEach((element) => {
    element.textContent = savedBookIds.length;
  });
  document.querySelectorAll("[data-shelf-toggle]").forEach((button) => {
    button.setAttribute("aria-pressed", String(showSavedOnly));
    button.classList.toggle("is-active", showSavedOnly);
  });
  localStorage.setItem("victory-pages-shelf", JSON.stringify(savedBookIds));
}

function bookCard(book) {
  const isSaved = savedBookIds.includes(book.id);
  return `<article class="book-card">
    <button class="cover-button" type="button" data-open-book="${book.id}" aria-label="Read a preview of ${escapeHtml(book.title)}">
      <span class="book-cover" style="--cover:${escapeHtml(book.color)};--cover-accent:${escapeHtml(book.accent)}">
        <span class="cover-tag">${escapeHtml(book.tag)}</span><span class="cover-title">${escapeHtml(book.title)}</span>
        <span class="cover-flower" aria-hidden="true">✦</span><span class="cover-author">${escapeHtml(book.author)}</span>
      </span><span class="cover-action">Read a preview <span>↗</span></span>
    </button>
    <div class="book-info"><div class="book-meta"><span>${escapeHtml(book.category)}</span><span class="book-rating">★ ${escapeHtml(book.rating)}</span></div>
      <div class="book-title-row"><button class="book-title" type="button" data-open-book="${book.id}">${escapeHtml(book.title)}</button><button class="shelf-button${isSaved ? " is-saved" : ""}" type="button" data-save-book="${book.id}" aria-label="${isSaved ? "Remove from" : "Save to"} my shelf" aria-pressed="${isSaved}">${isSaved ? "♥" : "♡"}</button></div>
      <p class="book-author">by ${escapeHtml(book.author)}</p>
      <div class="book-buy-row"><span class="book-price">${money(book.price_cents)}</span><button class="add-button" type="button" data-add-book="${book.id}" aria-label="Add ${escapeHtml(book.title)} to basket">Add to basket <span>+</span></button></div>
    </div>
  </article>`;
}

async function loadBooks() {
  const params = new URLSearchParams();
  const query = searchField ? searchField.value.trim() : "";
  if (query) params.set("q", query);
  if (activeCategory !== "all") params.set("category", activeCategory);
  try {
    const response = await fetch(`/api/books?${params}`);
    const allBooks = await response.json();
    if (!response.ok) throw new Error(allBooks.error || "The book library is unavailable.");
    if (activeCategory === "all" && !query) {
      document.querySelectorAll("[data-book-total]").forEach((element) => {
        element.textContent = allBooks.length;
      });
    }
    const books = showSavedOnly
      ? allBooks.filter((book) => savedBookIds.includes(book.id))
      : allBooks;
    if (catalogGrid) {
      catalogGrid.innerHTML = books.map(bookCard).join("");
      if (resultCount) {
        resultCount.textContent = showSavedOnly
          ? `${books.length} saved ${books.length === 1 ? "e-book" : "e-books"} on your shelf`
          : `${books.length} ${books.length === 1 ? "e-book" : "e-books"} to explore`;
      }
      if (emptyState) emptyState.hidden = books.length > 0;
    }
    if (featuredGrid) {
      const favorites = books.slice(0, 4);
      featuredGrid.innerHTML = favorites.map(bookCard).join("");
      if (favorites.length === 0) featuredGrid.innerHTML = `<p class="loading-note">The library is being refreshed. Please visit us again soon.</p>`;
    }
  } catch (error) {
    const message = `<p class="load-error">${escapeHtml(error.message || "The library could not be loaded. Please try again.")}</p>`;
    if (catalogGrid) catalogGrid.innerHTML = message;
    if (featuredGrid) featuredGrid.innerHTML = message;
    if (emptyState) emptyState.hidden = true;
  }
}

async function loadCategories() {
  if (!filterList) return;
  try {
    const response = await fetch("/api/categories");
    const categories = await response.json();
    if (!response.ok) throw new Error(categories.error || "Categories are unavailable.");
    document.querySelectorAll("[data-category-total]").forEach((element) => {
      element.textContent = categories.length;
    });
    filterList.innerHTML = `<button class="filter-chip${activeCategory === "all" ? " active" : ""}" type="button" data-category="all">Everything</button>`
      + categories.map((category) => `<button class="filter-chip${activeCategory === category ? " active" : ""}" type="button" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join("");
  } catch (error) {
    filterList.innerHTML = `<span class="load-error">${escapeHtml(error.message || "Categories are unavailable.")}</span>`;
  }
}

function addToCart(id) {
  const item = cart.find((entry) => entry.book_id === id);
  if (item) {
    if (item.quantity >= 10) {
      showToast("You can add up to 10 copies of one e-book.");
      return;
    }
    item.quantity += 1;
  } else {
    cart.push({ book_id: id, quantity: 1 });
  }
  updateCartCount();
  updateShelfCounts();
  showToast("Added to your basket.");
}

function ensureDialogs() {
  let bookDialog = document.querySelector("#book-dialog");
  if (!bookDialog) {
    bookDialog = document.createElement("dialog");
    bookDialog.id = "book-dialog";
    bookDialog.className = "site-dialog book-dialog";
    document.body.append(bookDialog);
  }
  let cartDialog = document.querySelector("#cart-dialog");
  if (!cartDialog) {
    cartDialog = document.createElement("dialog");
    cartDialog.id = "cart-dialog";
    cartDialog.className = "site-dialog cart-dialog";
    document.body.append(cartDialog);
  }
  [bookDialog, cartDialog].forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
  return { bookDialog, cartDialog };
}

const dialogs = ensureDialogs();

async function openBook(id) {
  try {
    const response = await fetch(`/api/books/${id}`);
    const book = await response.json();
    if (!response.ok) throw new Error(book.error || "This e-book is unavailable.");
    dialogs.bookDialog.innerHTML = `<button class="dialog-close" type="button" data-close-dialog aria-label="Close preview">×</button>
      <div class="book-dialog-content"><div class="dialog-cover-art"><div class="book-cover dialog-cover" style="--cover:${escapeHtml(book.color)};--cover-accent:${escapeHtml(book.accent)}"><span class="cover-tag">${escapeHtml(book.tag)}</span><span class="cover-title">${escapeHtml(book.title)}</span><span class="cover-flower">✦</span><span class="cover-author">${escapeHtml(book.author)}</span></div></div>
      <div class="dialog-book-details"><p class="eyebrow"><span></span> ${escapeHtml(book.category.toUpperCase())} · ${book.pages} PAGES</p><h2>${escapeHtml(book.title)}</h2><p class="dialog-author">by ${escapeHtml(book.author)} <span class="book-rating">★ ${escapeHtml(book.rating)}</span></p><p class="dialog-description">${escapeHtml(book.description)}</p><div class="preview-label"><span>A SHORT PREVIEW</span><i></i></div><p class="preview-copy">${escapeHtml(book.preview)}</p><div class="dialog-buy"><strong>${money(book.price_cents)}</strong><button class="button button-dark" type="button" data-add-book="${book.id}">Add to basket <span>+</span></button></div></div></div>`;
    dialogs.bookDialog.showModal();
  } catch (error) {
    showToast(error.message || "This e-book is unavailable right now.");
  }
}

async function openCart() {
  const dialog = dialogs.cartDialog;
  dialog.innerHTML = `<button class="dialog-close" type="button" data-close-dialog aria-label="Close basket">×</button><div class="cart-dialog-content"><p class="eyebrow"><span></span> YOUR READING LIST</p><h2>Your basket.</h2><p class="loading-note">Just a moment…</p></div>`;
  dialog.showModal();
  try {
    const items = await Promise.all(cart.map(async (entry) => {
      const response = await fetch(`/api/books/${entry.book_id}`);
      const book = await response.json();
      if (!response.ok) throw new Error(book.error || "A book in your basket is unavailable.");
      return { ...entry, book };
    }));
    if (!dialog.open) return;
    const total = items.reduce((sum, item) => sum + item.book.price_cents * item.quantity, 0);
    const itemMarkup = items.length ? items.map((item) => `<div class="cart-item"><div class="cart-mini-cover" style="--cover:${escapeHtml(item.book.color)}">${escapeHtml(item.book.title.slice(0, 1))}</div><div class="cart-item-details"><strong>${escapeHtml(item.book.title)}</strong><small>${money(item.book.price_cents)} each</small><label>Qty <select data-cart-quantity="${item.book_id}" aria-label="Quantity of ${escapeHtml(item.book.title)}">${[1,2,3,4,5,6,7,8,9,10].map((quantity) => `<option value="${quantity}"${quantity === item.quantity ? " selected" : ""}>${quantity}</option>`).join("")}</select></label></div><strong class="cart-line-total">${money(item.book.price_cents * item.quantity)}</strong><button class="remove-item" type="button" data-remove-book="${item.book_id}" aria-label="Remove ${escapeHtml(item.book.title)}">×</button></div>`).join("") : `<div class="cart-empty"><span>✦</span><h3>Your next read is waiting.</h3><p>Your basket is empty for now.</p><a class="button button-outline" href="/store.html">Browse the store <span>↗</span></a></div>`;
    dialog.innerHTML = `<button class="dialog-close" type="button" data-close-dialog aria-label="Close basket">×</button><div class="cart-dialog-content"><p class="eyebrow"><span></span> YOUR READING LIST</p><h2>Your basket.</h2><div class="cart-items">${itemMarkup}</div>${items.length ? `<div class="cart-total"><span>Basket total</span><strong>${money(total)}</strong></div><form class="checkout-form" data-checkout-form><label for="checkout-email">Email for your order request</label><div class="checkout-row"><input id="checkout-email" name="email" type="email" placeholder="you@example.com" autocomplete="email" maxlength="254" required><button class="button button-dark" type="submit">Continue <span>↗</span></button></div><p class="form-message">This demo saves your order request but does not process payment or deliver e-books.</p></form>` : ""}</div>`;
  } catch (error) {
    if (!dialog.open) return;
    dialog.querySelector(".cart-dialog-content").innerHTML += `<p class="form-message error">${escapeHtml(error.message || "Could not load your basket.")}</p>`;
  }
}

document.addEventListener("click", (event) => {
  const addButton = event.target.closest("[data-add-book]");
  const saveButton = event.target.closest("[data-save-book]");
  const openButton = event.target.closest("[data-open-book]");
  const closeButton = event.target.closest("[data-close-dialog]");
  const removeButton = event.target.closest("[data-remove-book]");
  const categoryButton = event.target.closest("[data-category]");
  const cartButton = event.target.closest(".cart-toggle");
  const clearButton = event.target.closest("[data-clear-search]");
  const shelfToggle = event.target.closest("[data-shelf-toggle]");

  if (saveButton) {
    toggleSavedBook(Number(saveButton.dataset.saveBook));
    return;
  }
  if (addButton) addToCart(Number(addButton.dataset.addBook));
  if (openButton) openBook(Number(openButton.dataset.openBook));
  if (closeButton) closeButton.closest("dialog").close();
  if (removeButton) {
    cart = cart.filter((item) => item.book_id !== Number(removeButton.dataset.removeBook));
    updateCartCount();
    openCart();
  }
  if (categoryButton) {
    activeCategory = categoryButton.dataset.category;
    loadCategories();
    loadBooks();
  }
  if (cartButton) openCart();
  if (shelfToggle) {
    showSavedOnly = !showSavedOnly;
    activeCategory = "all";
    if (searchField) searchField.value = "";
    updateShelfCounts();
    loadCategories();
    loadBooks();
  }
  if (clearButton) {
    if (searchField) searchField.value = "";
    activeCategory = "all";
    showSavedOnly = false;
    updateShelfCounts();
    loadCategories();
    loadBooks();
  }
});

document.addEventListener("change", (event) => {
  const quantitySelect = event.target.closest("[data-cart-quantity]");
  if (!quantitySelect) return;
  const item = cart.find((entry) => entry.book_id === Number(quantitySelect.dataset.cartQuantity));
  if (item) {
    item.quantity = Number(quantitySelect.value);
    updateCartCount();
    openCart();
  }
});

document.addEventListener("submit", async (event) => {
  const checkoutForm = event.target.closest("[data-checkout-form]");
  if (checkoutForm) {
    event.preventDefault();
    const button = checkoutForm.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: checkoutForm.elements.email.value,
          items: cart.map((item) => ({ book_id: item.book_id, quantity: item.quantity })),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Your order request could not be saved.");
      cart = [];
      updateCartCount();
      checkoutForm.closest(".cart-dialog-content").innerHTML = `<div class="order-confirmation"><span>✓</span><p class="eyebrow"><span></span> REQUEST RECEIVED</p><h2>Thank you.</h2><p>Your order request <strong>${escapeHtml(result.order_id)}</strong> has been saved. The total is ${money(result.total_cents)}.</p><p class="form-message">${escapeHtml(result.message)}</p><button class="button button-dark" type="button" data-close-dialog>Back to browsing</button></div>`;
    } catch (error) {
      checkoutForm.querySelector(".form-message").textContent = error.message || "Your order request could not be saved.";
      checkoutForm.querySelector(".form-message").classList.add("error");
      button.disabled = false;
    }
  }

  const memberForm = event.target.closest("[data-membership-form]");
  const contactForm = event.target.closest("[data-contact-form]");
  const form = memberForm || contactForm;
  if (!form) return;
  event.preventDefault();
  const message = form.querySelector("[data-form-message]");
  const button = form.querySelector('button[type="submit"]');
  const data = Object.fromEntries(new FormData(form).entries());
  if (memberForm) data.consent = form.elements.consent.checked;
  button.disabled = true;
  message.textContent = "Sending…";
  message.classList.remove("success", "error");
  try {
    const response = await fetch(memberForm ? "/api/membership" : "/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Your message could not be sent.");
    message.textContent = result.message;
    message.classList.add("success");
    form.reset();
  } catch (error) {
    message.textContent = error.message || "Could not connect. Please try again.";
    message.classList.add("error");
  } finally {
    button.disabled = false;
  }
});

if (filterList) loadCategories();
if (catalogGrid || featuredGrid) loadBooks();
if (searchField) searchField.addEventListener("input", loadBooks);
const hubSearchForm = document.querySelector("[data-hub-search]");
if (hubSearchForm) {
  hubSearchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    document.querySelector("#library").scrollIntoView({ behavior: "smooth" });
  });
}

const menuToggle = document.querySelector(".menu-toggle");
if (menuToggle) {
  menuToggle.addEventListener("click", () => {
    const expanded = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!expanded));
    menuToggle.setAttribute("aria-label", expanded ? "Open menu" : "Close menu");
    menuToggle.textContent = expanded ? "☰" : "×";
    document.querySelector(".site-nav").classList.toggle("nav-open", !expanded);
  });
}

document.querySelectorAll("[data-year]").forEach((element) => {
  element.textContent = new Date().getFullYear();
});
updateCartCount();
import re
import sqlite3
import uuid
from contextlib import contextmanager
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory


ROOT = Path(__file__).resolve().parent
DATABASE = ROOT / "instance" / "victory_pages.sqlite3"
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

BOOKS = [
    {
        "id": 1, "title": "The Courage to Begin", "author": "Amara Wells",
        "category": "Personal Growth", "description": "A kind, practical guide to taking the first step when the whole path is not yet clear.",
        "price_cents": 899, "pages": 164, "rating": "4.9", "color": "#a65f4d",
        "accent": "#f2dfbd", "tag": "START WHERE YOU ARE",
        "preview": "You do not need to see the whole staircase to take the first step. Begin with what is in reach: one honest question, one small promise to yourself, one moment of trying again.\n\nCourage is not always a grand feeling. Sometimes it is simply the decision to begin before you feel ready."
    },
    {
        "id": 2, "title": "Focus in a Noisy World", "author": "Jonah Ellis",
        "category": "Mindfulness", "description": "Simple practices for protecting your attention and making space for what matters.",
        "price_cents": 1099, "pages": 208, "rating": "4.8", "color": "#566c63",
        "accent": "#eee0bf", "tag": "MAKE SPACE",
        "preview": "Attention is a resource, but it is also a relationship: what we give it to shapes what we notice, and what we notice shapes the days we remember.\n\nThis is not a guide to doing more. It is an invitation to choose, gently and deliberately, what deserves a little more of you."
    },
    {
        "id": 3, "title": "The Everyday Leader", "author": "Mina Patel",
        "category": "Leadership", "description": "A grounded look at listening well, building trust, and helping people do their best work.",
        "price_cents": 1299, "pages": 236, "rating": "4.7", "color": "#697593",
        "accent": "#f0dcb9", "tag": "LEAD WITH CARE",
        "preview": "Leadership happens in the small moments: the question that makes room for another voice, the promise kept when no one is checking, the credit given away.\n\nYou do not need a title to make work better for the people around you. You need curiosity, consistency, and the willingness to listen."
    },
    {
        "id": 4, "title": "Money, Made Meaningful", "author": "Renee Carter",
        "category": "Personal Growth", "description": "Approachable prompts for building a calmer, more intentional relationship with money.",
        "price_cents": 999, "pages": 192, "rating": "4.6", "color": "#a88a55",
        "accent": "#f5e9ca", "tag": "A FRESH PERSPECTIVE",
        "preview": "A budget is not a judgement. It is a picture of your priorities, drawn in numbers and adjusted as life changes.\n\nStart with what you value. Let the plan serve the life you want to make, rather than asking your life to serve a perfect plan."
    },
    {
        "id": 5, "title": "A Practice of Possibility", "author": "Leah Monroe",
        "category": "Creativity", "description": "Small exercises to make room for fresh ideas, curiosity, and creative confidence.",
        "price_cents": 799, "pages": 148, "rating": "4.8", "color": "#ae765d",
        "accent": "#f4e3c9", "tag": "STAY CURIOUS",
        "preview": "Creativity is less like lightning and more like opening a window. A little fresh air, a change in what you can see, and suddenly there is room for a different thought.\n\nTry the unfinished idea. Make the imperfect first version. Let play be useful in its own way."
    },
    {
        "id": 6, "title": "The Gentle Habit", "author": "Noah Kim",
        "category": "Mindfulness", "description": "Build lasting routines without turning self-improvement into another source of pressure.",
        "price_cents": 899, "pages": 176, "rating": "4.9", "color": "#74826b",
        "accent": "#efe4c8", "tag": "ONE DAY AT A TIME",
        "preview": "A habit is a path worn by returning. It does not need to be impressive; it needs to be possible on an ordinary day.\n\nMake the beginning small enough to meet yourself where you are. Then, when life interrupts—as it will—begin again without making the restart a failure."
    },
    {
        "id": 7, "title": "Work with Intention", "author": "Theo Grant",
        "category": "Career", "description": "Reflective tools to align your working life with your strengths and values.",
        "price_cents": 1199, "pages": 220, "rating": "4.7", "color": "#52727a",
        "accent": "#f0dfc0", "tag": "MAKE IT MATTER",
        "preview": "A meaningful working life is not a job title waiting somewhere in the future. It is something we practice in the choices available now: what we contribute, what we learn, and how we treat each other.\n\nBegin by noticing what gives your effort a sense of purpose."
    },
    {
        "id": 8, "title": "Braver Conversations", "author": "Sofia Reed",
        "category": "Relationships", "description": "A thoughtful guide to listening, honest communication, and stronger connections.",
        "price_cents": 949, "pages": 184, "rating": "4.8", "color": "#986e7d",
        "accent": "#f1dfca", "tag": "MEET EACH OTHER",
        "preview": "A brave conversation is not one where nobody feels uncomfortable. It is one where care stays in the room, even when the words are difficult.\n\nListen to understand before you prepare your reply. Ask the question you are tempted to avoid. Let honesty and kindness belong in the same sentence."
    },
]

app = Flask(__name__, static_folder=None)


@contextmanager
def database():
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize_database():
    with database() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS books (
                id INTEGER PRIMARY KEY,
                title TEXT NOT NULL,
                author TEXT NOT NULL,
                category TEXT NOT NULL,
                description TEXT NOT NULL,
                price_cents INTEGER NOT NULL,
                pages INTEGER NOT NULL,
                rating TEXT NOT NULL,
                color TEXT NOT NULL,
                accent TEXT NOT NULL,
                tag TEXT NOT NULL,
                preview TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS members (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                subject TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS orders (
                id TEXT PRIMARY KEY,
                email TEXT NOT NULL,
                total_cents INTEGER NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS order_items (
                order_id TEXT NOT NULL REFERENCES orders(id),
                book_id INTEGER NOT NULL REFERENCES books(id),
                quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10),
                unit_price_cents INTEGER NOT NULL,
                PRIMARY KEY (order_id, book_id)
            );
            """
        )
        connection.executemany(
            """
            INSERT OR IGNORE INTO books
            (id, title, author, category, description, price_cents, pages, rating, color, accent, tag, preview)
            VALUES (:id, :title, :author, :category, :description, :price_cents, :pages, :rating, :color, :accent, :tag, :preview)
            """,
            BOOKS,
        )


def valid_email(value):
    return isinstance(value, str) and len(value) <= 254 and EMAIL_PATTERN.fullmatch(value) is not None


def error_response(message, status):
    return jsonify({"error": message}), status


@app.get("/")
def home():
    return send_from_directory(ROOT, "index.html")


@app.get("/<page>.html")
def static_page(page):
    if page not in {"about", "membership", "store", "contact"}:
        return error_response("Page not found.", 404)
    return send_from_directory(ROOT, f"{page}.html")


@app.get("/book.css")
@app.get("/book.js")
def static_asset():
    return send_from_directory(ROOT, request.path.lstrip("/"))


@app.get("/api/books")
def list_books():
    search = request.args.get("q", "").strip()
    category = request.args.get("category", "").strip()
    query = "SELECT * FROM books WHERE 1 = 1"
    parameters = []
    if search:
        query += " AND (title LIKE ? OR author LIKE ? OR category LIKE ? OR description LIKE ?)"
        term = f"%{search}%"
        parameters.extend([term, term, term, term])
    if category and category.lower() != "all":
        query += " AND category = ?"
        parameters.append(category)
    query += " ORDER BY id"
    with database() as connection:
        books = [dict(row) for row in connection.execute(query, parameters)]
    return jsonify(books)


@app.get("/api/books/<int:book_id>")
def get_book(book_id):
    with database() as connection:
        book = connection.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
    if book is None:
        return error_response("E-book not found.", 404)
    return jsonify(dict(book))


@app.get("/api/categories")
def list_categories():
    with database() as connection:
        categories = [
            row["category"]
            for row in connection.execute("SELECT DISTINCT category FROM books ORDER BY category")
        ]
    return jsonify(categories)


@app.post("/api/membership")
def join_membership():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response("Please submit a valid membership form.", 400)
    name = payload.get("name", "").strip() if isinstance(payload.get("name"), str) else ""
    email = payload.get("email", "").strip().lower() if isinstance(payload.get("email"), str) else ""
    if not 2 <= len(name) <= 80:
        return error_response("Name must be between 2 and 80 characters.", 400)
    if not valid_email(email):
        return error_response("Please enter a valid email address.", 400)
    if payload.get("consent") is not True:
        return error_response("Please confirm you would like to receive reading updates.", 400)
    try:
        with database() as connection:
            connection.execute("INSERT INTO members (name, email) VALUES (?, ?)", (name, email))
    except sqlite3.IntegrityError:
        return error_response("That email is already a member.", 409)
    return jsonify({"message": "Welcome to the Victory Pages reading community."}), 201


@app.post("/api/contact")
def send_contact_message():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response("Please submit a valid contact form.", 400)
    name = payload.get("name", "").strip() if isinstance(payload.get("name"), str) else ""
    email = payload.get("email", "").strip().lower() if isinstance(payload.get("email"), str) else ""
    subject = payload.get("subject", "").strip() if isinstance(payload.get("subject"), str) else ""
    message = payload.get("message", "").strip() if isinstance(payload.get("message"), str) else ""
    if not 2 <= len(name) <= 80:
        return error_response("Name must be between 2 and 80 characters.", 400)
    if not valid_email(email):
        return error_response("Please enter a valid email address.", 400)
    if not 1 <= len(subject) <= 120:
        return error_response("Please choose a subject.", 400)
    if not 10 <= len(message) <= 3000:
        return error_response("Message must be between 10 and 3000 characters.", 400)
    with database() as connection:
        connection.execute(
            "INSERT INTO messages (name, email, subject, message) VALUES (?, ?, ?, ?)",
            (name, email, subject, message),
        )
    return jsonify({"message": "Your note has been received. Thanks for getting in touch."}), 201


@app.post("/api/orders")
def create_order():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response("Please submit a valid basket.", 400)
    email = payload.get("email", "").strip().lower() if isinstance(payload.get("email"), str) else ""
    items = payload.get("items")
    if not valid_email(email):
        return error_response("Please enter a valid email address.", 400)
    if not isinstance(items, list) or not 1 <= len(items) <= 30:
        return error_response("Your basket must contain between 1 and 30 different e-books.", 400)
    quantities = {}
    for item in items:
        if not isinstance(item, dict):
            return error_response("Basket items must include a book and quantity.", 400)
        book_id, quantity = item.get("book_id"), item.get("quantity")
        if (not isinstance(book_id, int) or isinstance(book_id, bool)
                or not isinstance(quantity, int) or isinstance(quantity, bool)
                or not 1 <= quantity <= 10):
            return error_response("Each quantity must be a whole number from 1 to 10.", 400)
        if book_id in quantities:
            return error_response("Each e-book can only appear once in the basket.", 400)
        quantities[book_id] = quantity

    with database() as connection:
        placeholders = ",".join("?" for _ in quantities)
        books = connection.execute(
            f"SELECT id, price_cents FROM books WHERE id IN ({placeholders})",
            list(quantities),
        ).fetchall()
        if len(books) != len(quantities):
            return error_response("One or more e-books are no longer available.", 404)
        order_id = f"VP-{uuid.uuid4().hex[:10].upper()}"
        total_cents = sum(book["price_cents"] * quantities[book["id"]] for book in books)
        connection.execute(
            "INSERT INTO orders (id, email, total_cents) VALUES (?, ?, ?)",
            (order_id, email, total_cents),
        )
        connection.executemany(
            """
            INSERT INTO order_items (order_id, book_id, quantity, unit_price_cents)
            VALUES (?, ?, ?, ?)
            """,
            [
                (order_id, book["id"], quantities[book["id"]], book["price_cents"])
                for book in books
            ],
        )
    return jsonify({
        "order_id": order_id,
        "total_cents": total_cents,
        "message": "Your order request is saved. This demo does not process payments or deliver downloads yet.",
    }), 201


initialize_database()


if __name__ == "__main__":
    app.run(debug=False)
