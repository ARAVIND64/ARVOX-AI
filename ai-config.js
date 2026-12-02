"use strict";
window.ARVOX_CONFIG = Object.freeze({
    name: "ARVOX AI",
    version: "2.2.0",
    edition: "Auto Intelligence Performance",
    models: Object.freeze({
        standard: Object.freeze({name: "Standard (Qwen 0.5B)", id: "onnx-community/Qwen2.5-0.5B-Instruct", revision: "cc5cc01a65cc3ff17bdb73a7de33d879f62599b0", device: "webgpu", dtype: "q4", maxTokens: 160}),
        lite: Object.freeze({name: "Lite (SmolLM2 135M)", id: "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA", device: "webgpu", dtype: "q4", maxTokens: 100}),
        cpu: Object.freeze({name: "Lite (CPU)", id: "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA", device: "wasm", dtype: "q4", maxTokens: 80})
    })
});
