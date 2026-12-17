import {
  createSyntheticCmsAdapter,
  SYNTHETIC_CONNECTION_FULL,
  SYNTHETIC_CONNECTION_READ_ONLY,
} from "../../src/domain/fixtures";

type SectionId = "posts" | "categories" | "types";

const SECTIONS: { id: SectionId; en: string; zh: string }[] = [
  { id: "posts", en: "Posts & Pages", zh: "文章與頁面" },
  { id: "categories", en: "Categories", zh: "文章分類" },
  { id: "types", en: "Post Types", zh: "內容模型" },
];

function randomNonce(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const DIGEST = `sha256:${"c".repeat(64)}`;
const syntheticReadOnly = createSyntheticCmsAdapter({ readOnlyScope: true });
const syntheticFull = createSyntheticCmsAdapter({ readOnlyScope: false });
const syntheticDisabled = createSyntheticCmsAdapter({ moduleDisabled: true });

type PreviewScenario =
  | "connected_full"
  | "connected_read_only"
  | "module_disabled"
  | "unconnected"
  | "needs_reauth";

const initialUrl = new URLSearchParams(window.location.search);
const initialSectionRaw = initialUrl.get("section") as SectionId | null;
const initialSection: SectionId = SECTIONS.some((s) => s.id === initialSectionRaw)
  ? (initialSectionRaw as SectionId)
  : "posts";

const state = {
  nonce: randomNonce(),
  generation: 1,
  section: initialSection,
  canvas: false,
  scenario: "connected_full" as PreviewScenario,
  theme: (initialUrl.get("theme") === "dark" ? "dark" : "light") as "dark" | "light",
  locale: (initialUrl.get("locale") === "zh-TW" ? "zh-TW" : "en") as "en" | "zh-TW",
  port: null as MessagePort | null,
  ready: false,
};

const frame = document.getElementById("cms-frame") as HTMLIFrameElement;
const frameWrap = document.getElementById("pv-frame-wrap")!;
const tabsEl = document.getElementById("pv-tabs")!;
const statusEl = document.getElementById("pv-status")!;
const selScenario = document.getElementById("sel-scenario") as HTMLSelectElement;
const btnSurface = document.getElementById("btn-surface") as HTMLButtonElement;
const btnTheme = document.getElementById("btn-theme") as HTMLButtonElement;
const btnLocale = document.getElementById("btn-locale") as HTMLButtonElement;

function activeActions(): string[] {
  return ["mcp.connections.list", "mcp.connect", "mcp.call", "mcp.write", "screen.route.patch"];
}

function scenarioConnections() {
  if (state.scenario === "unconnected") return [];
  if (state.scenario === "needs_reauth") {
    return [{ ...SYNTHETIC_CONNECTION_FULL, status: "auth_expired" }];
  }
  if (state.scenario === "connected_full" || state.scenario === "module_disabled") {
    return [SYNTHETIC_CONNECTION_FULL];
  }
  return [SYNTHETIC_CONNECTION_READ_ONLY];
}

function renderChrome(): void {
  document.documentElement.setAttribute("data-theme", state.theme);
  frameWrap.classList.toggle("is-canvas", state.canvas);
  selScenario.value = state.scenario;
  btnSurface.textContent = state.canvas ? "Surface: Chat Canvas" : "Surface: Full App";
  btnSurface.setAttribute("aria-pressed", String(state.canvas));
  btnTheme.textContent = state.theme === "light" ? "Theme: Light" : "Theme: Dark";
  btnTheme.setAttribute("aria-pressed", String(state.theme === "light"));
  btnLocale.textContent = state.locale === "zh-TW" ? "Locale: zh-TW" : "Locale: EN";
  btnLocale.setAttribute("aria-pressed", String(state.locale === "zh-TW"));
  statusEl.textContent = `${state.ready ? "ready" : "connecting"} · ${state.scenario}`;

  tabsEl.innerHTML = "";
  for (const sec of SECTIONS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pv-tab";
    btn.textContent = state.locale === "zh-TW" ? sec.zh : sec.en;
    btn.setAttribute("aria-selected", String(state.section === sec.id));
    btn.addEventListener("click", () => {
      state.section = sec.id;
      pushScreen();
      renderChrome();
    });
    tabsEl.appendChild(btn);
  }
}

function pushScreen(): void {
  if (!state.port) return;
  state.port.postMessage({
    v: 2,
    op: "screen",
    tag: "cms",
    install_id: "install_cms_preview",
    context_id: "default",
    digest: DIGEST,
    installation: {
      install_id: "install_cms_preview",
      name: "cms",
      title: "CMS & Blog",
      version: "0.1.0",
      digest: DIGEST,
      summary: "Synthetic CMS & Blog host preview.",
    },
    contexts: SECTIONS.map((s) => ({ id: s.id, label: state.locale === "zh-TW" ? s.zh : s.en })),
    actions: activeActions(),
    presentation_locale: state.locale,
    route: {
      section: state.section,
      view: "list",
      record_id: null,
      segment_id: null,
      params: {},
    },
  });
}

function pushSurface(): void {
  if (!state.port) return;
  state.port.postMessage(
    state.canvas
      ? { v: 1, op: "surface", role: "canvas", modal: false, readOnly: true }
      : { v: 1, op: "surface", role: "primary", modal: false },
  );
}

function okReply(id: string, data: unknown): void {
  state.port?.postMessage({ v: 2, op: "reply", id, ok: true, data });
}

function failReply(id: string, code: string, text: string): void {
  state.port?.postMessage({ v: 2, op: "reply", id, ok: false, refusal: { code, text } });
}

async function handleCall(id: string, verb: string, args: Record<string, unknown>): Promise<void> {
  if (verb === "screen.route.patch") {
    if (typeof args.section === "string" && SECTIONS.some((s) => s.id === args.section)) {
      state.section = args.section as SectionId;
    }
    okReply(id, {});
    pushScreen();
    renderChrome();
    return;
  }

  if (verb === "mcp.connections.list") {
    okReply(id, { connections: scenarioConnections() });
    return;
  }

  if (verb === "mcp.connect") {
    state.scenario = "connected_full";
    okReply(id, { started: false, connected: true, connection_id: SYNTHETIC_CONNECTION_FULL.id });
    renderChrome();
    return;
  }

  if (verb === "mcp.call" || verb === "mcp.write") {
    const outerArgs = (args.arguments ?? {}) as Record<string, unknown>;
    const toolName = String(outerArgs.toolName ?? args.tool_name ?? "");
    const toolArgs = (outerArgs.arguments ?? outerArgs) as Record<string, unknown>;
    const runner =
      state.scenario === "module_disabled"
        ? syntheticDisabled
        : state.scenario === "connected_full"
          ? syntheticFull
          : syntheticReadOnly;
    const result = runner.callTool(toolName, toolArgs);
    okReply(id, { ok: !result.is_error, result });
    return;
  }

  failReply(id, "forbidden", `Operation ${verb} is unavailable`);
}

window.addEventListener("message", (ev) => {
  if (ev.origin !== window.location.origin || ev.source !== frame.contentWindow) return;
  const msg = ev.data;
  if (
    !msg ||
    typeof msg !== "object" ||
    msg.v !== 1 ||
    msg.op !== "init" ||
    msg.tag !== "cms" ||
    msg.bridge_nonce !== state.nonce ||
    msg.generation !== state.generation
  ) {
    return;
  }
  const port = ev.ports[0];
  if (!port) return;
  state.port?.close();
  state.port = port;
  state.ready = false;

  port.onmessage = (portEv) => {
    const packet = portEv.data;
    if (!packet || typeof packet !== "object") return;
    if (packet.op === "ready") {
      state.ready = true;
      pushScreen();
      pushSurface();
      renderChrome();
      return;
    }
    if (packet.v === 2 && packet.op === "call" && typeof packet.id === "string") {
      void handleCall(
        packet.id,
        String(packet.verb ?? ""),
        (packet.args ?? {}) as Record<string, unknown>,
      );
    }
  };
  port.start();
});

function mountFrame(): void {
  state.nonce = randomNonce();
  state.generation += 1;
  state.ready = false;
  const qs = new URLSearchParams({
    nonce: state.nonce,
    gen: String(state.generation),
    origin: window.location.origin,
    theme: state.theme,
  });
  frame.src = `/dev/preview/frame.html?${qs.toString()}`;
  renderChrome();
}

selScenario.addEventListener("change", () => {
  state.scenario = selScenario.value as PreviewScenario;
  mountFrame();
});
btnSurface.addEventListener("click", () => {
  state.canvas = !state.canvas;
  pushSurface();
  renderChrome();
});
btnTheme.addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  frame.contentWindow?.postMessage(
    { type: "preview-theme", theme: state.theme },
    window.location.origin,
  );
  renderChrome();
});
btnLocale.addEventListener("click", () => {
  state.locale = state.locale === "en" ? "zh-TW" : "en";
  pushScreen();
  renderChrome();
});

mountFrame();
