import { readFileSync, existsSync } from "fs";

const OLLAMA_URL = "http://localhost:11434/api/generate";
const MODEL = "glm-ocr";

async function scanDocument(imagePath: string) {
  if (!existsSync(imagePath)) {
    console.error(`Error: File not found: ${imagePath}`);
    process.exit(1);
  }

  // Read file and convert to base64
  const imageBuffer = readFileSync(imagePath);
  const base64Image = imageBuffer.toString("base64");

  console.error(`Scanning ${imagePath} with ${MODEL}...`);

  try {
    const response = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        prompt: "Extract all text and structural layout from this document image. Preserve tables and formatting as Markdown.",
        images: [base64Image],
        stream: true
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
    }

    if (!response.body) {
      throw new Error("No response body");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split("\n").filter(line => line.trim() !== "");

      for (const line of lines) {
        try {
          const json = JSON.parse(line);
          if (json.response) {
            process.stdout.write(json.response);
          }
          if (json.done) {
            process.stdout.write("\n");
          }
        } catch (e) {
          console.error("Error parsing JSON chunk:", e);
        }
      }
    }

  } catch (error) {
    console.error("Failed to scan document:", error);
    process.exit(1);
  }
}

// CLI Argument handling
const args = process.argv.slice(2);
if (args.length === 0) {
  console.log("Usage: bun run scan.ts <path-to-image>");
  process.exit(1);
}

scanDocument(args[0]);
