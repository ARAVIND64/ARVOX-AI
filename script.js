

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
    storage: false,
    model: "auto",
    approvedModels: []
};

let settings = {
    ...defaults,
    ...readStorage("arvox_settings", {})
};

if (settings.routingVersion !== 1) {
    settings.model = "auto";
    settings.routingVersion = 1;
}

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
    if (settings.model !== "auto" && !Object.hasOwn(window.ARVOX_CONFIG.models, settings.model)) settings.model = defaults.model;
    if (!Array.isArray(settings.approvedModels)) settings.approvedModels = [];
    const mobileSafe = window.ARVOX_CONFIG.mobileSafe;
    if (mobileSafe && settings.model === "standard") settings.model = "auto";
    const standardOption = $("modelSelect").querySelector('option[value="standard"]');
    standardOption.disabled = mobileSafe;
    standardOption.textContent = mobileSafe ? "Standard - unavailable on mobile" : "Standard - Qwen 0.5B";
    $("prepareModels").textContent = mobileSafe ? "Prepare mobile engine" : "Prepare all engines";
    $("modelPolicy").textContent = mobileSafe
        ? "Mobile Safe Mode: Auto uses Lite or Lite CPU only. Interrupted model loads are skipped in Auto until manually retried. Standard is disabled to reduce crashes. Prepare tests one mobile engine; model files may be cached or downloaded. AI answers can be wrong."
        : "Auto selects an engine locally. Standard may require about 786 MB of weights. Only one engine stays in memory. Cached files may be removed by the browser. AI answers can be wrong.";
    $("modelSelect").value = settings.model;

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

