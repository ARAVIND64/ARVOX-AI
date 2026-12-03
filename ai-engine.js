"use strict";
(() => {
    let active = null, pending = null, selected = null, library = null;
    let state = "idle", lastMetrics = null;
    const guardKey = "arvox_mobile_engine_loading";
    let interrupted = null;
    if (window.ARVOX_CONFIG.mobileSafe) {
        try { interrupted = localStorage.getItem(guardKey); localStorage.removeItem(guardKey); } catch (_) {}
    }
    const markLoading = key => { if (window.ARVOX_CONFIG.mobileSafe) { try { localStorage.setItem(guardKey,key); } catch (_) {} } };
    const clearLoading = () => { if (window.ARVOX_CONFIG.mobileSafe) { try { localStorage.removeItem(guardKey); } catch (_) {} } };
    const report = (status, message) => {
        state = status;
        window.dispatchEvent(new CustomEvent("arvox-engine", {detail: {status, message}}));
    };
    const fail = message => Object.assign(new Error(message), {userMessage: message});
    const getModel = key => Object.hasOwn(window.ARVOX_CONFIG.models, key)
        ? window.ARVOX_CONFIG.models[key] : window.ARVOX_CONFIG.models.lite;
    window.ARVOX_AI = {
        get status() { return state; },
        get interruptedEngine() { return interrupted; },
        get selected() { return selected; },
        get lastMetrics() { return lastMetrics; },
        async reset() {
            if (pending) throw fail("The AI is still loading. Try again after loading completes.");
            const previous = active;
            active = null; selected = null; lastMetrics = null;
            report("idle", "AI not loaded");
            if (previous) await previous.dispose();
        },
        async initialize(key = "lite", onProgress) {
            if (key === "standard" && window.ARVOX_CONFIG.mobileSafe) throw fail("Standard is disabled on mobile for stability. Use Lite or Auto.");
            const model = getModel(key);
            if (active && selected === key) return active;
            if (pending) {
                if (selected !== key) throw fail("Another model is loading.");
                return pending;
            }
            if (active) await this.reset();
            selected = key;
            markLoading(key);
            report("loading", "Loading " + model.name);
            pending = (async () => {
                if (model.device === "webgpu" && !(navigator.gpu && await navigator.gpu.requestAdapter())) {
                    throw fail("WebGPU unavailable. Open Settings and select Lite (CPU). Local tools still work.");
                }
                onProgress?.("Preparing " + model.name + "...");
                if (!library) library = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2");
                const {pipeline, env} = library;
                env.allowLocalModels = false;
                env.useBrowserCache = true;
                if (env.backends?.onnx?.wasm) env.backends.onnx.wasm.numThreads = 1;
                let last = 0;
                active = await pipeline("text-generation", model.id, {
                    device: model.device, dtype: model.dtype,
                    ...(model.revision ? {revision: model.revision} : {}),
                    progress_callback: p => {
                        const name = String(p.file || "model file").split("/").pop();
                        if (p.status === "progress") {
                            if (Date.now()-last < 150) return;
                            last = Date.now();
                            const part = Number.isFinite(p.progress) && p.total > 0
                                ? Math.max(0,Math.min(100,Math.round(p.progress))) + "%"
                                : Number.isFinite(p.loaded) ? (p.loaded/1048576).toFixed(1)+" MB" : "in progress";
                            onProgress?.("Loading model file " + name + ": " + part + " (per file)");
                        } else if (p.status === "done") onProgress?.("Preparing model files...");
                    }
                });
                report("ready", model.name + " ready");
                return active;
            })();
            try { return await pending; }
            catch (e) { active = null; selected = null; report("error", "AI loading failed"); throw e; }
            finally { pending = null; clearLoading(); }
        },
        async generate(message, history = [], onUpdate, key = "lite", mode = "Genesis", task = {}) {
            const model = getModel(key);
            const engine = await this.initialize(key, onUpdate);
            const coding = Boolean(task.coding);
            const detailed = Boolean(task.detailed);
            const modes = {Creative:"Offer original ideas.", Reasoning:"Explain key steps.", Learning:"Teach simply.", Analysis:"Summarize key points."};
            const instruction = coding
                ? "You are ARVOX AI. Answer the latest request with complete, runnable code in a fenced code block. Include required imports, correct input/output and relevant edge cases. Check syntax and logic. Keep explanations short. Do not claim you executed the code. Say if unsure."
                : "You are ARVOX AI. Answer the latest question directly, briefly and accurately. Admit uncertainty. Do not request private information. " + (modes[mode] || "");
            const maxTokens = coding ? (key === "standard" ? 320 : 160)
                : detailed ? (key === "standard" ? 180 : window.ARVOX_CONFIG.mobileSafe ? 96 : model.maxTokens)
                : key === "standard" ? 96 : key === "lite" ? (window.ARVOX_CONFIG.mobileSafe ? 64 : 72) : 64;
            let partial = "", lastPaint = 0, firstTokenMs = null;
            const started = performance.now();
            lastMetrics = null;
            const streamer = typeof onUpdate === "function" ? new library.TextStreamer(engine.tokenizer, {
                skip_prompt: true, skip_special_tokens: true,
                callback_function: text => {
                    partial += text;
                    if (!partial.trim()) return;
                    const now = performance.now();
                    if (firstTokenMs === null) firstTokenMs = now - started;
                    if (!lastPaint || now - lastPaint >= 80) {
                        lastPaint = now;
                        onUpdate(partial);
                    }
                }
            }) : null;
            report("generating", model.name + " generating");
            try {
                const result = await engine([{role:"system",content:instruction}, ...history, {role:"user",content:String(message)}], {
                    max_new_tokens: maxTokens, do_sample:false,
                    repetition_penalty: coding ? 1.0 : 1.08,
                    ...(coding ? {} : {no_repeat_ngram_size:3}),
                    ...(streamer ? {streamer} : {}), return_full_text:false
                });
                const generated = result?.[0]?.generated_text;
                const answer = Array.isArray(generated) ? generated.filter(m=>m.role==="assistant").pop()?.content : generated;
                if (typeof answer !== "string" || !answer.trim()) throw fail("The model returned no answer. Try rephrasing the question.");
                lastMetrics = {generationMs:performance.now()-started, firstTokenMs};
                onUpdate?.(answer.trim());
                return answer.trim();
            } catch (e) {
                try { await this.reset(); } catch (_) {}
                report("error", "AI generation failed");
                throw e;
            } finally { if (active) report("ready", model.name + " ready"); }
        }
    };
})();
