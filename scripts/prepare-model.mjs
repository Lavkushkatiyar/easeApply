import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { env, pipeline } from "@huggingface/transformers";
import { fieldDefinitions } from "../src/content/field-aliases.ts";
import { dirname } from "node:path";

const model = "Xenova/all-MiniLM-L6-v2";
const checksums = {
  "config.json": "7135149f7cffa1a573466c6e4d8423ed73b62fd2332c575bf738a0d033f70df7",
  "tokenizer.json": "da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0",
  "tokenizer_config.json": "9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3",
  "onnx/model_int8.onnx": "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
};

async function prepare([file, hash]) {
  const cached = `node_modules/.cache/applyease/${model}/${file}`;
  const verified = data => data && createHash("sha256").update(data).digest("hex") === hash;
  const data = await readFile(cached).catch(() => null);
  if (!verified(data)) {
    const response = await fetch(`https://huggingface.co/${model}/resolve/main/${file}`);
    if (!response.ok) throw new Error(`Cannot fetch ${file} (${response.status})`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!verified(bytes)) throw new Error(`Unexpected model checksum for ${file}`);
    await mkdir(dirname(cached), { recursive: true });
    await writeFile(cached, bytes);
  }
  if (!process.argv.includes("--cache-only")) {
    const dest = `dist/models/${model}/${file}`;
    await mkdir(dirname(dest), { recursive: true });
    await copyFile(cached, dest);
  }
}

await Promise.all(Object.entries(checksums).map(prepare));
env.allowRemoteModels = false;
env.localModelPath = "node_modules/.cache/applyease/";
const extract = await pipeline("feature-extraction", model, { dtype: "int8" });
const aliases = Object.values(fieldDefinitions).flat();
const output = await extract(aliases, { pooling: "mean", normalize: true });
const index = JSON.stringify(output.tolist());
await writeFile("node_modules/.cache/applyease/aliases.json", index);
if (!process.argv.includes("--cache-only")) {
  await writeFile("dist/models/aliases.json", index);
  await mkdir("dist/runtime", { recursive: true });
  for (const asset of ["transformers.min.js", "ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"]) {
    await copyFile(`node_modules/@huggingface/transformers/dist/${asset}`, `dist/runtime/${asset}`);
  }
}
