import { cleanQuery, fieldDefinitions, type FieldKey } from "../content/field-aliases.ts";
import { selectField, type Predict, type Predictions } from "../content/recognition.ts";

type Runtime = typeof import("@huggingface/transformers");

async function loadRuntime(): Promise<Runtime> {
  const url = chrome.runtime.getURL("runtime/transformers.min.js");
  const runtime: Runtime = await import(/* @vite-ignore */ url);
  runtime.env.allowLocalModels = true;
  runtime.env.allowRemoteModels = false;
  runtime.env.localModelPath = chrome.runtime.getURL("models/");
  runtime.env.useBrowserCache = false;
  const wasm = runtime.env.backends.onnx.wasm;
  if (wasm) {
    wasm.numThreads = 1;
    wasm.wasmPaths = chrome.runtime.getURL("runtime/");
  }
  return runtime;
}

export async function createPredictor(
  { pipeline, cos_sim }: Runtime,
  vectors: number[][],
): Promise<Predict> {
  const extract = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", {
    dtype: "int8",
  });
  const embed = async (texts: string[]): Promise<number[][]> => {
    const output = await extract(texts, { pooling: "mean", normalize: true });
    return output.tolist() as number[][];
  };
  const keys = Object.keys(fieldDefinitions) as FieldKey[];
  const aliases = keys.flatMap(key => fieldDefinitions[key].map(label => ({ key, label })));
  if (vectors.length !== aliases.length) throw new Error("Outdated alias index");

  return async questions => {
    const predictions: Predictions = Object.create(null);
    for (const question of questions) {
      const [vector] = await embed([cleanQuery(question)]);
      const scores = new Map<FieldKey, number>();
      aliases.forEach(({ key }, i) => {
        const similarity = cos_sim(vector, vectors[i]);
        scores.set(key, Math.max(similarity, scores.get(key) ?? -1));
      });
      const field = selectField(scores);
      if (field) predictions[question] = field;
    }
    return predictions;
  };
}

async function loadPredictor(): Promise<Predict> {
  const response = await fetch(chrome.runtime.getURL("models/aliases.json"));
  if (!response.ok) throw new Error("Missing alias index");
  return createPredictor(await loadRuntime(), await response.json());
}

let predictor: Promise<Predict> | undefined;

export const predictQuestions: Predict = async questions => {
  predictor ??= loadPredictor().catch(error => {
    predictor = undefined;
    throw error;
  });
  return (await predictor)(questions);
};
