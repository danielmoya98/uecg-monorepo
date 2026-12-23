import { HealthController } from "../health.controller";

const make = (db: () => Promise<unknown>, ping: () => Promise<unknown>) =>
  new HealthController(
    { $queryRaw: jest.fn(db) } as any,
    { client: Promise.resolve({ ping }) } as any,
  );
const ok = () => Promise.resolve(1);
const down = () => Promise.reject(new Error("caído"));

describe("HealthController", () => {
  it("todo responde", async () => {
    await expect(make(ok, ok).check()).resolves.toEqual({
      status: "UP",
      database: "UP",
      redis: "UP",
    });
  });

  it("sin Redis el sistema sigue, degradado", async () => {
    await expect(make(ok, down).check()).resolves.toMatchObject({
      status: "DEGRADED",
      redis: "DOWN",
    });
  });

  it("sin base de datos responde 503", async () => {
    await expect(make(down, ok).check()).rejects.toMatchObject({ status: 503 });
  });

  it("no espera para siempre a un servicio colgado", async () => {
    jest.useFakeTimers();
    const result = make(ok, () => new Promise(() => undefined)).check();
    await jest.advanceTimersByTimeAsync(3000);
    await expect(result).resolves.toMatchObject({ redis: "DOWN" });
    jest.useRealTimers();
  });
});
