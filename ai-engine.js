"use strict";
(() => {
    let active = null, pending = null, selected = null, library = null;
    let state = "idle";
    const report = (status, message) => {
        state = status;
        window.dispatchEvent(new CustomEvent("arvox-engine", {detail: {status, message}}));
    };
    const fail = message => Object.assign(new Error(message), {userMessage: message});
    const getModel = key => Object.hasOwn(window.ARVOX_CONFIG.models, key)
        ? window.ARVOX_CONFIG.models[key] : window.ARVOX_CONFIG.models.lite;
    window.ARVOX_AI = {
        get status() { return state; },
        get selected() { return selected; },
        async reset() {
            if (pending) throw fail("The AI is still loading. Try again after loading completes.");
            const previous = active;
            active = null; selected = null;
            report("idle", "AI not loaded");
            if (previous) await previous.dispose();
        },
        async initialize(key = "lite", onProgress) {
            const model = getModel(key);
            if (active && selected === key) return active;
            if (pending) {
                if (selected !== key) throw fail("Another model is loading.");
                return pending;
            }
            if (active) await this.reset();
            selected = key;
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
                            onProgress?.("Downloading " + name + ": " + part + " (per file)");
                        } else if (p.status === "done") onProgress?.("Preparing model files...");
                    }
                });
                report("ready", model.name + " ready");
                return active;
            })();
            try { return await pending; }
            catch (e) { active = null; selected = null; report("error", "AI loading failed"); throw e; }
            finally { pending = null; }
        },
        async generate(message, history = [], onUpdate, key = "lite", mode = "Genesis") {
            const model = getModel(key);
            const engine = await this.initialize(key, onUpdate);
            const modes = {Creative:"Offer original ideas.", Developer:"Give clear code and explain its use.", Reasoning:"Explain your reasoning briefly.", Learning:"Teach with simple examples.", Explorer:"Explain the topic clearly.", Analysis:"Summarize key points."};
            const instruction = "You are ARVOX AI, a helpful assistant. Answer the latest question directly. Be concise, safe and accurate. Say when unsure. Do not request private information. If the topic is missing, ask what topic. " + (modes[mode] || "");
            let partial = "";
            const streamer = typeof onUpdate === "function" ? new library.TextStreamer(engine.tokenizer, {
                skip_prompt: true, skip_special_tokens: true,
                callback_function: text => { partial += text; if (partial.trim()) onUpdate(partial); }
            }) : null;
            report("generating", model.name + " generating");
            try {
                const result = await engine([{role:"system",content:instruction}, ...history, {role:"user",content:String(message)}], {
                    max_new_tokens: model.maxTokens, do_sample:false, repetition_penalty:1.12, no_repeat_ngram_size:3,
                    ...(streamer ? {streamer} : {}), return_full_text:false
                });
                const generated = result?.[0]?.generated_text;
                const answer = Array.isArray(generated) ? generated.filter(m=>m.role==="assistant").pop()?.content : generated;
                if (typeof answer !== "string" || !answer.trim()) throw fail("The model returned no answer. Try rephrasing the question.");
                return answer.trim();
            } finally { report("ready", model.name + " ready"); }
        }
    };
})();
