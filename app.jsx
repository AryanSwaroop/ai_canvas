import React, { useState, useRef, useEffect } from "react";
import { fabric } from "fabric";
import { motion } from "framer-motion";
import { Download, Wand2 } from "lucide-react";

export default function FabricGeminiTemplate() {
  const canvasRef = useRef(null);
  const fabricCanvas = useRef(null);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [exportReady, setExportReady] = useState(false);
  const debounceTimer = useRef(null);

  // Initialize Fabric canvas
  useEffect(() => {
    const canvas = new fabric.Canvas(canvasRef.current, {
      backgroundColor: "#f3f4f6",
      width: 600,
      height: 400,
      renderOnAddRemove: true,
      preserveObjectStacking: true,
      centeredScaling: true,
      centeredRotation: true
    });
    
    // Set up container styles
    const container = canvas.wrapperEl;
    if (container) {
      container.style.margin = '0 auto';
      container.style.display = 'block';
    }
    
    fabricCanvas.current = canvas;
    return () => canvas.dispose();
  }, []);

  // Generate a simple Fabric template from Gemini
  const generateTemplate = async (userPrompt) => {
    if (!userPrompt.trim()) return;
    setLoading(true);

    try {
      const canvas = fabricCanvas.current;
      const canvasWidth = 600;
      const canvasHeight = 400;
      
      // Clear existing objects
      canvas.clear();
      
      // Create text with center origin
      const text = new fabric.Text(userPrompt, {
        fontFamily: 'Arial',
        fontSize: 40,
        fontWeight: 'bold',
        fill: '#000',
        originX: 'center',
        originY: 'middle',
        textAlign: 'center',
        left: canvasWidth / 2,
        top: canvasHeight / 2,
        selectable: false
      });
      
      // Scale text if too wide
      const maxTextWidth = canvasWidth * 0.9;
      if (text.width > maxTextWidth) {
        text.scaleToWidth(maxTextWidth);
      }
      
      // Add text to canvas
      canvas.add(text);
      
      // Center the text in the viewport
      canvas.viewportCenterObject(text);
      
      // Force re-render
      canvas.renderAll();
      
      setExportReady(true);
      setLoading(false);
      
    } catch (err) {
      console.error("Template generation failed:", err);
      setLoading(false);
    }
  };

  // Debounced live update on typing
  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      if (prompt.trim()) {
        generateTemplate(prompt);
      }
    }, 500); // 500ms debounce
  }, [prompt]);

  // Export PNG with white background
  const exportPNG = () => {
    if (!fabricCanvas.current) return;
    const originalBg = fabricCanvas.current.backgroundColor;
    fabricCanvas.current.setBackgroundColor("#ffffff", () => {
      fabricCanvas.current.renderAll();
      const pngData = fabricCanvas.current.toDataURL({
        format: "png",
        multiplier: 2, // better quality
      });
      fabricCanvas.current.setBackgroundColor(originalBg, () => {
        fabricCanvas.current.renderAll();
      });
      downloadImage(pngData, "template.png");
    });
  };

  // Download helper
  const downloadImage = (dataUrl, filename) => {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-6 flex flex-col items-center gap-4">
      <motion.h1 className="text-2xl font-bold">Fabric.js Template Generator</motion.h1>
      
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Describe your template..."
        className="border rounded p-2 w-full max-w-lg h-24"
      />

      <div className="flex gap-2">
        <button
          onClick={() => generateTemplate(prompt)}
          disabled={loading}
          className="bg-blue-500 text-white px-4 py-2 rounded flex items-center gap-2"
        >
          <Wand2 size={18} /> {loading ? "Generating..." : "Generate"}
        </button>
        <button
          onClick={exportPNG}
          disabled={!exportReady}
          className="bg-green-500 text-white px-4 py-2 rounded flex items-center gap-2"
        >
          <Download size={18} /> Export PNG
        </button>
      </div>

      <canvas ref={canvasRef} className="border shadow" />
    </div>
  );
}
