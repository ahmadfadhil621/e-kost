interface DevUserResponse {
  ok(): boolean;
  status(): number;
  text(): Promise<string>;
  json(): Promise<unknown>;
}

/** The part of Playwright's APIRequestContext used here, so Vitest can pass a fake. */
export interface DevUserRequest {
  get(url: string): Promise<DevUserResponse>;
  post(url: string, options: { data: Record<string, string> }): Promise<DevUserResponse>;
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) {
    throw new Error(`${name} is not set. E2E setup needs it; see .env.example.`);
  }
  return value;
}

/** Returns the id of the dev user's property, creating one only if there is none. */
export async function ensureDevProperty(request: DevUserRequest, baseURL: string): Promise<string> {
  const url = `${baseURL}/api/properties`;

  const listRes = await request.get(url);
  if (!listRes.ok()) {
    throw new Error(`Could not list dev properties: ${listRes.status()} ${await listRes.text()}`);
  }
  const [existing] = (await listRes.json()) as { id: string }[];
  if (existing) {
    return existing.id;
  }

  const createRes = await request.post(url, {
    data: { name: "Dev E2E Property", address: "1 Dev Street", currency: "IDR" },
  });
  if (!createRes.ok()) {
    throw new Error(`Could not create dev property: ${createRes.status()} ${await createRes.text()}`);
  }
  return ((await createRes.json()) as { id: string }).id;
}
