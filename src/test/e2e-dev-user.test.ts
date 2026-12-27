// @vitest-environment node
// Traceability: e2e-dev-user-setup
// REQ 1.1 -> it('reuses the existing property without creating one')
// REQ 1.1 -> it('creates a property when the user has none')
// REQ 1.2 -> it('leaves exactly one property after two consecutive runs')
// REQ 1.3 -> it('throws when listing properties fails')
// REQ 1.3 -> it('throws when creating the property fails')
// REQ 2.1 -> it('returns the value of a set variable')
// REQ 2.2 -> it('throws an error naming the missing variable')
// REQ 2.2 -> it('treats a blank variable as missing')

import { afterEach, describe, expect, it, vi } from "vitest";
import { ensureDevProperty, requireEnv, type DevUserRequest } from "../../e2e/helpers/dev-user";

const BASE = "http://localhost:3000";

function response(status: number, body: unknown) {
  return {
    ok: () => status >= 200 && status < 300,
    status: () => status,
    text: async () => JSON.stringify(body),
    json: async () => body,
  };
}

function fakeApi(initial: { id: string }[] = []) {
  const properties = [...initial];
  const request = {
    get: vi.fn(async () => response(200, [...properties])),
    post: vi.fn(async () => {
      const created = { id: `property-${properties.length + 1}` };
      properties.push(created);
      return response(201, created);
    }),
  } satisfies DevUserRequest;
  return { properties, request };
}

describe("E2E dev user setup", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("good cases", () => {
    it("reuses the existing property without creating one", async () => {
      const { request } = fakeApi([{ id: "existing" }]);

      await expect(ensureDevProperty(request, BASE)).resolves.toBe("existing");
      expect(request.post).not.toHaveBeenCalled();
    });

    it("creates a property when the user has none", async () => {
      const { request } = fakeApi();

      await expect(ensureDevProperty(request, BASE)).resolves.toBe("property-1");
      expect(request.post).toHaveBeenCalledTimes(1);
    });

    it("returns the value of a set variable", () => {
      vi.stubEnv("E2E_DEV_EMAIL", "dev@example.com");

      expect(requireEnv("E2E_DEV_EMAIL")).toBe("dev@example.com");
    });
  });

  describe("bad cases", () => {
    it("throws when listing properties fails", async () => {
      const { request } = fakeApi();
      request.get.mockResolvedValueOnce(response(500, []));

      await expect(ensureDevProperty(request, BASE)).rejects.toThrow(/list.*500/i);
      expect(request.post).not.toHaveBeenCalled();
    });

    it("throws when creating the property fails", async () => {
      const { request } = fakeApi();
      request.post.mockResolvedValueOnce(response(500, { id: "" }));

      await expect(ensureDevProperty(request, BASE)).rejects.toThrow(/create.*500/i);
    });

    it("throws an error naming the missing variable", () => {
      vi.stubEnv("E2E_DEV_PASSWORD", undefined);

      expect(() => requireEnv("E2E_DEV_PASSWORD")).toThrow(/E2E_DEV_PASSWORD.*\.env\.example/);
    });
  });

  describe("edge cases", () => {
    it("leaves exactly one property after two consecutive runs", async () => {
      const { properties, request } = fakeApi();

      const first = await ensureDevProperty(request, BASE);
      const second = await ensureDevProperty(request, BASE);

      expect(second).toBe(first);
      expect(properties).toHaveLength(1);
    });

    it("treats a blank variable as missing", () => {
      vi.stubEnv("E2E_DEV_PASSWORD", "  ");

      expect(() => requireEnv("E2E_DEV_PASSWORD")).toThrow(/E2E_DEV_PASSWORD/);
    });
  });
});
