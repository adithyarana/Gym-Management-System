import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.ts";

test("health reflects database availability without exposing internal errors", async (t) => {
  let connected = true;
  const server = createApp(async () => {
    if (!connected) throw new Error("private connection details");
  }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const api = `http://127.0.0.1:${address.port}/api`;
  const ready = await fetch(api + "/health");
  assert.equal(ready.status, 200);
  assert.deepEqual(await ready.json(), { status: "ok", database: "connected" });
  connected = false;
  const down = await fetch(api + "/health");
  assert.equal(down.status, 503);
  assert.deepEqual(await down.json(), { status: "degraded", database: "unavailable" });
  assert.equal((await fetch(api + "/missing")).status, 404);
});
