const fs = require("node:fs");
const { S3Client, DeleteObjectCommand } = require("@aws-sdk/client-s3");

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].replace(/^"(.*)"$/, "$1")])
);

const BASE = "http://localhost:3000";
let cookie = "";
let failures = 0;
const testSlug = `neon-smoke-test-${Date.now()}`;

function check(label, condition, detail = "") {
  if (condition) {
    console.log(`PASS ${label}`);
  } else {
    failures++;
    console.log(`FAIL ${label} ${detail}`);
  }
}

async function call(path, init = {}) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      ...(init.body && !(init.body instanceof FormData)
        ? { "content-type": "application/json" }
        : {}),
      ...(cookie ? { cookie } : {}),
      ...(init.headers || {}),
    },
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  return { status: response.status, data, headers: response.headers };
}

async function signIn() {
  const response = await fetch(`${BASE}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: "probe-flow@example.com",
      password: "ProbePass12345!",
    }),
  });

  check("sign-in", response.status === 200, `status ${response.status}`);
  cookie = response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

async function main() {
  await signIn();

  const session = await call("/api/admin/session");
  check("admin session is allowlisted", session.data?.isAdmin === true, JSON.stringify(session.data));

  const status = await call("/api/admin/status");
  check(
    "admin status reports integrations",
    status.status === 200 &&
      status.data.databaseConfigured === true &&
      status.data.neonAuthConfigured === true &&
      status.data.storageConfigured === true,
    JSON.stringify(status.data)
  );

  const list = await call("/api/admin/stories");
  check("list stories", list.status === 200 && Array.isArray(list.data) && list.data.length >= 4, `status ${list.status}`);

  const create = await call("/api/admin/stories", {
    method: "POST",
    body: JSON.stringify({
      title: "Neon Smoke Test Story",
      slug: testSlug,
      summary: "A temporary story created by the Neon migration smoke test.",
      content: "This story is created by an automated smoke test and deleted immediately afterwards.",
      category: "General News",
      author: "Smoke Test",
      published: true,
      featuredImage: "",
    }),
  });
  check("create story", create.status === 201 && create.data?.id, JSON.stringify(create.data));
  const storyId = create.data?.id;

  const duplicate = await call("/api/admin/stories", {
    method: "POST",
    body: JSON.stringify({
      title: "Neon Smoke Test Story Duplicate",
      slug: testSlug,
      summary: "A duplicate slug should be rejected by the API.",
      content: "Duplicate slug validation must fail before inserting anything.",
      category: "General News",
      author: "Smoke Test",
      published: false,
      featuredImage: "",
    }),
  });
  check("reject duplicate slug", duplicate.status === 409, `status ${duplicate.status}`);

  const single = await call(`/api/admin/stories/${storyId}`);
  check("read story by id", single.status === 200 && single.data?.slug === testSlug, JSON.stringify(single.data));

  const update = await call(`/api/admin/stories/${storyId}`, {
    method: "PUT",
    body: JSON.stringify({
      title: "Neon Smoke Test Story (updated)",
      slug: testSlug,
      summary: "An updated temporary story created by the Neon migration smoke test.",
      content: "This story is created by an automated smoke test and deleted immediately afterwards.",
      category: "General News",
      author: "Smoke Test",
      published: false,
      featuredImage: "",
    }),
  });
  check("update story", update.status === 200, JSON.stringify(update.data));

  const remove = await call(`/api/admin/stories/${storyId}`, { method: "DELETE" });
  check("delete story", remove.status === 200, JSON.stringify(remove.data));

  const missing = await call(`/api/admin/stories/${storyId}`);
  check("deleted story is gone", missing.status === 404, `status ${missing.status}`);

  const programs = await call("/api/admin/programs");
  check("list programs", programs.status === 200 && Array.isArray(programs.data) && programs.data.length >= 5, `status ${programs.status}`);
  const program = programs.data?.[0];

  if (program) {
    const toggle = await call(`/api/admin/programs/${program.id}`, {
      method: "PUT",
      body: JSON.stringify({ active: !program.active }),
    });
    check("toggle program visibility", toggle.status === 200, JSON.stringify(toggle.data));

    const restore = await call(`/api/admin/programs/${program.id}`, {
      method: "PUT",
      body: JSON.stringify({ active: program.active }),
    });
    check("restore program visibility", restore.status === 200, JSON.stringify(restore.data));
  }

  const inquiries = await call("/api/admin/inquiries");
  check("list inquiries", inquiries.status === 200 && Array.isArray(inquiries.data), `status ${inquiries.status}`);

  const donations = await call("/api/admin/donations");
  check("list donations", donations.status === 200 && Array.isArray(donations.data), `status ${donations.status}`);

  const settings = await call("/api/admin/settings");
  check("read settings", settings.status === 200 && settings.data?.id === "general", JSON.stringify(settings.data));
  const original = settings.data;

  const settingsUpdate = await call("/api/admin/settings", {
    method: "PUT",
    body: JSON.stringify({
      paypalMode: "sandbox",
      allowOnlineDonations: false,
      supportedCurrencies: ["CAD", "USD"],
      defaultCurrency: "USD",
    }),
  });
  check(
    "update settings",
    settingsUpdate.status === 200 &&
      settingsUpdate.data?.allowOnlineDonations === false &&
      settingsUpdate.data?.defaultCurrency === "USD",
    JSON.stringify(settingsUpdate.data)
  );

  const settingsRestore = await call("/api/admin/settings", {
    method: "PUT",
    body: JSON.stringify({
      paypalMode: original.paypalMode,
      allowOnlineDonations: original.allowOnlineDonations,
      supportedCurrencies: original.supportedCurrencies,
      defaultCurrency: original.defaultCurrency,
    }),
  });
  check("restore settings", settingsRestore.status === 200, JSON.stringify(settingsRestore.data));

  const seed = await call("/api/admin/seed", {
    method: "POST",
    body: JSON.stringify({ type: "stories" }),
  });
  check("seed refuses to duplicate existing stories", seed.status === 409, `status ${seed.status}`);

  // Object storage round trip
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z1ZkAAAAASUVORK5CYII=",
    "base64"
  );
  const form = new FormData();
  form.append("file", new Blob([png], { type: "image/png" }), "smoke.png");

  const upload = await call("/api/admin/upload", { method: "POST", body: form });
  check("upload image to object storage", upload.status === 200 && upload.data?.url, JSON.stringify(upload.data));

  if (upload.data?.url) {
    const fetchImage = await fetch(upload.data.url);
    check("uploaded image is publicly readable", fetchImage.status === 200, `status ${fetchImage.status}`);

    const client = new S3Client({
      region: env.AWS_REGION || "eu-central-1",
      endpoint: env.AWS_ENDPOINT_URL_S3,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      },
    });

    await client.send(
      new DeleteObjectCommand({
        Bucket: env.NEON_STORAGE_BUCKET || "faith-fountain-media",
        Key: upload.data.key,
      })
    );
    console.log("cleaned uploaded smoke-test image");
  }

  console.log(failures === 0 ? "\nALL ADMIN API CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("Test run failed:", error);
  process.exit(1);
});
