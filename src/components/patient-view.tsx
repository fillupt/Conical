import { useEffect, useMemo, useRef } from "react";
import type { Rx } from "@/lib/optics";
import { kernel, shape } from "@/lib/psf";
import { render, sampling, type Frame, type Job } from "@/lib/retinal-renderer";
import { width, height, chartScale, targetSource, type Target } from "@/lib/targets";

// One active job and a replaceable queue. Never paint a superseded frame.
function renderer(canvas: HTMLCanvasElement) {
  let worker: Worker | undefined,
    busy: Job | undefined,
    queue: Job[] = [],
    wanted = "",
    disposed = false;
  const cache = new Map<string, ImageData>();
  function paint(image: ImageData) {
    canvas.getContext("2d")!.putImageData(image, 0, 0);
  }
  function done({ key, pixels }: Frame) {
    if (disposed) return;
    const image = new ImageData(new Uint8ClampedArray(pixels), width, height);
    if (cache.size >= 8) cache.delete(cache.keys().next().value!);
    cache.set(key, image);
    if (wanted === key) paint(image);
    busy = undefined;
    next();
  }
  function next() {
    if (busy || disposed) return;
    busy = queue.shift();
    if (!busy) return;
    if (worker) worker.postMessage(busy);
    else
      requestAnimationFrame(() => {
        if (!disposed && busy) done(render(busy));
      });
  }
  try {
    worker = new Worker(new URL("../lib/render.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e) => done(e.data);
    worker.onerror = () => {
      worker?.terminate();
      worker = undefined;
      if (busy) queue.unshift(busy);
      busy = undefined;
      next();
    };
  } catch {
    worker = undefined;
  }
  return {
    update(jobs: Job[]) {
      wanted = jobs[0].key;
      const cached = cache.get(wanted);
      if (cached) paint(cached);
      queue = jobs.filter(
        (j, i) =>
          j.key !== busy?.key && !cache.has(j.key) && jobs.findIndex((k) => j.key === k.key) === i,
      );
      next();
    },
    dispose() {
      disposed = true;
      worker?.terminate();
    },
  };
}
export function PatientView({
  target,
  rx,
  other,
  pupil,
}: {
  target: Target;
  rx: Rx;
  other?: Rx | null;
  pupil: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof renderer> | null>(null);
  const chart = useMemo(() => targetSource(target), [target]);
  useEffect(() => {
    const instance = renderer(canvas.current!);
    engine.current = instance;
    return () => instance.dispose();
  }, []);
  useEffect(() => {
    const jobs = (other ? [rx, other] : [rx]).map((r) => {
      const psf = shape(r, pupil, chart.ppm);
      return { key: JSON.stringify([target, psf]), source: chart.source, shape: psf };
    });
    engine.current?.update(jobs);
  }, [chart, target, rx, other, pupil]);
  return (
    <div className="chart">
      <canvas
        ref={canvas}
        width={width}
        height={height}
        role="img"
        aria-label={
          "Simulated retinal image · " + (target.crossGrid ? "crossed lines" : target.type)
        }
      />
      <svg viewBox="0 0 720 480" aria-hidden>
        {chart.labels.map((l) => (
          <text key={l.text} x={l.x} y={l.y} textAnchor="middle" fontSize="14" fill="#475569">
            {l.text}
          </text>
        ))}
      </svg>
    </div>
  );
}
export function PointSpread({ rx, pupil, target }: { rx: Rx; pupil: number; target: Target }) {
  const ref = useRef<HTMLCanvasElement>(null);

  const scale = chartScale(target);
  useEffect(() => {
    const { scaled: psf } = sampling(shape(rx, pupil, scale), width, height);
    const ctx = ref.current!.getContext("2d")!;
    const runs = kernel(psf);
    const zoom = 110 / Math.max(6, psf.a, psf.b);
    const peak = runs.reduce((m, r) => Math.max(m, r.weight), 0);
    ctx.clearRect(0, 0, 256, 256);
    for (const { x, end, y, weight } of runs) {
      ctx.fillStyle = "rgba(160,228,213," + weight / peak + ")";
      ctx.fillRect(
        Math.floor(128 + (x - 0.5) * zoom),
        Math.floor(128 + (y - 0.5) * zoom),
        Math.ceil((end - x + 1) * zoom),
        Math.ceil(zoom),
      );
    }
  }, [rx, pupil, scale]);
  return (
    <div className="flex flex-wrap items-center gap-4">
      <canvas
        className="size-32 rounded-lg bg-bg"
        width="256"
        height="256"
        ref={ref}
        aria-label="Point spread function"
      />
      <div>
        <h2>Point spread function</h2>
        <p className="text-sm text-muted">Enlarged kernel · fitted to frame</p>
      </div>
    </div>
  );
}
