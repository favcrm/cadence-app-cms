import { Button, ErrorNotice, Notice } from "@cadence/screen-ui";
import type { ConnectionResolution, PostStatus, VisibilityMode } from "../../domain/types";
import { useLocale } from "./locale";

export type PillTone = "neutral" | "ok" | "warn" | "fail" | "info";

export function StatusPill({ tone = "neutral", label }: { tone?: PillTone; label: string }) {
  return (
    <span className="s-pill" data-tone={tone}>
      {label}
    </span>
  );
}

export function PostStatusPill({ status }: { status: PostStatus }) {
  const { t } = useLocale();
  const labels: Record<PostStatus, string> = {
    draft: t.statusDraft,
    scheduled: t.statusScheduled,
    published: t.statusPublished,
    archived: t.statusArchived,
  };
  const tone: PillTone =
    status === "published"
      ? "ok"
      : status === "scheduled"
        ? "info"
        : status === "archived"
          ? "neutral"
          : "warn";
  return <StatusPill tone={tone} label={labels[status]} />;
}

export function VisibilityPill({ visibility }: { visibility: VisibilityMode }) {
  const { t } = useLocale();
  const labels: Record<VisibilityMode, string> = {
    public: t.visPublic,
    private: t.visPrivate,
    members_only: t.visMembersOnly,
  };
  const tone: PillTone =
    visibility === "public" ? "ok" : visibility === "members_only" ? "info" : "neutral";
  return <StatusPill tone={tone} label={labels[visibility]} />;
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return iso.length >= 10 ? iso.slice(0, 10) : iso;
}

export function ConnectionBanner({
  resolution,
  canConnect,
  busy,
  error,
  onConnect,
  onRetry,
}: {
  resolution: ConnectionResolution;
  canConnect: boolean;
  busy: boolean;
  error: string | null;
  onConnect: (reconnectId?: string | null) => void;
  onRetry: () => void;
}) {
  const { t } = useLocale();

  if (resolution.state === "refused") {
    return (
      <div className="s-connect-card" role="region" aria-label={t.moduleDisabledTitle}>
        <h3>{t.moduleDisabledTitle}</h3>
        <ErrorNotice>{error ?? resolution.message ?? t.moduleDisabledBody}</ErrorNotice>
        <Button variant="secondary" size="sm" disabled={busy} onClick={onRetry}>
          {t.refreshBtn}
        </Button>
      </div>
    );
  }

  if (resolution.state === "ambiguous") {
    return (
      <div className="s-connect-card" role="region" aria-label={t.ambiguousTitle}>
        <h3>{t.ambiguousTitle}</h3>
        <p>{t.ambiguousBody}</p>
        <Button variant="secondary" size="sm" disabled={busy} onClick={onRetry}>
          {t.refreshBtn}
        </Button>
      </div>
    );
  }

  if (resolution.state === "needs_reauth") {
    return (
      <div className="s-connect-card" role="region" aria-label={t.reauthTitle}>
        <h3>{t.reauthTitle}</h3>
        <p>{t.reauthBody}</p>
        {error && <ErrorNotice>{error}</ErrorNotice>}
        {canConnect && (
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() => onConnect(resolution.connection?.id)}
          >
            {busy ? t.connectingBtn : t.reauthBtn}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="s-connect-card" role="region" aria-label={t.connectTitle}>
      <h3>{t.connectTitle}</h3>
      <p>{t.connectBody}</p>
      {error && <ErrorNotice>{error}</ErrorNotice>}
      {canConnect && (
        <Button variant="primary" size="sm" disabled={busy} onClick={() => onConnect(null)}>
          {busy ? t.connectingBtn : t.connectBtn}
        </Button>
      )}
    </div>
  );
}

export function WriteScopeBanner({
  busy,
  onAuthorizeWrite,
}: {
  busy: boolean;
  onAuthorizeWrite: () => void;
}) {
  const { t } = useLocale();
  return (
    <Notice>
      <div className="cms-row-between">
        <span className="cms-note-muted">{t.readOnlyNotice}</span>
        <Button variant="primary" size="sm" disabled={busy} onClick={onAuthorizeWrite}>
          {busy ? t.connectingBtn : t.enableWriteBtn}
        </Button>
      </div>
    </Notice>
  );
}

export function ModuleDisabledCard() {
  const { t } = useLocale();
  return (
    <div className="s-connect-card">
      <h3>{t.moduleDisabledTitle}</h3>
      <p>{t.moduleDisabledBody}</p>
    </div>
  );
}
