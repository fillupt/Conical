import { render, type Job } from "./retinal-renderer";
self.onmessage = ({ data }: MessageEvent<Job>) => {
  const frame = render(data);
  self.postMessage(frame, { transfer: [frame.pixels.buffer] });
};
