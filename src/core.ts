import { Engine } from "@babylonjs/core/Engines/engine";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
export async function create(
  canvas: HTMLCanvasElement,
): Promise<AbstractEngine> {
  if ("gpu" in navigator && !location.search.includes("webgl")) {
    try {
      const { WebGPUEngine } =
        await import("@babylonjs/core/Engines/webgpuEngine");
      await import("@babylonjs/core/Engines/WebGPU/Extensions/index");
      if (await WebGPUEngine.IsSupportedAsync) {
        const gpu = new WebGPUEngine(canvas, { antialias: true });
        const opts = (key: string) => ({
          jsPath: "/gpu/" + key + ".js",
          wasmPath: "/gpu/" + key + ".wasm",
        });
        await gpu.initAsync(opts("glslang"), opts("twgsl"));
        return gpu;
      }
    } catch {
      console.warn("Using WebGL fallback");
    }
  }
  const gl = new Engine(canvas, true, {
    stencil: true,
    adaptToDeviceRatio: false,
    preserveDrawingBuffer: false,
  });
  if (gl.webGLVersion < 2)
    throw Error("Enable hardware acceleration and WebGL 2 in your browser.");
  return gl;
}
