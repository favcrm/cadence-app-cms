import { describe, expect, test } from "bun:test";
import { EN_MESSAGES, ZH_TW_MESSAGES } from "../../src/i18n/messages.ts";

function collectLeafKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v, p));
    } else {
      keys.push(p);
    }
  }
  return keys.sort();
}

describe("CMS translation catalog", () => {
  test("en and zh-TW dictionaries have identical non-empty nested key sets", () => {
    const enKeys = collectLeafKeys(EN_MESSAGES);
    const zhKeys = collectLeafKeys(ZH_TW_MESSAGES);
    expect(enKeys.length).toBeGreaterThan(20);
    expect(zhKeys).toEqual(enKeys);
  });
});
