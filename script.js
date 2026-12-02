

"use strict";

/* ========================================
   ARVOX SIGNATURE
   FRONTEND APPLICATION ENGINE
======================================== */

const $ = id => document.getElementById(id);

const input = $("userInput");
const messages = $("messages");
const welcome = $("welcome");
const sidebar = $("sidebar");
const content = $("content");
const historyList = $("history");

const themes = [
    "signature",
    "obsidian",
    "sapphire"
];

let currentId = null;
let attachedFile = null;
let attachmentVersion = 0;
let toastTimer = null;

/* LOCAL STORAGE */

function readStorage(key, fallback) {
    try {
        const value = localStorage.getItem(key);

        return value
            ? JSON.parse(value)
            : fallback;

    } catch {
        return fallback;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(
            key,
            JSON.stringify(value)
        );

        return true;

    } catch {
        return false;
    }
}

const defaults = {
    theme: "signature",
    motion: !window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches,
    launch: true,
    storage: true
};

let settings = {
    ...defaults,
    ...readStorage("arvox_settings", {})
};

let conversations = settings.storage
    ? readStorage("arvox_conversations", [])
    : [];

if (!Array.isArray(conversations)) {
    conversations = [];
}

conversations = conversations.filter(chat =>
    chat &&
    typeof chat.id === "string" &&
    typeof chat.title === "string" &&
    Array.isArray(chat.messages)
);

/* NOTIFICATIONS */

function notify(text) {
    const toast = $("toast");

    toast.textContent = text;
    toast.classList.add("visible");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("visible");
    }, 2800);
}

/* SETTINGS ENGINE */

function applySettings() {

    if (!themes.includes(settings.theme)) {
        settings.theme = "signature";
    }

    document.body.dataset.theme = settings.theme;

    document.body.classList.toggle(
        "no-motion",
        !settings.motion
    );

    $("themeSelect").value = settings.theme;
    $("motionToggle").checked = settings.motion;
    $("launchToggle").checked = settings.launch;
    $("storageToggle").checked = settings.storage;

    writeStorage("arvox_settings", settings);
}

function saveHistory() {

    if (settings.storage) {

        const success = writeStorage(
            "arvox_conversations",
            conversations
        );

        if (!success) {
            notify("Browser storage is unavailable.");
        }
    }
}

function closeLaunch() {
    $("launch").classList.add("finished");
    $("launch").inert = true;
}

$("enterBtn").addEventListener(
    "click", closeLaunch
);

if (!settings.launch) {
    closeLaunch();
}

$("themeBtn").addEventListener("click", () => {

    const index = themes.indexOf(settings.theme);

    settings.theme =
        themes[(index + 1) % themes.length];

    applySettings();

    notify("Visual theme updated.");
});

$("themeSelect").addEventListener("change", event => {
    settings.theme = event.target.value;
    applySettings();
});

$("motionToggle").addEventListener("change", event => {
    settings.motion = event.target.checked;
    applySettings();
});

$("launchToggle").addEventListener("change", event => {
    settings.launch = event.target.checked;
    applySettings();
});

$("storageToggle").addEventListener("change", event => {

    settings.storage = event.target.checked;

    if (!settings.storage) {

        try {
            localStorage.removeItem(
                "arvox_conversations"
            );

            notify("Local history storage disabled.");

        } catch {
            notify("Could not clear browser storage.");
        }

    } else {
        saveHistory();
    }

    applySettings();
});

/* SIDEBAR */

function isMobile() {
    return window.innerWidth <= 700;
}

function closeSidebar() {
    sidebar.classList.remove("mobile-open");
    $("overlay").classList.remove("visible");
}

function openSidebar() {

    if (isMobile()) {

        sidebar.classList.add("mobile-open");
        $("overlay").classList.add("visible");

    } else {

        sidebar.classList.remove("collapsed");
    }
}

$("menuBtn").addEventListener("click", () => {

    if (isMobile()) {

        if (sidebar.classList.contains("mobile-open")) {
            closeSidebar();
        } else {
            openSidebar();
        }

    } else {
        sidebar.classList.toggle("collapsed");
    }
});

$("overlay").addEventListener(
    "click", closeSidebar
);

window.addEventListener("resize", () => {

    if (!isMobile()) {
        closeSidebar();
    }
});

/* DIALOGS */

$("settingsBtn").addEventListener("click", () => {
    closeSidebar();
    $("settingsDialog").showModal();
});

