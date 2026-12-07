const form = document.querySelector("#capture-form");
const status = document.querySelector("#status");
const appUrlInput = document.querySelector("#app-url");
const sourceUrlInput = document.querySelector("#source-url");
const pageTitleInput = document.querySelector("#page-title");

function showError(message) {
  status.textContent = message;
}

function normalizeAppUrl(value) {
  const url = new URL(value.trim());
  const isLocalhost = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(isLocalhost && url.protocol === "http:")) {
    throw new Error("Use an HTTPS Vercel URL (HTTP is allowed for localhost).");
  }
  return url.origin;
}

async function initialize() {
  try {
    const saved = await chrome.storage.local.get("appUrl");
    if (saved.appUrl) appUrlInput.value = saved.appUrl;

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url || !tab.url.startsWith("http")) {
      showError("This browser page cannot be captured. Open a regular website and try again.");
      form.querySelector("button").disabled = true;
      return;
    }

    sourceUrlInput.value = tab.url;
    pageTitleInput.value = (tab.title || tab.url).slice(0, 300);
  } catch {
    showError("Could not read the active tab. Try closing and reopening this extension.");
    form.querySelector("button").disabled = true;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.textContent = "";
  const button = form.querySelector("button");
  button.disabled = true;

  try {
    const appUrl = normalizeAppUrl(appUrlInput.value);
    const sourceUrl = new URL(sourceUrlInput.value);
    if (sourceUrl.href.length > 2048) {
      throw new Error("The source URL is too long to save.");
    }
    if (sourceUrl.protocol !== "https:" && sourceUrl.protocol !== "http:") {
      throw new Error("The source URL must use HTTP or HTTPS.");
    }

    await chrome.storage.local.set({ appUrl });
    const destination = new URL("/capture", appUrl);
    destination.searchParams.set("company", document.querySelector("#company-name").value.trim());
    destination.searchParams.set("founder", document.querySelector("#founder-name").value.trim());
    destination.searchParams.set("title", document.querySelector("#founder-title").value.trim());
    destination.searchParams.set("pageTitle", pageTitleInput.value.trim());
    destination.searchParams.set("sourceUrl", sourceUrl.href);
    await chrome.tabs.create({ url: destination.href });
    window.close();
  } catch (error) {
    showError(error instanceof Error ? error.message : "Could not open Reachout.");
    button.disabled = false;
  }
});

void initialize();
