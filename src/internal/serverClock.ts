import type { AxiosResponse } from 'axios';

const MAX_RTT_MS = 10_000;
const SAMPLE_TTL_MS = 10 * 60 * 1000;

interface ClockSample {
  offsetMs: number;
  rttMs: number;
  takenAt: number;
}

/**
 * Estimates `server - device` clock offset from HTTP `Date` headers (the server
 * must expose `Date` through CORS). Measured against the request midpoint so
 * the round trip does not bias it; a slow round trip is ignored, and a sample
 * only replaces the current one when it is tighter, the old one is stale, or
 * the two disagree beyond their error bars (the device clock was changed).
 */
export class ServerClock {
  private sample: ClockSample | null = null;

  record(response: AxiosResponse, startedAt: number | undefined): void {
    if (startedAt === undefined) return;
    const header: unknown = response.headers?.['date'];
    if (typeof header !== 'string') return;
    const serverMs = Date.parse(header);
    if (Number.isNaN(serverMs)) return;
    const receivedAt = Date.now();
    const rttMs = receivedAt - startedAt;
    if (rttMs < 0 || rttMs > MAX_RTT_MS) return;
    // `Date` truncates to the second; +500 ms is the expected true value.
    const offsetMs = serverMs + 500 - (startedAt + rttMs / 2);
    const prev = this.sample;
    if (
      !prev ||
      receivedAt - prev.takenAt > SAMPLE_TTL_MS ||
      Math.abs(offsetMs - prev.offsetMs) > (rttMs + prev.rttMs) / 2 + 1_000 ||
      rttMs <= prev.rttMs
    ) {
      this.sample = { offsetMs, rttMs, takenAt: receivedAt };
    }
  }

  get offset(): number {
    return this.sample?.offsetMs ?? 0;
  }
}
