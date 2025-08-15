import React, { useEffect, useRef, useState } from "react";
import * as fabric from "fabric";
import { motion } from "framer-motion";
import { Download, Play, Loader2, FileDown, Copy } from "lucide-react";
// Background design images
import solidBg from "../designs/solid.png";
import floralBg from "../designs/floral.png";
import blueBg from "../designs/blue.png";

function extractJSON(text: string | null | undefined) {
  if (!text) return null;
  const fence = text.match(/```json\n([\s\S]*?)```/i);
  if (fence && fence[1]) {
    try { return JSON.parse(fence[1]); } catch {}
  }
  const anyFence = text.match(/```[a-zA-Z]*\n([\s\S]*?)```/);
  if (anyFence && anyFence[1]) {
    try { return JSON.parse(anyFence[1]); } catch {}
  }
  try { return JSON.parse(text); } catch {}
  const braceStart = text.indexOf("{");
  const braceEnd = text.lastIndexOf("}");
  if (braceStart !== -1 && braceEnd !== -1 && braceEnd > braceStart) {
    try { return JSON.parse(text.slice(braceStart, braceEnd + 1)); } catch {}
  }
  return null;
}

const SYSTEM_INSTRUCTIONS = `You are a Fabric.js template generator.\n\nTASK: Return ONLY a Fabric.js canvas JSON compatible with fabric.Canvas#loadFromJSON. Do not include explanations. If unsure, still return valid minimal JSON.\n\nRULES:\n- Canvas size: width 1080, height 1080.\n- All colors as hex (e.g., #222222).\n- Use objects: 'rect', 'circle', 'triangle', 'textbox', 'image' (with a placeholder dataURL for images).\n- For text, use 'textbox' with fontFamily, fontSize, fill, textAlign.\n- Keep coordinates within canvas.\n- Include a top-level 'version' and 'objects' array (classic Fabric JSON).\n- Avoid custom properties the browser can't render.\n- If user asks for a theme (e.g., 'birthday flyer'), design a simple composition with 3-8 objects.\n\nOUTPUT: Return ONLY JSON (no commentary).`;

// Limit examples to avoid exceeding token limits
const BACKGROUND_DESIGNS = [solidBg, floralBg, blueBg];

