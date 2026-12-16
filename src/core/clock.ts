import { MAX_FRAME_DT, SIM_DT } from '../config';

export class SimClock {
  accumulator = 0;
  hitstopTimer = 0;
  elapsed = 0;
  simTicks = 0;
  fps = 60;
  private fpsSamples: number[] = [];

  triggerHitstop(duration: number): void {
    if (duration > this.hitstopTimer) this.hitstopTimer = duration;
  }

  step(rawDt: number, onTick: (dt: number) => void, onHitstopFrame?: (dt: number) => void): number {
    const dt = Math.min(Math.max(rawDt, 0), MAX_FRAME_DT);
    if (rawDt > 0.0001) {
      this.fpsSamples.push(1 / rawDt);
      if (this.fpsSamples.length > 30) this.fpsSamples.shift();
      this.fps = Math.round(this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      onHitstopFrame?.(dt);
      return 0;
    }

    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= SIM_DT && steps < 4) {
      onTick(SIM_DT);
      this.accumulator -= SIM_DT;
      this.elapsed += SIM_DT;
      this.simTicks++;
      steps++;
    }
    return this.accumulator / SIM_DT;
  }
}
