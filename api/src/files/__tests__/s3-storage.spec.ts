import { createServer, Server } from "http";
import { AddressInfo } from "net";
import { S3Storage } from "../storage/s3-storage";

/** Contra un servidor S3 mínimo en la propia PC: comprueba lo que se envía, sin cuenta en la nube. */
describe("S3Storage", () => {
  const objects = new Map<string, Buffer>();
  const calls: { method: string; url: string; auth: string }[] = [];
  let server: Server;
  let storage: S3Storage;

  beforeAll(async () => {
    server = createServer((req, res) => {
      const url = (req.url ?? "").split("?")[0];
      calls.push({
        method: req.method ?? "",
        url,
        auth: req.headers.authorization ?? "",
      });
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        if (req.method === "PUT") {
          objects.set(url, Buffer.concat(chunks));
          res.end();
        } else if (req.method === "DELETE") {
          objects.delete(url);
          res.writeHead(204).end();
        } else if (objects.has(url)) res.end(objects.get(url));
        else
          res
            .writeHead(404, { "Content-Type": "application/xml" })
            .end("<Error><Code>NoSuchKey</Code></Error>");
      });
    });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    process.env.AWS_ENDPOINT_URL_S3 = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    process.env.AWS_REGION = "us-east-1";
    process.env.AWS_ACCESS_KEY_ID = "prueba";
    process.env.AWS_SECRET_ACCESS_KEY = "prueba";
    storage = new S3Storage("privado");
  });
  afterAll(() => {
    server.closeAllConnections();
    server.close();
    for (const name of [
      "AWS_ENDPOINT_URL_S3",
      "AWS_REGION",
      "AWS_ACCESS_KEY_ID",
      "AWS_SECRET_ACCESS_KEY",
    ])
      delete process.env[name];
  });

  it("guarda, lee y borra los mismos bytes, con la dirección que acepta Neon", async () => {
    const data = Buffer.from([0, 255, 1, 2, 3]);
    await storage.put("justification/2026/a", data);
    expect(objects.get("/privado/justification/2026/a")).toEqual(data);
    expect(await storage.get("justification/2026/a")).toEqual(data);
    await storage.remove("justification/2026/a");
    expect(await storage.get("justification/2026/a")).toBeNull();
    expect(calls.every((c) => c.auth.startsWith("AWS4-HMAC-SHA256"))).toBe(
      true,
    );
  });
});