// Get a random background design
const getRandomBackground = () => {
  const randomIndex = Math.floor(Math.random() * BACKGROUND_DESIGNS.length);
  return BACKGROUND_DESIGNS[randomIndex];
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<fabric.Canvas | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("gemini-1.5-flash");
  const [prompt, setPrompt] = useState(
    "Create a minimal promo banner: a dark background, a bold title 'Flash Sale', a subtitle 'Up to 50% OFF', and a small accent shape."
  );
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const [rawResponse, setRawResponse] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!canvasRef.current) return;
    const c = new fabric.Canvas(canvasRef.current, {
      width: 1754, // Half of 3508
      height: 1240, // Half of 2481
      backgroundColor: "#ffffff",
      preserveObjectStacking: true,
    });
    fabricRef.current = c;
    return () => { c.dispose(); };
  }, []);

    const loadFabricJSON = (json: unknown) => {
    const c = fabricRef.current;
    if (!c || !json) return;
    c.clear();
    try {
      // Always use fixed canvas size 1754x1240 (half of 3508x2481)
      c.setDimensions({ width: 1754, height: 1240 });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      c.loadFromJSON(json as any, () => {
        // Ensure background color
        if (!c.backgroundColor) {
          c.backgroundColor = "#ffffff";
        }

                 // Apply random background design
         const randomBg = getRandomBackground();
         const img = new Image();
         img.crossOrigin = 'anonymous';
         img.onload = () => {
           const fabricImg = new fabric.Image(img);
           // Scale to completely fill the canvas
           const scaleX = c.getWidth() / img.width;
           const scaleY = c.getHeight() / img.height;
           const scale = Math.max(scaleX, scaleY); // Use the larger scale to ensure full coverage
           fabricImg.scaleX = scale;
           fabricImg.scaleY = scale;
           // Center the image
           fabricImg.left = (c.getWidth() - img.width * scale) / 2;
           fabricImg.top = (c.getHeight() - img.height * scale) / 2;
           c.backgroundImage = fabricImg;
           c.renderAll();
         };
         img.src = randomBg;
      });
    } catch (e) {
      console.error(e);
      setError("Failed to load Fabric JSON. See console.");
    }
  };

  async function callGemini(promptText: string): Promise<string> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const body = {
      contents: [
        { role: "user", parts: [ { text: SYSTEM_INSTRUCTIONS } ] },

        { role: "user", parts: [ { text: promptText } ] },
      ],
      generationConfig: {
        temperature: 0.3,
        topK: 32,
        topP: 0.9,
        maxOutputTokens: 2048,
      },
    };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Gemini error ${res.status}: ${t}`);
    }

    const data = await res.json();
    const text: string = data?.candidates?.[0]?.content?.parts?.map((p: { text: string }) => p.text).join("\n") || "";
    return text;
  }

  const onGenerate = async () => {
    setError("");
    setRawResponse("");
    if (!apiKey) { setError("Please enter your Google AI Studio API key."); return; }
    if (!prompt.trim()) { setError("Prompt cannot be empty."); return; }
    setStatus("loading");
    try {
      const text = await callGemini(prompt);
      setRawResponse(text);
      const json = extractJSON(text);
      if (!json) throw new Error("Model did not return valid JSON. Try again or refine your prompt.");
      loadFabricJSON(json);
      setStatus("done");
    } catch (e) {
      console.error(e);
      setError((e as Error).message || String(e));
      setStatus("idle");
    }
  };

  const exportJSON = () => {
    const c = fabricRef.current;
    if (!c) return;
    const json = JSON.stringify(c.toJSON(["selectable"]), null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fabric_template.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPNG = () => {
    const c = fabricRef.current;
    if (!c) return;
    const originalBg = c.backgroundColor;
    c.backgroundColor = "#ffffff";
    c.renderAll();
    const dataURL = c.toDataURL({ format: "png", multiplier: 2, left: 0, top: 0, width: c.getWidth(), height: c.getHeight() });
    c.backgroundColor = originalBg as string;
    c.renderAll();
    const a = document.createElement("a");
    a.href = dataURL;
    a.download = "fabric_template.png";
    a.click();
  };

  const copyJSONToClipboard = async () => {
    const c = fabricRef.current;
    if (!c) return;
    const json = JSON.stringify(c.toJSON(["selectable"]), null, 2);
    try { await navigator.clipboard.writeText(json); } catch {}
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-10">
        <header className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            FabricJS Template Generator
          </h1>
          <p className="mt-2 text-slate-600">
            Generate a Fabric JSON with Gemini, render and edit on canvas, then export as JSON or PNG.
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-3">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="lg:col-span-1">
            <div className="rounded-2xl bg-white/90 backdrop-blur shadow-sm ring-1 ring-slate-200 p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Google AI Studio API Key</label>
                <input
                  type="password"
                  placeholder="AIza..."
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
                <div className="mt-1 text-xs text-slate-500">Key is kept local in your browser and used only for direct calls to Google.</div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Model</label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                >
                  <option value="gemini-1.5-flash">gemini-1.5-flash (fast, free tier)</option>
                  <option value="gemini-1.5-pro">gemini-1.5-pro</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Prompt</label>
                <textarea
                  rows={8}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                  placeholder="Describe the graphic you want (layout, text, colors, shapes)."
                />
              </div>

              {error && (
                <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-2">{error}</div>
              )}

              <button
                onClick={onGenerate}
                disabled={status === "loading"}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 text-white px-4 py-3 font-medium shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {status === "loading" ? <Loader2 className="h-4 w-4 animate-spin"/> : <Play className="h-4 w-4"/>}
                {status === "loading" ? "Generating…" : "Generate Template"}
              </button>

              <div className="grid grid-cols-3 gap-2 pt-2">
                <button onClick={exportJSON} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 transition hover:bg-slate-50"><FileDown className="h-4 w-4"/>Export JSON</button>
                <button onClick={exportPNG} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 transition hover:bg-slate-50"><Download className="h-4 w-4"/>Export PNG</button>
                <button onClick={copyJSONToClipboard} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 transition hover:bg-slate-50"><Copy className="h-4 w-4"/>Copy JSON</button>
              </div>

              <div className="mt-2">
                <label className="block text-sm font-medium text-slate-700">Raw Model Response</label>
                <textarea readOnly className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs h-40" value={rawResponse} />
              </div>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="lg:col-span-2">
            <div className="rounded-2xl bg-white/90 backdrop-blur shadow-sm ring-1 ring-slate-200 p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-semibold text-slate-900">Canvas Preview (1754×1240)</h2>
                <span className="text-xs rounded-full px-2 py-1 bg-slate-100 text-slate-600 border border-slate-200">
                  {status === "loading" ? "Loading" : status === "done" ? "Ready" : "Idle"}
                </span>
              </div>
              <div className="w-full overflow-auto">
                <div className="inline-flex w-full items-center justify-center">
                  <div className="inline-block rounded-xl border border-slate-200 bg-slate-50 p-2">
                    <canvas 
                      ref={canvasRef} 
                      className="bg-white rounded-lg shadow-sm" 
                      style={{ maxWidth: '100%', height: 'auto' }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        <div className="mt-6 text-xs text-slate-500">
          <p>
            Tip: If the design looks odd, tweak the prompt and try again. You can also manually edit objects on the canvas (select, move, resize, rotate) and then export.
          </p>
        </div>
      </div>
    </div>
  );
}


