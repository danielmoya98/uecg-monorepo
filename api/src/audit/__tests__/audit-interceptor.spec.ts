import { lastValueFrom, of } from "rxjs";
import { AuditInterceptor } from "../interceptors/audit.interceptor";

describe("AuditInterceptor", () => {
  const payloadOf = async (originalUrl: string) => {
    const emit = jest.fn();
    const interceptor = new (AuditInterceptor as any)(
      { emit },
      { verify: jest.fn() },
    );
    const request = {
      method: "POST",
      originalUrl,
      path: originalUrl,
      url: originalUrl,
      headers: {},
      body: {
        kind: "FAMILY",
        text: "Algo privado",
        subjectId: "m1",
        optionId: "o1",
      },
      user: { userId: "t1" },
    };
    const http = {
      getRequest: () => request,
      getResponse: () => ({ statusCode: 201 }),
    };
    await lastValueFrom(
      interceptor.intercept(
        { switchToHttp: () => http, getType: () => "http" },
        { handle: () => of({}) },
      ),
    );
    return emit.mock.calls[0][1].payload;
  };

  it("no guarda lo que dice una observación de seguimiento", async () => {
    expect(await payloadOf("/api/v1/student-observations/e1")).toEqual({
      kind: "[REDACTED]",
      text: "[REDACTED]",
      subjectId: "m1",
      optionId: "o1",
    });
    expect((await payloadOf("/api/v1/otra/e1")).text).toBe("Algo privado");
  });

  it("no guarda qué se eligió en una encuesta anónima", async () => {
    const payload = await payloadOf("/api/v1/surveys/s1/otra");
    expect(payload.optionId).toBe("[REDACTED]");
  });
});
