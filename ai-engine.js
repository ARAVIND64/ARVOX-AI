
"use strict";

let enginePromise = null;

window.ARVOX_AI = {

    async initialize() {

        if (!enginePromise) {

            enginePromise = (async () => {

                const { pipeline, env } = await import(
                    "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2"
                );

                env.allowLocalModels = false;
                env.useBrowserCache = true;

                const engine = await pipeline(
                    "text-generation",
                    "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA",
                    {
                        device: "webgpu",
                        dtype: "q4",

                        progress_callback: progress => {
                            console.log(
                                "ARVOX model loading:",
                                progress.status
                            );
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

    async generate(message, history = []) {

        const engine = await this.initialize();

        const result = await engine(
            [
                {
                    role: "system",
                    content:
                        "You are ARVOX AI, a helpful assistant. " +
                        "Give clear, safe and accurate answers. " +
                        "Admit when you are unsure."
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
                return_full_text: false
            }
        );

        const generated = result[0].generated_text;

        if (Array.isArray(generated)) {

            const reply = generated
                .filter(item => item.role === "assistant")
                .pop();

            return reply?.content || "No response generated.";
        }

        return String(generated);
    }
};