$("aboutBtn").addEventListener("click", () => {
    closeSidebar();
    $("aboutDialog").showModal();
});

document.querySelectorAll("[data-close]")
    .forEach(button => {

        button.addEventListener("click", () => {

            $(button.dataset.close).close();

        });
    });

/* CONVERSATION ENGINE */

function createId() {

    if (
        window.crypto &&
        typeof crypto.randomUUID === "function"
    ) {
        return crypto.randomUUID();
    }

    return Date.now().toString(36) +
        Math.random().toString(36).slice(2);
}

function getCurrentChat() {
    return conversations.find(
        chat => chat.id === currentId
    );
}

function clearAttachment() {

    attachmentVersion++;
    attachedFile = null;

    $("fileInput").value = "";
    $("attachment").hidden = true;
    $("attachmentName").textContent = "";
}

function resizeInput() {

    input.style.height = "auto";

    input.style.height =
        Math.min(input.scrollHeight, 160) + "px";
}

function newConversation() {

    currentId = null;

    messages.replaceChildren();

    welcome.hidden = false;

    input.value = "";

    clearAttachment();
    resizeInput();
    closeSidebar();
    renderHistory();

    content.scrollTop = 0;
}

$("newChat").addEventListener(
    "click", newConversation
);

$("homeBtn").addEventListener(
    "click", newConversation
);

/* CONVERSATION HISTORY */

function renderHistory() {

    historyList.replaceChildren();

    const query = $("historySearch")
        .value.toLowerCase().trim();

    const filtered = conversations.filter(chat =>

        chat.title.toLowerCase().includes(query) ||

        chat.messages.some(message =>
            String(message.text)
                .toLowerCase()
                .includes(query)
        )
    );

    if (!filtered.length) {

        const empty = document.createElement("p");

        empty.className = "empty-history";

        empty.textContent = query
            ? "No matching conversations."
            : "Your conversations will appear here.";

        historyList.appendChild(empty);

        return;
    }

    filtered.forEach(chat => {

        const row = document.createElement("div");

        row.className = "history-row";

        if (chat.id === currentId) {
            row.classList.add("selected");
        }

        const title = document.createElement("button");

        title.className = "history-title";
        title.textContent = chat.title;
        title.title = chat.title;

        title.onclick = () => loadChat(chat.id);

        const rename = document.createElement("button");

        rename.className = "history-action";
        rename.textContent = "âœŽ";
        rename.title = "Rename conversation";
        rename.setAttribute("aria-label", "Rename conversation");

        rename.onclick = () => {

            const name = prompt(
                "Conversation name:",
                chat.title
            );

            if (name && name.trim()) {

                chat.title = name.trim().slice(0, 100);

                saveHistory();
                renderHistory();

                notify("Conversation renamed.");
            }
        };

        const remove = document.createElement("button");

        remove.className = "history-action";
        remove.textContent = "Ã—";
        remove.title = "Delete conversation";
        remove.setAttribute("aria-label", "Delete conversation");

        remove.onclick = () => {

            if (!confirm("Delete this conversation?")) {
                return;
            }

            conversations = conversations.filter(
                item => item.id !== chat.id
            );

            if (currentId === chat.id) {
                newConversation();
            }

            saveHistory();
            renderHistory();

            notify("Conversation deleted.");
        };

        row.append(title, rename, remove);

        historyList.appendChild(row);
    });
}

function loadChat(id) {

    const chat = conversations.find(
        item => item.id === id
    );

    if (!chat) return;

    currentId = id;

    messages.replaceChildren();

    welcome.hidden = true;

    input.value = "";

    clearAttachment();
    resizeInput();

    chat.messages.forEach(message => {

        displayMessage(
            message.role,
            String(message.text)
        );
    });

    if (chat.mode) {
        $("modeSelect").value = chat.mode;
    }

    renderHistory();
    closeSidebar();

    content.scrollTop = content.scrollHeight;
}

$("historySearch").addEventListener(
    "input", renderHistory
);

$("searchBtn").addEventListener("click", () => {

    openSidebar();

    $("historySearch").focus();
});

/* FEATURE CARDS */

document.querySelectorAll(".feature")
    .forEach(card => {

        card.addEventListener("click", () => {

            input.value = card.dataset.prompt;

            $("modeSelect").value =
                card.dataset.mode;

            resizeInput();

            input.focus();
        });
    });

/* COPY TEXT */

