import fs from "fs";
import nock from "nock";
import path from "path";
import { Probot, ProbotOctokit } from "probot";
import { fileURLToPath } from "url";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import myProbotApp from "../src/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const privateKey = fs.readFileSync(
  path.join(__dirname, "fixtures/mock-cert.pem"),
  "utf-8",
);

describe("Org label creation app", () => {
  let probot: Probot;

  const installationPayload = {
    action: "created",
    installation: {
      id: 2,
      account: { login: "my-org" },
    },
  };

  beforeEach(() => {
    nock.disableNetConnect();
    probot = new Probot({
      appId: 123,
      privateKey,
      Octokit: ProbotOctokit.defaults({
        retry: { enabled: false },
        throttle: { enabled: false },
      }),
    });
    probot.load(myProbotApp);
  });

  afterEach(() => {
    nock.cleanAll();
    nock.enableNetConnect();
  });

  test("creates labels for repos that are missing them", async () => {
    const repos = [
      { name: "alpha", owner: { login: "my-org" } },
      { name: "beta", owner: { login: "my-org" } },
    ];

    const scope = nock("https://api.github.com")
      .post("/app/installations/2/access_tokens")
      .reply(200, { token: "test" })
      .get("/orgs/my-org/repos")
      .query(true)
      .reply(200, repos)
      .get("/repos/my-org/alpha/labels")
      .query(true)
      .reply(200, [])
      .post("/repos/my-org/alpha/labels", (body: any) => {
        expect(body).toMatchObject({ name: "alpha", color: "0366d6" });
        return true;
      })
      .reply(201, {})
      .get("/repos/my-org/beta/labels")
      .query(true)
      .reply(200, [])
      .post("/repos/my-org/beta/labels", (body: any) => {
        expect(body).toMatchObject({ name: "beta", color: "0366d6" });
        return true;
      })
      .reply(201, {});

    await probot.receive({ name: "installation", payload: installationPayload as any });

    expect(scope.pendingMocks()).toStrictEqual([]);
  });

  test("skips creating labels that already exist", async () => {
    const repos = [{ name: "gamma", owner: { login: "my-org" } }];

    const scope = nock("https://api.github.com")
      .post("/app/installations/2/access_tokens")
      .reply(200, { token: "test" })
      .get("/orgs/my-org/repos")
      .query(true)
      .reply(200, repos)
      .get("/repos/my-org/gamma/labels")
      .query(true)
      .reply(200, [{ name: "gamma" }]);

    await probot.receive({ name: "installation", payload: installationPayload as any });

    expect(scope.pendingMocks()).toStrictEqual([]);
  });
});
