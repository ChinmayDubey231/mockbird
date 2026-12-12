"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useId, useState } from "react";
import { editDistance } from "@/lib/match";
import { Rail } from "./AppChrome";
import { ArrowRightIcon } from "./icons";
import { PlateText } from "./Plates";

/** One of the viewer's own workspaces, as much as the 404 needs. */
export interface LostCandidate {
  key: string;
  name: string;
  endpoints: number;
  expired: boolean;
}

const KEY_RE = /^[a-hj-km-np-z2-9]{6}$/;

/** "1 edit", "2 edits". */
const edits = (n: number) => `${n} ${n === 1 ? "edit" : "edits"}`;

/**
 * The 404 body. The key comes from the address, so it reads the path on the
 * client; the candidates are only the viewer's own workspaces, passed in by the
 * server, so a near miss never reveals someone else's workspace.
 */
export function LostWorkspace({ candidates, origin }: { candidates: LostCandidate[]; origin: string }) {
  const pathname = usePathname() ?? "";
  const asked = /^\/w\/([^/]+)/.exec(pathname)?.[1]?.toLowerCase() ?? null;

  const ranked = asked
    ? candidates
        .map((c) => ({ ...c, distance: editDistance(asked, c.key) }))
        .sort((a, b) => a.distance - b.distance || Number(a.expired) - Number(b.expired))
    : [];
  const best = ranked[0] && ranked[0].distance <= 2 && !ranked[0].expired ? ranked[0] : null;
  const host = origin.replace(/^https?:\/\//, "");

  return (
    <>
      <Rail
        end={
          pathname ? (
            <span className="ds-hide-sm ws-lost-asked">
              You asked for <code>{pathname}</code>
            </span>
          ) : undefined
        }
      >
        <span style={{ fontWeight: 600 }}>404 · Page not found</span>
      </Rail>

      <main id="main" className="ds-shell ws-main">
        <div className="ws-lost-grid">
          <div className="ws-lost">
            <h1>
              <PlateText className="ws-lost-em">Nothing here.</PlateText>
            </h1>
            {asked ? (
              <p>
                No workspace answers to the key <code className="ws-lost-key">{asked}</code>. It may be a typo, a demo
                that expired after 24 hours, a key that was rotated, or a workspace that belongs to someone else.
              </p>
            ) : (
              <p>There&apos;s no page at this address. It may have moved, or the link may have a typo in it.</p>
            )}

            {best && (
              <div className="ws-lost-mean">
                <div>
                  <span className="ds-kicker">Did you mean</span>
                  <div className="ws-lost-mean-name">
                    <strong>{best.name}</strong> <code>/w/{best.key}</code>
                  </div>
                  <span className="ds-muted">
                    {best.distance === 1 ? "One character different" : "Two characters different"} · your workspace ·{" "}
                    {best.endpoints} {best.endpoints === 1 ? "endpoint" : "endpoints"}
                  </span>
                </div>
                <Link href={`/w/${best.key}`} className="ds-btn ds-btn-primary">
                  Open {best.name}
                </Link>
              </div>
            )}

            <OpenByKey />

            <nav className="ws-lost-links" aria-label="Elsewhere">
              <Link href="/w">
                All my workspaces <ArrowRightIcon size={16} />
              </Link>
              <Link href="/">
                The home page <ArrowRightIcon size={16} />
              </Link>
            </nav>
          </div>

          <aside className="ws-lost-side">
            {asked && ranked.length > 0 && (
              <section className="ws-lost-looked" aria-label="How we looked">
                <span className="ds-kicker">How we looked</span>
                <div className="ws-lost-asked-line">
                  <span className="ds-method" data-method="GET">
                    GET
                  </span>
                  <code>/w/{asked}</code>
                </div>
                <ul>
                  {ranked.slice(0, 4).map((c) => (
                    <li key={c.key} data-best={best?.key === c.key || undefined}>
                      <code>{c.key}</code>
                      <span className="ws-lost-looked-name">{c.name}</span>
                      {c.expired ? (
                        <span className="ws-life-chip" data-life="expired">
                          Expired
                        </span>
                      ) : (
                        <span className="ws-lost-dist">
                          {c.distance >= 99 ? "no match" : edits(c.distance)}
                          {best?.key === c.key && " · closest"}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="ds-muted">
                  Checked against your own workspaces by edit distance: the same matching a mock&apos;s 404 uses to
                  suggest the path you meant.
                </p>
              </section>
            )}

            <section className="ws-lost-code">
              <h2>Calling a mock from code?</h2>
              <p>
                Mocks live under <code>/m/</code>. This address, under <code>/w/</code>, is the dashboard, which only
                the workspace&apos;s owner can open.
              </p>
              <code className="ws-lost-curl">
                curl {host}/m/{best?.key ?? (asked && KEY_RE.test(asked) ? asked : "a8f3k2")}/orders
              </code>
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}

/** Six letters and digits, straight to the workspace. */
function OpenByKey() {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const key = value.trim().toLowerCase().replace(/^\/?w\//, "");

  return (
    <form
      className="ws-lost-open"
      onSubmit={(e) => {
        e.preventDefault();
        if (!KEY_RE.test(key)) {
          setError("A key is six letters and digits, like a8f3k2.");
          return;
        }
        router.push(`/w/${key}`);
      }}
    >
      <label htmlFor={id}>Have the right key? Open it directly</label>
      <div className="ws-lost-open-row">
        <input
          id={id}
          className="ds-input"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
          placeholder="/w/a8f3k2…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint`}
        />
        <button type="submit" className="ds-btn ds-btn-secondary">
          Open
        </button>
        <span id={`${id}-hint`} className={error ? "ws-alert" : "ds-muted"} aria-live="polite">
          {error ?? "Six letters and digits"}
        </span>
      </div>
    </form>
  );
}
