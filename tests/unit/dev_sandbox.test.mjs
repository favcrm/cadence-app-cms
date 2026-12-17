import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { packageCmsApp } from "../../scripts/package_app.mjs";
import {
  buildDevSyncCommands,
  classifyDevSyncError,
  parseCliArgs,
} from "../../scripts/dev_sandbox.mjs";

const root = path.resolve(import.meta.dirname, "../..");

describe("CMS dev:sandbox CLI helpers and deterministic packager", () => {
  test("parseCliArgs validates org and install-id cleanly and supports CADENCE_APP_* env defaults", () => {
    expect(parseCliArgs([], {})).toEqual({
      org: "demo-company",
      installId: "install_cms",
      once: false,
      dryRun: false,
    });
    expect(
      parseCliArgs([], {
        CADENCE_APP_SANDBOX_ORG: "demo-company",
        CADENCE_APP_INSTALL_ID: "install_cms_dev",
        CADENCE_APP_ONCE: "1",
        CADENCE_APP_DRY_RUN: "1",
      }),
    ).toEqual({
      org: "demo-company",
      installId: "install_cms_dev",
      once: true,
      dryRun: true,
    });
    expect(() => parseCliArgs(["--org", "INVALID_ORG"], {})).toThrow();
    expect(() => parseCliArgs(["--install-id", "not-an-install-id"], {})).toThrow();
  });

  test("buildDevSyncCommands and classifyDevSyncError surface exact sync payloads", () => {
    const digest = `sha256:${"a".repeat(64)}`;
    const zipSha = `sha256:${"b".repeat(64)}`;
    const cmds = buildDevSyncCommands({
      org: "demo-company",
      installId: "install_cms",
      zipPath: "/tmp/cms.zip",
      artifactId: `art-${"c".repeat(32)}`,
      zipSha256: zipSha,
      expectedDigest: digest,
      bundleDigest: digest,
    });

    expect(cmds.uploadArgs).toContain("private-app-zip");
    expect(cmds.syncPayload.install_id).toBe("install_cms");

    const review = classifyDevSyncError(
      JSON.stringify({ error: { code: "review_required", message: "manifest changed" } }),
      {
        org: "demo-company",
        installId: "install_cms",
        artifactId: `art-${"d".repeat(32)}`,
        zipSha256: zipSha,
        bundleDigest: digest,
      },
    );
    expect(review.code).toBe("review_required");
    expect(review.hint).toContain("private_app_review_request");
  });

  test("packageCmsApp produces bit-identical stored ZIPs across runs", () => {
    const first = packageCmsApp(root, { skipVerify: true });
    const second = packageCmsApp(root, { skipVerify: true });

    expect(first.bundleDigest).toBe(second.bundleDigest);
    expect(first.zipSha256).toBe(second.zipSha256);
    expect(readFileSync(first.zipPath).equals(readFileSync(second.zipPath))).toBe(true);
  });
});
