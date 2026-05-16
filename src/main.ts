import { encode, decode, encodeString, decodeToString } from "./core";

// ── DOM elements ──────────────────────────────────────────────

function $(id: string): HTMLElement {
  return document.getElementById(id)!;
}

const encodeInput = $("encode-input") as HTMLTextAreaElement;
const encodeFileInput = $("encode-file-input") as HTMLInputElement;
const encodeDropZone = $("encode-drop-zone") as HTMLDivElement;
const encodeOutput = $("encode-output") as HTMLTextAreaElement;
const encodeBtn = $("encode-btn") as HTMLButtonElement;
const encodeCopyBtn = $("encode-copy-btn") as HTMLButtonElement;
const encodeDownloadBtn = $("encode-download-btn") as HTMLButtonElement;
const encodeClearBtn = $("encode-clear-btn") as HTMLButtonElement;
const encodeFileName = $("encode-file-name") as HTMLSpanElement;

const decodeInput = $("decode-input") as HTMLTextAreaElement;
const decodeFileInput = $("decode-file-input") as HTMLInputElement;
const decodeDropZone = $("decode-drop-zone") as HTMLDivElement;
const decodeOutput = $("decode-output") as HTMLTextAreaElement;
const decodeBtn = $("decode-btn") as HTMLButtonElement;
const decodeCopyBtn = $("decode-copy-btn") as HTMLButtonElement;
const decodeDownloadBtn = $("decode-download-btn") as HTMLButtonElement;
const decodeClearBtn = $("decode-clear-btn") as HTMLButtonElement;
const decodeFileName = $("decode-file-name") as HTMLSpanElement;

// ── State ──────────────────────────────────────────────────────

let encodeFileData: Uint8Array | null = null;
let encodeFileOrigName = "";
let decodeFileData: string | null = null;
let decodeFileOrigName = "";

// ── Encoding ───────────────────────────────────────────────────

function doEncode() {
  try {
    let bytes: Uint8Array;
    if (encodeFileData) {
      bytes = encodeFileData;
    } else {
      const text = encodeInput.value;
      if (!text.trim()) {
        encodeOutput.value = "请输入要编码的文本，或上传文件";
        return;
      }
      const encoder = new TextEncoder();
      bytes = encoder.encode(text);
    }
    const result = encode(bytes);
    encodeOutput.value = result;
  } catch (e) {
    encodeOutput.value = `编码错误: ${e}`;
  }
}

encodeBtn.addEventListener("click", doEncode);

// ── Decoding ───────────────────────────────────────────────────

function doDecode() {
  try {
    let source: string;
    if (decodeFileData !== null) {
      source = decodeFileData;
    } else {
      source = decodeInput.value;
      if (!source.trim()) {
        decodeOutput.value = "请输入要解码的 Base4096 文本，或上传文件";
        return;
      }
    }
    const bytes = decode(source);
    decodeOutput.value = decodeToString(source);
    // Store decoded bytes for potential binary download
    (decodeOutput as any)._decodedBytes = bytes;
  } catch (e) {
    decodeOutput.value = `解码错误: ${e}`;
  }
}

decodeBtn.addEventListener("click", doDecode);

// ── File handling helpers ─────────────────────────────────────

function setupDropZone(
  zone: HTMLDivElement,
  fileInput: HTMLInputElement,
  fileNameEl: HTMLSpanElement,
  onText: (text: string, name: string) => void,
  onBinary: (bytes: Uint8Array, name: string) => void
) {
  zone.addEventListener("click", () => fileInput.click());

  zone.addEventListener("dragover", (e) => {
    e.preventDefault();
    zone.classList.add("dragover");
  });

  zone.addEventListener("dragleave", () => {
    zone.classList.remove("dragover");
  });

  zone.addEventListener("drop", (e) => {
    e.preventDefault();
    zone.classList.remove("dragover");
    const file = e.dataTransfer?.files?.[0];
    if (file) processFile(file);
  });

  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (file) processFile(file);
  });

  function processFile(file: File) {
    const name = file.name;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (result instanceof ArrayBuffer) {
        const bytes = new Uint8Array(result);
        onBinary(bytes, name);
      } else if (typeof result === "string") {
        onText(result, name);
      }
    };
    reader.readAsArrayBuffer(file);
    fileNameEl.textContent = `已选择: ${name}`;
    fileNameEl.classList.add("active");
  }
}

setupDropZone(
  encodeDropZone,
  encodeFileInput,
  encodeFileName,
  (text, name) => {
    encodeInput.value = text;
    encodeFileData = null;
    encodeFileOrigName = name;
  },
  (bytes, name) => {
    encodeFileData = bytes;
    encodeFileOrigName = name;
    // Show hex preview for binary
    const preview = Array.from(bytes.slice(0, 100))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(" ");
    encodeInput.value = bytes.length > 100
      ? `[二进制文件: ${name}, ${bytes.length} 字节]\n${preview}...`
      : `[二进制文件: ${name}, ${bytes.length} 字节]\n${preview}`;
  }
);

setupDropZone(
  decodeDropZone,
  decodeFileInput,
  decodeFileName,
  (text, name) => {
    decodeInput.value = text;
    decodeFileData = null;
    decodeFileOrigName = name;
  },
  (bytes, name) => {
    // For decode, read as text (Base4096 encoded string)
    const decoder = new TextDecoder();
    const text = decoder.decode(bytes);
    decodeInput.value = `[文件: ${name}, ${bytes.length} 字节]`;
    decodeFileData = text;
    decodeFileOrigName = name;
  }
);

// ── Copy ────────────────────────────────────────────────────────

encodeCopyBtn.addEventListener("click", async () => {
  await navigator.clipboard.writeText(encodeOutput.value);
  flashButton(encodeCopyBtn, "已复制!");
});

decodeCopyBtn.addEventListener("click", async () => {
  await navigator.clipboard.writeText(decodeOutput.value);
  flashButton(decodeCopyBtn, "已复制!");
});

function flashButton(btn: HTMLButtonElement, text: string) {
  const orig = btn.textContent;
  btn.textContent = text;
  setTimeout(() => {
    btn.textContent = orig;
  }, 1500);
}

// ── Download ────────────────────────────────────────────────────

encodeDownloadBtn.addEventListener("click", () => {
  const text = encodeOutput.value;
  if (!text) return;
  downloadText(text, "encoded.txt");
});

decodeDownloadBtn.addEventListener("click", () => {
  const bytes =
    (decodeOutput as any)._decodedBytes as Uint8Array | undefined;
  if (bytes) {
    const ext = decodeFileOrigName
      ? "." + decodeFileOrigName.split(".").pop()
      : ".bin";
    downloadBinary(bytes, "decoded" + ext);
  } else {
    const text = decodeOutput.value;
    if (!text) return;
    downloadText(text, "decoded.txt");
  }
});

function downloadText(text: string, filename: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  downloadBlob(blob, filename);
}

function downloadBinary(bytes: Uint8Array, filename: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const blob = new Blob([bytes as any], { type: "application/octet-stream" });
  downloadBlob(blob, filename);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Clear ───────────────────────────────────────────────────────

encodeClearBtn.addEventListener("click", () => {
  encodeInput.value = "";
  encodeOutput.value = "";
  encodeFileData = null;
  encodeFileName.textContent = "";
  encodeFileName.classList.remove("active");
});

decodeClearBtn.addEventListener("click", () => {
  decodeInput.value = "";
  decodeOutput.value = "";
  decodeFileData = null;
  decodeFileName.textContent = "";
  decodeFileName.classList.remove("active");
});
