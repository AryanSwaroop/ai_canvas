import React, { useState, useRef, useEffect } from "react";
import { fabric } from "fabric";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Wand2, Sparkles } from "lucide-react";

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: { type: 'spring', stiffness: 100 }
  }
};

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
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-6">
      <motion.div 
        className="max-w-4xl mx-auto"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div 
          className="text-center mb-8"
          variants={itemVariants}
        >
          <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600 mb-2">
            Certificate Generator
          </h1>
          <p className="text-gray-600">Create beautiful certificates in seconds</p>
        </motion.div>

        <motion.div 
          className="bg-white rounded-2xl shadow-xl p-6 mb-8 backdrop-blur-sm bg-white/70"
          variants={itemVariants}
        >
          <div className="space-y-6">
            <div>
              <label htmlFor="prompt" className="block text-sm font-medium text-gray-700 mb-2">
                Certificate Text
              </label>
              <textarea
                id="prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Enter the text for your certificate..."
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200 resize-none h-32"
                rows={4}
              />
            </div>

            <div className="flex flex-wrap gap-3 justify-center">
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => generateTemplate(prompt)}
                disabled={loading}
                className={`px-6 py-3 rounded-xl font-medium flex items-center gap-2 transition-all duration-200 ${
                  loading 
                    ? 'bg-gray-300 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:shadow-lg hover:shadow-indigo-200'
                }`}
              >
                <Wand2 size={18} className={loading ? 'animate-pulse' : ''} />
                {loading ? 'Creating...' : 'Generate Certificate'}
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={exportPNG}
                disabled={!exportReady}
                className={`px-6 py-3 rounded-xl font-medium flex items-center gap-2 transition-all duration-200 ${
                  !exportReady
                    ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:shadow-lg hover:shadow-emerald-200'
                }`}
              >
                <Download size={18} />
                Export as PNG
              </motion.button>
            </div>
          </div>
        </motion.div>

        <motion.div 
          className="bg-white rounded-2xl shadow-xl overflow-hidden backdrop-blur-sm bg-white/70"
          variants={itemVariants}
        >
          <div className="p-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500">
            <canvas 
              ref={canvasRef} 
              className="w-full h-auto max-h-[500px] object-contain bg-white"
              style={{ aspectRatio: '3/2' }}
            />
          </div>
          {!prompt && (
            <div className="p-8 text-center text-gray-500">
              <Sparkles className="mx-auto h-12 w-12 text-purple-300 mb-3" />
              <p>Your certificate will appear here</p>
              <p className="text-sm mt-1">Enter some text and click "Generate Certificate"</p>
            </div>
          )}
        </motion.div>

        <motion.div 
          className="mt-8 text-center text-sm text-gray-500"
          variants={itemVariants}
        >
          <p>Made with ❤️ using Fabric.js and React</p>
        </motion.div>
      </motion.div>
    </div>
  );
}
