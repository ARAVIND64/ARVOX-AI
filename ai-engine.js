
"use strict";

let enginePromise = null;
let arvoxTextStreamer = null;

window.ARVOX_AI = {

    async initialize(onProgress) {

        if (!enginePromise) {

            enginePromise = (async () => {

                const { pipeline, env, TextStreamer } = await import(
                    "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2"
                );

                arvoxTextStreamer = TextStreamer;
                env.allowLocalModels = false;
                env.useBrowserCache = true;

                const engine = await pipeline(
                    "text-generation",
                    "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA",
                    {
                        device: "webgpu",
                        dtype: "q4",

                        progress_callback: progress => {
                            if (progress.status === "progress" &&
                                Number.isFinite(progress.progress)) {
                                const percent = Math.max(0, Math.min(100,
                                    Math.round(progress.progress)));
                                onProgress?.("Downloading AI file: " + percent + "%");
                            } else if (progress.status === "done") {
                                onProgress?.("Preparing AI model...");
                            } else if (progress.status === "ready") {
                                onProgress?.("AI model ready.");
                            }
                        }
                    }
                );

                console.log("ARVOX AI initialized.");

                return engine;

            })().catch(error => {
                enginePromise = null;
                throw error;
            });
        }

        return enginePromise;
    },

    async generate(message, history = [], onUpdate) {

        const engine = await this.initialize();

        let partial = "";
        const streamer = typeof onUpdate === "function" && arvoxTextStreamer
            ? new arvoxTextStreamer(engine.tokenizer, {
                skip_prompt: true,
                callback_function: text => {
                    partial += text;
                    if (partial.trim()) onUpdate(partial);
                }
            }) : null;

        const result = await engine(
            [
                {
                    role: "system",
                    content:
                        "You are ARVOX AI, a helpful assistant. " +
                        "Give clear, safe and accurate answers. " +
                        "Keep answers concise. Avoid repetition. " +
                        "Ask a clarifying question if the topic is unspecified. " +
                        "Admit when you are unsure. Do not request sensitive information."
                },

                ...history,

                {
                    role: "user",
                    content: String(message)
                }
            ],
            {
                max_new_tokens: 80,
                do_sample: false,
                repetition_penalty: 1.15,
                no_repeat_ngram_size: 3,
                ...(streamer ? { streamer } : {}),
                return_full_text: false
            }
        );

        const generated = result[0].generated_text;

        if (Array.isArray(generated)) {

            const reply = generated
                .filter(item => item.role === "assistant")
                .pop();

            if (reply?.content?.trim()) return reply.content.trim();
            throw new Error("No response generated.");
        }

        if (typeof generated === "string" && generated.trim()) return generated.trim();
        throw new Error("No response generated.");
    }
};