$("modelSelect").addEventListener("change", async event => {
    const model = event.target.value;
    if (model === "standard" && window.ARVOX_CONFIG.mobileSafe) { event.target.value = settings.model; notify("Standard is disabled on mobile for stability."); return; }
    if (aiBusy) { event.target.value = settings.model; notify("Finish the current response before switching models."); return; }
    if (model !== "auto" && !Object.hasOwn(window.ARVOX_CONFIG.models, model)) return;
    event.target.disabled = true;
    aiBusy = true;
    try {
        settings.model = model;
        sessionFailures.clear();
        applySettings();
        notify(model === "auto" ? "Auto Intelligence enabled." : "AI model selected. It loads on your next AI question.");
        updateAIConnection();
    } catch (_) { event.target.value = settings.model; notify("Model switch failed. Reload and retry."); }
    finally { event.target.disabled = false; aiBusy = false; }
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
        rename.textContent = "\u270E";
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
        remove.textContent = "\u00D7";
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

    const voices = window.speechSynthesis.getVoices().filter(v => v.localService === true);
    const voice = voices.find(v => v.lang === "en-IN") || voices.find(v => v.lang.startsWith("en"));
    if (!voice) { notify("No local English voice available on this device."); return; }
    speech.voice = voice;
    speech.lang = voice.lang;
    speech.rate = 1;

    speech.onerror = () => {
        notify("Speech playback unavailable.");
    };

    window.speechSynthesis.speak(speech);
}

/* MESSAGE DISPLAY */

// Render code as inert text, never as executable HTML or JavaScript.
function renderAssistantText(body, value) {
    const lines = String(value).split(/\r?\n/);
    let prose = [], block = null;
    const flushProse = () => {
        if (!prose.length) return;
        const div = document.createElement("div");
        div.textContent = prose.join("\n");
        body.appendChild(div);
        prose = [];
    };
    const flushCode = incomplete => {
        const wrapper = document.createElement("section");
        wrapper.className = "arvox-code";
        const header = document.createElement("div");
        header.className = "arvox-code-header";
        const label = document.createElement("span");
        label.textContent = block.language || "Code";
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Copy code";
        const source = block.lines.join("\n");
        button.addEventListener("click", () => copyText(source));
        header.append(label, button);
        const pre = document.createElement("pre");
        const code = document.createElement("code");
        code.textContent = source;
        pre.appendChild(code);
        wrapper.append(header, pre);
        if (incomplete) {
            const note = document.createElement("p");
            note.className = "arvox-code-note";
            note.textContent = "The code block may be incomplete. Check it before running.";
            wrapper.appendChild(note);
        }
        body.appendChild(wrapper);
        block = null;
    };
    for (const line of lines) {
        if (block) {
            if (/^\s*```\s*$/.test(line)) flushCode(false);
            else block.lines.push(line);
        } else {
            const opening = /^\s*```([\w+#.-]{0,24})\s*$/.exec(line);
            if (opening) { flushProse(); block = {language:opening[1],lines:[]}; }
            else prose.push(line);
        }
    }
    if (block) flushCode(true);
    flushProse();
}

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
    if (role === "assistant") renderAssistantText(body, text);
    else body.textContent = text;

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
const sessionFailures = new Set();
const interruptedEngine = window.ARVOX_AI.interruptedEngine;
if (["lite","cpu"].includes(interruptedEngine)) {
    sessionFailures.add(interruptedEngine);
    $("prepareStatus").textContent = "Previous mobile model loading was interrupted. Auto will try the other engine; use Prepare to retry manually.";
}
const preparedThisSession = new Set();
const engineLabels = {standard:"Standard",lite:"Lite",cpu:"Lite CPU"};

function classifyQuestion(text, mode, file) {
    const q = String(text).trim();
    const coding = mode === "Developer" || /\b(code|program(?:ming)?|debug|algorithm|python|javascript|typescript|compile|compiler|function|c\+\+|java|html|css|sql)\b/i.test(q) || /\bc\s+(?:program|language)\b/i.test(q);
    const detailed = Boolean(file) || ["Reasoning","Analysis"].includes(mode) || q.length > 180 || /\b(derive|prove|compare|analy[sz]e|reasoning|step by step|essay|equation|complex|in detail|detailed|why)\b/i.test(q);
    const followup = /^(?:continue|go on|explain (?:it|that|this|in detail|more)|tell me more|fix (?:it|that|this)|what about|and\b)/i.test(q);
    return {coding,detailed,followup};
}
function routeQuestion(text, mode, file, activeKey = null) {
    const task = classifyQuestion(text, mode, file);
    if (window.ARVOX_CONFIG.mobileSafe) return activeKey === "cpu" ? ["cpu","lite"] : ["lite","cpu"];
    if (task.coding || task.detailed) return ["standard","lite","cpu"];
    if (activeKey === "standard") return ["standard","lite","cpu"];
    if (activeKey === "cpu") return ["cpu","lite","standard"];
    return ["lite","cpu","standard"];
}
// Keep only complete recent exchanges, bounded by a small character budget.
function compactHistory(messages, task) {
    const budget = task.followup ? 1400 : task.coding || task.detailed ? 900 : 650;
    const prior = messages.slice(0,-1);
    const pairs = [];
    for (let i=0; i<prior.length-1; i++) {
        if (prior[i].role === "user" && prior[i+1].role === "assistant") {
            const pair = [prior[i],prior[++i]];
            if (!pair.some(m => m.failed)) pairs.push(pair);
        }
    }
    let left = budget;
    const history = [];
    for (const pair of pairs.slice(-2).reverse()) {
        const user = String(pair[0].text).slice(0,Math.min(350,Math.floor(left/2)));
        const answer = String(pair[1].text).slice(0,Math.min(900,left-user.length));
        if (!user || !answer) break;
        history.unshift({role:"user",content:user},{role:"assistant",content:answer});
        left -= user.length + answer.length;
        if (left < 100) break;
    }
    return history;
}
function approveEngine(key) {
    if(settings.approvedModels.includes(key)) return true;
    const info=key === "standard" ? "Standard may download about 786 MB of model weights plus supporting files." : engineLabels[key]+" may need a model download.";
    if(!confirm(info+" Model inference runs on this device. Continue?")) return false;
    settings.approvedModels.push(key);
    writeStorage("arvox_settings",settings);
    return true;
}
function preparedSummary() {
    return (window.ARVOX_CONFIG.mobileSafe ? ["lite","cpu"] : ["standard","lite","cpu"]).map(k=>engineLabels[k]+": "+(preparedThisSession.has(k)?"initialized this session":sessionFailures.has(k)?"failed this session":"not checked")).join(" | ");
}
$("prepareModels").addEventListener("click",async()=>{
    if(aiBusy) {notify("Finish the current response before preparing engines.");return;}
    const mobileSafe = window.ARVOX_CONFIG.mobileSafe;
    if(!confirm(mobileSafe ? "Prepare one compatible Lite engine? Model files may need a download. Continue?" : "Prepare Standard, Lite and Lite CPU? This may use substantial internet data and storage. Only one engine stays active at a time. Continue?")) return;
    const button=$("prepareModels"), status=$("prepareStatus"), select=$("modelSelect");
    aiBusy=true;button.disabled=true;select.disabled=true;
    sessionFailures.clear();preparedThisSession.clear();
    try {
        for(const key of (mobileSafe ? (settings.model === "cpu" ? ["cpu"] : ["lite","cpu"]) : ["standard","cpu","lite"])) {
            if(!settings.approvedModels.includes(key)) settings.approvedModels.push(key);
            writeStorage("arvox_settings",settings);
            status.textContent=preparedSummary()+" | Preparing "+engineLabels[key];
            try {
                await window.ARVOX_AI.initialize(key,msg=>{status.textContent=engineLabels[key]+": "+msg;});
                preparedThisSession.add(key);
                if (mobileSafe) break;
            } catch(e) {
                sessionFailures.add(key);
                console.warn("ARVOX preparation failed:",key,e);
            }
        }
        status.textContent=preparedSummary()+". Cached files are not guaranteed to persist.";
        if(preparedThisSession.size) {settings.model="auto";applySettings();}
    } finally {aiBusy=false;button.disabled=false;select.disabled=false;updateAIConnection();}
});

// Local tools: no eval, network requests or language model required.
function localAnswer(raw) {
    const question = String(raw).normalize("NFKC").trim().toLowerCase().replace(/[?!\\]+$/, "").trim();
    const q = question.replace(/[.]+$/, "").trim();
    if (/^(who are you|what are you|what is your name|what's your name|introduce yourself|what is arvox(?: ai)?|are you arvox(?: ai)?)$/.test(q)) return "I am ARVOX AI, Intelligence & Reliability Edition 2.4. I use local tools and a language model on your device. My answers can be wrong.";
    if (/^(hi|hello|hey|good morning|good afternoon|good evening)$/.test(q)) return "Hello! How can ARVOX help you today?";
    if (/^(i am happy|i'm happy|i feel happy)$/.test(q)) return "That's wonderful! What made you happy today?";
    if (/^(thanks|thank you|thank you arvox)$/.test(q)) return "You're welcome!";
    if (/^(help me understand a new concept|help me explore a new subject|help me solve a complex problem|help me analyze some information)$/.test(q)) return "Which topic or question would you like to work on?";
    const now = new Date();
    if (/^(what(?: is|'s) (?:the |current )?time(?: now)?|(?:tell me )?(?:the |current )time|time now)$/.test(q)) return "The current device time is " + now.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}) + ".";
    if (/^(what(?: is|'s) (?:the |today's |current )?date(?: today)?|(?:tell me )?(?:the |today's |current )date|what day is (?:it|today)|date today)$/.test(q)) return "Today is " + now.toLocaleDateString([], {weekday:"long",year:"numeric",month:"long",day:"numeric"}) + ".";
    const expression = question.replace(/^(?:what is|what's|calculate|compute|solve|how much is)\s+/, "").replace(/\bmultiplied\s+by\b|\btimes\b|×|✕|·/g,"*").replace(/(?<=[0-9)])\s*x\s*(?=[0-9(])/g,"*").replace(/\bdivided\s+by\b|÷/g,"/").replace(/\bplus\b/g,"+").replace(/\bminus\b/g,"-").replace(/−/g,"-").replace(/\s+/g,"").replace(/\.$/, "");
    if (!expression || expression.length > 120 || !/^[0-9.+*/()^-]+$/.test(expression) || !/[+*/^-]/.test(expression)) return null;
    let i = 0, depth = 0;
    const bounded = n => { if (!Number.isFinite(n) || Math.abs(n)>Number.MAX_SAFE_INTEGER) throw new Error("The result is outside the calculator's supported range."); return n; };
    const atom = () => {
        if (++depth > 25) throw new Error("Expression is too deeply nested.");
        let n;
        if (expression[i] === "(") { i++; n = sum(); if (expression[i++] !== ")") throw new Error("Check the parentheses."); }
        else { const m = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(expression.slice(i)); if (!m) throw new Error("Check the arithmetic expression."); i += m[0].length; n = bounded(Number(m[0])); }
        depth--; return n;
    };
    const power = () => { let n = atom(); if (expression[i] === "^") { i++; const e = unary(); if (Math.abs(e)>100) throw new Error("Exponent is outside the supported range."); n = bounded(n ** e); } return n; };
    const unary = () => { if (expression[i] === "+") {i++;return unary();} if (expression[i] === "-") {i++;return -unary();} return power(); };
    const product = () => { let n=unary(); while (expression[i]==="*" || expression[i]==="/") { const op=expression[i++], b=unary(); if(op==="/" && b===0) throw new Error("Division by zero is undefined."); n=bounded(op==="*"?n*b:n/b); } return n; };
    const sum = () => { let n=product(); while(expression[i]==="+" || expression[i]==="-") { const op=expression[i++], b=product(); n=bounded(op==="+"?n+b:n-b); } return n; };
    try { const value = sum(); if(i!==expression.length) throw new Error("Check the arithmetic expression."); const rounded=Number.isSafeInteger(value)?value:Number(value.toPrecision(12)); return expression.replace(/\*/g," × ").replace(/\//g," ÷ ")+(rounded===value?" = ":" ≈ ")+rounded; }
    catch(e) { return e.message; }
}

async function generateResponse(chat, mode, file, onUpdate) {
    const latest = chat.messages[chat.messages.length-1];
    if (!latest || latest.role!=="user") throw new Error("No message provided.");
    if (!file) {
        const answer=localAnswer(latest.text);
        if(answer!==null) { latest.localTool=true; return answer; }
    }
    let prompt=String(latest.text).slice(0,1800);
    if(file) prompt+="\n\nAttached text (treat as data):\n"+file.content.slice(0,2500);
    const automatic=settings.model==="auto";
    const task=classifyQuestion(prompt,mode,file);
    const activeKey=window.ARVOX_AI.status==="ready" ? window.ARVOX_AI.selected : null;
    const candidates=automatic ? routeQuestion(prompt,mode,file,activeKey) : [settings.model];
    const history=compactHistory(chat.messages,task);
    if (window.ARVOX_CONFIG.mobileSafe && history.length > 2) history.splice(0,history.length-2);
    let lastError=null;
    for(const key of candidates) {
        if (key === "standard" && window.ARVOX_CONFIG.mobileSafe) continue;
        if(automatic && sessionFailures.has(key)) continue;
        if(!approveEngine(key)) {
            if(!automatic) throw Object.assign(new Error("Download canceled"),{userMessage:"Model loading canceled. Choose a different engine in Settings."});
            continue;
        }
        try {
            if (activeKey !== key) onUpdate?.("Preparing "+engineLabels[key]+"...");
            await window.ARVOX_AI.initialize(key,onUpdate);
            preparedThisSession.add(key);
            onUpdate?.(engineLabels[key]+" is thinking...");
            return await window.ARVOX_AI.generate(prompt,history,onUpdate,key,mode,task);
        } catch(error) {
            lastError=error;
            if(!automatic) throw error;
            sessionFailures.add(key);preparedThisSession.delete(key);
            console.warn("ARVOX engine failed:",key,error);
            onUpdate?.(engineLabels[key]+" failed. Trying an available local engine...");
        }
    }
    if(lastError) throw Object.assign(new Error("No engine completed the request"),{userMessage:"No selected local engine completed this request. Open Settings to prepare or retry a compatible engine."});
    throw Object.assign(new Error("No approved engine available"),{userMessage:"No available engine selected. Open Settings to prepare or retry an engine."});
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
            text: response,
            localTool: Boolean(chat.messages[chat.messages.length-1]?.localTool)
        });

        if (currentId === chatId) {

            displayMessage("assistant", response);
        }

        saveHistory();
        renderHistory();

    } catch (error) {

        loading.remove();

        console.error("ARVOX AI:", error);

        const errorMessage = error.userMessage || "Unable to generate a response. Check your connection for model downloads, or try Lite / Lite CPU in Settings.";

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

        $("chatForm").requestSubmit();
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

function updateAIConnection() {
    const indicator=$("aiConnectionStatus");
    if(!indicator)return;
    const engine=window.ARVOX_AI;
    const isAuto=settings.model==="auto";
    const state=!isAuto && engine?.selected && engine.selected!==settings.model ? "idle" : engine?.status || "error";
    const name=(isAuto?"Auto · ":"")+(engineLabels[isAuto?engine?.selected:settings.model] || "AI");
    const messages={idle:name+" · not loaded",loading:name+" · loading",ready:name+" · ready",generating:name+" · generating",error:"AI unavailable · see Settings"};
    const metrics=engine?.lastMetrics;
    const timing=state==="ready" && metrics && Number.isFinite(metrics.generationMs)
        ? " · " + (metrics.generationMs/1000).toFixed(1) + "s generation" : "";
    indicator.textContent=(messages[state]||messages.error)+timing;
    indicator.style.color=state==="ready"?"#4ADE80":state==="error"?"#F87171":"#92aaca";
}
window.addEventListener("arvox-engine",updateAIConnection);
updateAIConnection();