async function copyText(text) {

    try {

        await navigator.clipboard.writeText(text);

        notify("Copied to clipboard.");

    } catch {

        const temporary = document.createElement("textarea");

        temporary.value = text;
        temporary.style.position = "fixed";
        temporary.style.opacity = "0";

        document.body.appendChild(temporary);

        temporary.select();

        try {

            const copied = document.execCommand("copy");

            notify(
                copied
                    ? "Copied to clipboard."
                    : "Clipboard access unavailable."
            );

        } catch {

            notify("Clipboard access unavailable.");

        } finally {

            temporary.remove();
        }
    }
}

/* TEXT TO SPEECH */

function speakText(text) {

    if (!("speechSynthesis" in window)) {

        notify("Read aloud is not supported.");

        return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(text);

    speech.lang = "en-IN";
    speech.rate = 1;

    speech.onerror = () => {
        notify("Speech playback unavailable.");
    };

    window.speechSynthesis.speak(speech);
}

/* MESSAGE DISPLAY */

function displayMessage(role, text) {

    const article = document.createElement("article");

    article.className =
        "message " +
        (role === "user" ? "user" : "assistant");

    const author = document.createElement("div");

    author.className = "message-author";

    const avatar = document.createElement("span");

    avatar.className = "message-avatar";

    avatar.textContent =
        role === "user" ? "U" : "A";

    const name = document.createElement("span");

    name.textContent =
        role === "user" ? "YOU" : "ARVOX";

    author.append(avatar, name);

    const body = document.createElement("div");

    body.className = "message-text";
    body.textContent = text;

    article.append(author, body);

    const actions = document.createElement("div");

    actions.className = "message-actions";

    const copy = document.createElement("button");

    copy.textContent = "Copy";
    copy.onclick = () => copyText(text);

    actions.appendChild(copy);

    if (role !== "user") {

        const speak = document.createElement("button");

        speak.textContent = "Read aloud";
        speak.onclick = () => speakText(text);

        const stop = document.createElement("button");

        stop.textContent = "Stop audio";

        stop.onclick = () => {

            if ("speechSynthesis" in window) {
                window.speechSynthesis.cancel();
            }
        };

        actions.append(speak, stop);
    }

    article.appendChild(actions);

    messages.appendChild(article);

    content.scrollTop = content.scrollHeight;
}

/* FILE ATTACHMENTS */

$("attachBtn").addEventListener("click", () => {
    $("fileInput").click();
});

$("fileInput").addEventListener("change", async event => {

    const file = event.target.files[0];

    if (!file) return;

    const version = ++attachmentVersion;

    if (file.size > 1024 * 1024) {

        clearAttachment();

        notify("Maximum text file size is 1 MB.");

        return;
    }

    const allowed =
        /\.(txt|md|csv|json|html|css|js|py|c|cpp)$/i;

    if (!allowed.test(file.name)) {

        clearAttachment();

        notify("Please select a supported text file.");

        return;
    }

    try {

        const text = await file.text();

        if (version !== attachmentVersion) {
            return;
        }

        attachedFile = {
            name: file.name,
            content: text
        };

        $("attachmentName").textContent =
            "Attached: " + file.name;

        $("attachment").hidden = false;

        notify("Text file attached.");

    } catch {

        if (version === attachmentVersion) {
            clearAttachment();
            notify("Unable to read the file.");
        }
    }
});

$("removeFile").addEventListener(
    "click", clearAttachment
);

/* VOICE INPUT */

const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let recognition = null;

if (SpeechRecognition) {

    recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onstart = () => {

        $("micBtn").classList.add("listening");

        notify("Listening...");
    };

    recognition.onresult = event => {

        const transcript =
            event.results[0][0].transcript;

        input.value +=
            (input.value ? " " : "") + transcript;

        resizeInput();
    };

    recognition.onerror = () => {

        notify("Voice input unavailable.");

        $("micBtn").classList.remove("listening");
    };

    recognition.onend = () => {

        $("micBtn").classList.remove("listening");
    };
}

$("micBtn").addEventListener("click", () => {

    if (!recognition) {

        notify("Voice input is not supported by this browser.");

        return;
    }

    if ($("micBtn").classList.contains("listening")) {

        recognition.stop();

        return;
    }

    if (!confirm(
        "Voice recognition may send audio to your browser provider. Continue?"
    )) {
        return;
    }

    try {

        recognition.start();

    } catch {

        notify("Could not start voice recognition.");
    }
});

/* ========================================
   ARVOX V1.2
   REAL INTELLIGENCE ENGINE
======================================== */

let aiBusy = false;

async function generateResponse(chat, mode, file, onUpdate) {

    if (!window.ARVOX_AI) {
        throw new Error("AI engine unavailable.");
    }

    const history = chat.messages
        .filter(m =>
            !m.failed &&
            ["user", "assistant"].includes(m.role)
        )
        .slice(-6)
        .map(m => ({
            role: m.role,
            content: String(m.text).slice(0, 1000)
        }));

    const latest = history.pop();

    if (!latest) {
        throw new Error("No message provided.");
    }

    let prompt = latest.content;

    if (mode && mode.toLowerCase() !== "genesis") {
        prompt = "Selected mode: " + mode + "\n\n" + prompt;
    }

    if (file) {
        prompt += "\n\nFile content:\n" +
            file.content.slice(0, 2000);
    }

    onUpdate?.("ARVOX is loading its private AI engine...");

    await window.ARVOX_AI.initialize();

    onUpdate?.("ARVOX is thinking...");

    return await window.ARVOX_AI.generate(prompt, history);
}
/* SEND MESSAGE */

async function sendMessage() {

    if (aiBusy) {

        notify("ARVOX is generating a response.");

        return;
    }

    const text = input.value.trim();

    if (!text && !attachedFile) return;

    const mode = $("modeSelect").value;
    const file = attachedFile;

    let chat = getCurrentChat();

    if (!chat) {

        chat = {
            id: createId(),
            title: (text || file.name).slice(0, 45),
            mode,
            messages: []
        };

        currentId = chat.id;

        conversations.unshift(chat);
    }

    chat.mode = mode;

    const chatId = chat.id;

    welcome.hidden = true;

    const userMessage = file
        ? text + "\n\nAttached file: " + file.name
        : text;

    chat.messages.push({
        role: "user",
        text: userMessage
    });

    displayMessage("user", userMessage);

    input.value = "";

    clearAttachment();
    resizeInput();

    saveHistory();
    renderHistory();

    aiBusy = true;

    const loading = document.createElement("article");

    loading.className = "message assistant";

    const loadingText = document.createElement("div");

    loadingText.className = "message-text";

    loadingText.textContent =
        "ARVOX is thinking...";

    loading.appendChild(loadingText);

    messages.appendChild(loading);

    content.scrollTop = content.scrollHeight;

    try {

      const response = await generateResponse(
    chat,
    mode,
    file,
    partialAnswer => {

        if (currentId === chatId) {

            loadingText.textContent = partialAnswer;

            content.scrollTop = content.scrollHeight;
        }
    }
);

        loading.remove();

        if (!conversations.includes(chat)) return;

        chat.messages.push({
            role: "assistant",
            text: response
        });

        if (currentId === chatId) {

            displayMessage("assistant", response);
        }

        saveHistory();
        renderHistory();

    } catch (error) {

        loading.remove();

        console.error("ARVOX AI:", error);

        const errorMessage =
            "Unable to generate a response. " +
            "Please check that Ollama and the " +
            "ARVOX server are running, then try again.";

        if (conversations.includes(chat)) {

            chat.messages.push({
                role: "assistant",
                text: errorMessage,
                failed: true
            });

            if (currentId === chatId) {

                displayMessage(
                    "assistant",
                    errorMessage
                );
            }

            saveHistory();
            renderHistory();
        }

    } finally {

        aiBusy = false;

        loading.remove();
    }
}
$("chatForm").addEventListener("submit", event => {

    event.preventDefault();

    sendMessage();
});

input.addEventListener("input", resizeInput);

input.addEventListener("keydown", event => {

    if (
        event.key === "Enter" &&
        !event.shiftKey &&
        !event.isComposing
    ) {

        event.preventDefault();

        sendMessage();
    }
});

/* EXPORT CONVERSATIONS */

$("exportAll").addEventListener("click", () => {

    if (!conversations.length) {

        notify("No conversations to export.");

        return;
    }

    const data = JSON.stringify(
        conversations,
        null,
        2
    );

    const blob = new Blob(
        [data],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = "ARVOX-Conversations.json";

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);

    notify("Conversation export requested.");
});

/* DELETE ALL HISTORY */

$("clearHistory").addEventListener("click", () => {

    if (!confirm("Permanently delete all conversations?")) {
        return;
    }

    conversations = [];

    try {

        localStorage.removeItem(
            "arvox_conversations"
        );

    } catch {

        notify("Could not clear browser storage.");
    }

    newConversation();

    $("settingsDialog").close();

    renderHistory();
});

/* KEYBOARD SHORTCUTS */

document.addEventListener("keydown", event => {

    if (event.key === "Escape") {

        closeSidebar();

        if (!$("launch").classList.contains("finished")) {
            closeLaunch();
        }
    }

    if (
        (event.ctrlKey || event.metaKey) &&
        event.key === "k" &&
        !$("settingsDialog").open &&
        !$("aboutDialog").open
    ) {

        event.preventDefault();

        closeLaunch();

        openSidebar();

        $("historySearch").focus();
    }
});

/* INITIALIZE ARVOX */

applySettings();
renderHistory();
resizeInput();

console.log(
    "ARVOX Signature v1.0 initialized successfully."
);

/* =========================================
   ARVOX SIGNATURE V1.1
   HOME NAVIGATION ENGINE
========================================= */

(() => {

    const home = document.getElementById(
        "dashboardBtn"
    );

    const intelligence = document.getElementById(
        "homeBtn"
    );

    const newChatButton = document.getElementById(
        "newChat"
    );

    const brand = document.querySelector(".brand");

    if (!home || !newChatButton) {

        console.warn(
            "ARVOX: Required navigation buttons not found."
        );

        return;
    }

    /* ACTIVE NAVIGATION */

    function activateNavigation(button) {

        document.querySelectorAll(".nav")
            .forEach(item => {

                item.classList.remove("active");
                item.removeAttribute("aria-current");

            });

        if (button) {

            button.classList.add("active");

            button.setAttribute(
                "aria-current",
                "page"
            );
        }
    }

    /* RETURN TO HOME */

    function goHome() {

        const draft = document.querySelector(
            ".composer textarea"
        );

        if (draft && draft.value.trim()) {

            const proceed = window.confirm(
                "Return home and discard your unsent message?"
            );

            if (!proceed) return;
        }

        newChatButton.click();

        activateNavigation(home);

        const contentArea =
            document.querySelector(".content");

        if (contentArea) {

            contentArea.scrollTop = 0;
        }
    }

    /* HOME BUTTON */

    home.addEventListener("click", goHome);

    /* CLICKABLE ORIGINAL BRAND */

    if (brand) {

        brand.style.cursor = "pointer";

        brand.setAttribute("role", "button");

        brand.setAttribute("tabindex", "0");

        brand.setAttribute(
            "aria-label",
            "Return to ARVOX Home"
        );

        brand.addEventListener("click", goHome);

        brand.addEventListener("keydown", event => {

            if (
                event.key === "Enter" ||
                event.key === " "
            ) {

                event.preventDefault();

                goHome();
            }
        });
    }

    /* NEW CONVERSATION */

    newChatButton.addEventListener("click", () => {

        activateNavigation(home);

    });

    /* INTELLIGENCE NAVIGATION */

    if (intelligence) {

        intelligence.addEventListener("click", () => {

            activateNavigation(intelligence);

        });
    }

    /* FEATURE CARD NAVIGATION */

    document.querySelectorAll(".feature")
        .forEach(card => {

            card.addEventListener("click", () => {

                activateNavigation(intelligence);

            });
        });

    /* CHAT NAVIGATION */

    const chatForm = document.getElementById(
        "chatForm"
    );

    if (chatForm) {

        chatForm.addEventListener("submit", () => {

            activateNavigation(intelligence);

        });
    }

    /* INITIALIZE ARVOX V1.1 */

    activateNavigation(home);

    console.log(
        "ARVOX Signature V1.1 loaded successfully."
    );

})();/* ========================================
   ARVOX V1.4
   LIVE CONNECTION STATUS
======================================== */

async function updateAIConnection() {

    const indicator = document.getElementById(
        "aiConnectionStatus"
    );

    if (!indicator) return;

    try {

        const adapter = navigator.gpu
            ? await navigator.gpu.requestAdapter()
            : null;

        const available = Boolean(
            window.ARVOX_AI && adapter
        );

        indicator.textContent = available
            ? "Private AI available"
            : "AI unavailable";

        indicator.style.color = available
            ? "#4ADE80"
            : "#F87171";

    } catch {

        indicator.textContent = "AI unavailable";
        indicator.style.color = "#F87171";
    }
}

updateAIConnection();