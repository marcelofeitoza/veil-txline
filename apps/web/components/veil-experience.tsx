"use client";

import type { DemoSessionResponse, MarketResponse } from "@veil/api";
import type { PublicConfig } from "@veil/api/config";
import {
  createNonce,
  bytesToHex,
  derivePositionPda,
  encodeDemoSessionOwnershipProof,
  getCancelMarketInstruction,
  getClaimInstruction,
  getCommitPositionInstruction,
  getFinalizeSettlementInstruction,
  getRefundInstruction,
  getRevealWinnerInstruction,
  hexToBytes,
  ticketToJson,
  type Outcome,
  type TicketJson,
} from "@veil/client";
import { address, type KeyPairSigner } from "@solana/kit";
import { useCallback, useEffect, useMemo, useState } from "react";

import { createSession, fetchMarket, resolveMarket } from "../lib/api-client";
import { getOrCreateDemoIdentity } from "../lib/demo-identity";
import { sendBrowserInstructions } from "../lib/solana-browser";
import { downloadTicket, saveTicket } from "../lib/ticket-store";
import { primaryAction } from "../lib/view-model";

function short(value: string, edge = 5): string {
  return value.length <= edge * 2 + 1
    ? value
    : `${value.slice(0, edge)}…${value.slice(-edge)}`;
}

function explorerAddress(
  value: string,
  cluster: PublicConfig["explorerCluster"],
): string | undefined {
  return cluster === null
    ? undefined
    : `https://explorer.solana.com/address/${value}?cluster=${cluster}`;
}

function explorerTransaction(
  value: string,
  cluster: PublicConfig["explorerCluster"],
): string | undefined {
  return cluster === null
    ? undefined
    : `https://explorer.solana.com/tx/${value}?cluster=${cluster}`;
}

function sol(lamports: string): string {
  return `${(Number(BigInt(lamports)) / 1_000_000_000).toFixed(3)} SOL`;
}

function remaining(deadline: string, now: number): string {
  const seconds = Number(BigInt(deadline)) - now;
  if (seconds <= 0) return "ready now";
  const minutes = Math.floor(seconds / 60);
  return minutes > 0
    ? `${String(minutes)}m ${String(seconds % 60)}s`
    : `${String(seconds)}s`;
}

export function VeilExperience({ config }: Readonly<{ config: PublicConfig }>) {
  const isSurfpool = config.network === "surfpool-local";
  const [identity, setIdentity] = useState<KeyPairSigner>();
  const [session, setSession] = useState<DemoSessionResponse>();
  const [ticket, setTicket] = useState<TicketJson>();
  const [position, setPosition] = useState<string>();
  const [market, setMarket] = useState<MarketResponse>();
  const [outcome, setOutcome] = useState<Outcome>(1);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(
    "A fresh throwaway identity stays inside this browser.",
  );
  const [error, setError] = useState<string>();
  const [signatures, setSignatures] = useState<readonly string[]>([]);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1_000));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Math.floor(Date.now() / 1_000));
    }, 1_000);
    void getOrCreateDemoIdentity()
      .then((nextIdentity) => {
        setIdentity(nextIdentity);
      })
      .catch(() => {
        setError("This browser could not create its local demo identity.");
      });
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  const refresh = useCallback(async () => {
    if (session === undefined) return;
    const result = await fetchMarket(session.market, position);
    setMarket(result);
  }, [position, session]);

  useEffect(() => {
    if (session === undefined) return;
    const timer = window.setInterval(() => {
      void refresh().catch(() => {
        // A later poll retries transient read failures.
      });
    }, 4_000);
    return () => {
      window.clearInterval(timer);
    };
  }, [refresh, session]);

  const run = useCallback(
    async (message: string, task: () => Promise<void>) => {
      setBusy(true);
      setError(undefined);
      setNotice(message);
      try {
        await task();
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "The action could not be completed.",
        );
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const start = () =>
    run(
      `Creating an isolated replay market on ${config.networkLabel.toLowerCase()}…`,
      async () => {
        if (identity === undefined)
          throw new Error("The local demo identity is not ready yet.");
        if (!config.demo.enabled)
          throw new Error(
            "The demo keeper is not configured for this environment.",
          );
        let requestId = sessionStorage.getItem("veil-demo-request-id");
        if (!requestId) {
          requestId = crypto.randomUUID();
          sessionStorage.setItem("veil-demo-request-id", requestId);
        }
        const [signedMessage] = await identity.signMessages([
          {
            content: encodeDemoSessionOwnershipProof(
              identity.address,
              requestId,
            ),
            signatures: {},
          },
        ]);
        const ownershipSignature = signedMessage?.[identity.address];
        if (ownershipSignature === undefined) {
          throw new Error("The local demo identity could not prove ownership.");
        }
        const created = await createSession(
          identity.address,
          requestId,
          bytesToHex(ownershipSignature),
        );
        setSession(created);
        setMarket(await fetchMarket(created.market));
        setNotice(
          "Replay market ready. Your pick and nonce have not left this browser.",
        );
      },
    );

  const seal = () =>
    run(
      "Sealing the choice locally, then committing only its SHA-256 digest…",
      async () => {
        if (identity === undefined || session === undefined)
          throw new Error("Start a demo first.");
        const nonce = createNonce();
        const fields = {
          market: address(session.market),
          outcome,
          fixedStake: BigInt(session.fixedStakeLamports),
          recipient: identity.address,
          funder: identity.address,
          nonce,
        } as const;
        const nextTicket = await ticketToJson(fields);
        const commitment = hexToBytes(nextTicket.commitment, 32);
        const [nextPosition] = await derivePositionPda(
          fields.market,
          identity.address,
          commitment,
        );
        await saveTicket(nextTicket);
        const signature = await sendBrowserInstructions({
          rpcUrl: config.publicRpcUrl,
          signer: identity,
          instructions: [
            getCommitPositionInstruction({
              funder: identity.address,
              market: fields.market,
              vault: address(session.vault),
              position: nextPosition,
              commitment,
            }),
          ],
        });
        setTicket(nextTicket);
        setPosition(nextPosition);
        setSignatures((current) => [...current, signature]);
        setMarket(await fetchMarket(session.market, nextPosition));
        setNotice(
          "Commit confirmed. The position contains no choice or nonce.",
        );
      },
    );

  const resolve = () =>
    run(
      isSurfpool
        ? "Fetching the synthetic TxLINE-shaped fixture and exercising the ABI-stub CPI…"
        : "Fetching the allowlisted final TxLINE proof on the server and validating it by CPI…",
      async () => {
        if (session === undefined) throw new Error("Start a demo first.");
        const result = await resolveMarket(session.market);
        const resolveSignature = result.resolveSignature;
        if (resolveSignature !== null)
          setSignatures((current) => [...current, resolveSignature]);
        // The resolve response is market-scoped and intentionally has no
        // participant position. Refresh it immediately so a winning local
        // ticket can enter the short reveal window without waiting for the
        // background poll. Keep the resolve receipt, including its signature.
        const refreshed = await fetchMarket(session.market, position);
        setMarket({
          ...refreshed,
          ...(result.result.receipt === undefined
            ? {}
            : { receipt: result.result.receipt }),
        });
        setNotice(
          isSurfpool
            ? "The local ABI stub accepted the synthetic fixture. This does not prove a real TxLINE Merkle path."
            : "TxLINE validation succeeded. The winning outcome now comes from proof-bound scores.",
        );
      },
    );

  const reveal = () =>
    run("Opening the winning ticket on chain…", async () => {
      if (
        identity === undefined ||
        session === undefined ||
        ticket === undefined ||
        position === undefined
      ) {
        throw new Error("The local ticket is unavailable.");
      }
      const signature = await sendBrowserInstructions({
        rpcUrl: config.publicRpcUrl,
        signer: identity,
        instructions: [
          getRevealWinnerInstruction({
            recipient: identity.address,
            market: address(session.market),
            position: address(position),
            outcome: ticket.outcome,
            nonce: hexToBytes(ticket.nonce, 32),
          }),
        ],
      });
      setSignatures((current) => [...current, signature]);
      await refresh();
      setNotice(
        "Winning ticket revealed. Its choice and nonce are public from this point onward.",
      );
    });

  const finalize = () =>
    run(
      "Finalizing equal-share settlement and starting the full claim window…",
      async () => {
        if (identity === undefined || session === undefined)
          throw new Error("Start a demo first.");
        const signature = await sendBrowserInstructions({
          rpcUrl: config.publicRpcUrl,
          signer: identity,
          instructions: [
            getFinalizeSettlementInstruction(address(session.market)),
          ],
        });
        setSignatures((current) => [...current, signature]);
        await refresh();
        setNotice(
          "Settlement finalized. A fresh claim/refund window has started.",
        );
      },
    );

  const claim = () =>
    run("Claiming the deterministic equal-share payout…", async () => {
      if (
        identity === undefined ||
        session === undefined ||
        position === undefined
      ) {
        throw new Error("The position is unavailable.");
      }
      const signature = await sendBrowserInstructions({
        rpcUrl: config.publicRpcUrl,
        signer: identity,
        instructions: [
          getClaimInstruction({
            recipient: identity.address,
            market: address(session.market),
            vault: address(session.vault),
            position: address(position),
          }),
        ],
      });
      setSignatures((current) => [...current, signature]);
      await refresh();
      setNotice(`Claim confirmed on ${config.networkLabel.toLowerCase()}.`);
    });

  const refund = () =>
    run(
      "Refunding the fixed stake without opening the prediction…",
      async () => {
        if (
          identity === undefined ||
          session === undefined ||
          position === undefined
        ) {
          throw new Error("The position is unavailable.");
        }
        const signature = await sendBrowserInstructions({
          rpcUrl: config.publicRpcUrl,
          signer: identity,
          instructions: [
            getRefundInstruction({
              funder: identity.address,
              market: address(session.market),
              vault: address(session.vault),
              position: address(position),
            }),
          ],
        });
        setSignatures((current) => [...current, signature]);
        await refresh();
        setNotice("Refund confirmed. The ticket stayed unopened.");
      },
    );

  const cancel = () =>
    run("Opening refunds for the unresolved timed-out market…", async () => {
      if (identity === undefined || session === undefined)
        throw new Error("Start a demo first.");
      const signature = await sendBrowserInstructions({
        rpcUrl: config.publicRpcUrl,
        signer: identity,
        instructions: [getCancelMarketInstruction(address(session.market))],
      });
      setSignatures((current) => [...current, signature]);
      await refresh();
      setNotice(
        "Market cancelled permissionlessly. Fixed-stake refunds are open.",
      );
    });

  const action = useMemo(() => {
    if (market === undefined) return undefined;
    return primaryAction({
      market: market.market,
      ...(market.position === undefined ? {} : { position: market.position }),
      ...(ticket === undefined ? {} : { ticketOutcome: ticket.outcome }),
      now: BigInt(now),
    });
  }, [market, now, ticket]);

  const actionButton = (() => {
    if (session === undefined) {
      return (
        <button
          className="primary-button"
          disabled={busy || identity === undefined || !config.demo.enabled}
          onClick={() => {
            void start();
          }}
        >
          {config.demo.enabled ? "Start private replay" : "Demo setup pending"}
        </button>
      );
    }
    if (action === "commit")
      return (
        <button
          className="primary-button"
          disabled={busy}
          onClick={() => {
            void seal();
          }}
        >
          Seal & commit
        </button>
      );
    if (action === "resolve")
      return (
        <button
          className="primary-button"
          disabled={busy}
          onClick={() => {
            void resolve();
          }}
        >
          {isSurfpool ? "Exercise ABI stub" : "Validate final proof"}
        </button>
      );
    if (action === "cancel")
      return (
        <button
          className="primary-button"
          disabled={busy}
          onClick={() => {
            void cancel();
          }}
        >
          Open refunds
        </button>
      );
    if (action === "reveal")
      return (
        <button
          className="primary-button"
          disabled={busy}
          onClick={() => {
            void reveal();
          }}
        >
          Reveal winning ticket
        </button>
      );
    if (action === "finalize")
      return (
        <button
          className="primary-button"
          disabled={busy}
          onClick={() => {
            void finalize();
          }}
        >
          Finalize settlement
        </button>
      );
    if (action === "claim")
      return (
        <button
          className="primary-button"
          disabled={busy}
          onClick={() => {
            void claim();
          }}
        >
          Claim payout
        </button>
      );
    if (action === "refund")
      return (
        <button
          className="primary-button"
          disabled={busy}
          onClick={() => {
            void refund();
          }}
        >
          Refund unopened ticket
        </button>
      );
    return (
      <button className="primary-button" disabled>
        {action === "complete" ? "Flow complete" : "Waiting for next phase"}
      </button>
    );
  })();

  const countdown =
    market === undefined
      ? "not started"
      : market.market.status === "open"
        ? remaining(market.market.commitDeadline, now)
        : market.market.status === "reveal"
          ? remaining(market.market.revealDeadline, now)
          : market.market.settlementDeadline !== "0"
            ? remaining(market.market.settlementDeadline, now)
            : "not started";

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Veil home">
          <span>V</span> VEIL
        </a>
        <div className="network">
          <i /> {config.networkLabel} ·{" "}
          {isSurfpool ? "TXLINE ABI STUB" : "TXLINE"}
        </div>
        {config.explorerCluster === null ? (
          <span className="program-link">
            PROGRAM {short(config.programAddress, 4)}
          </span>
        ) : (
          <a
            className="program-link"
            href={explorerAddress(
              config.programAddress,
              config.explorerCluster,
            )}
            target="_blank"
            rel="noreferrer"
          >
            PROGRAM {short(config.programAddress, 4)} ↗
          </a>
        )}
      </header>

      <section className="hero" id="top">
        <div className="eyebrow">
          PRIVATE PREDICTION POOLS · SETTLED BY TXLINE
        </div>
        <h1>
          Pick with friends.
          <br />
          <em>Not the crowd.</em>
        </h1>
        <p className="hero-copy">
          {isSurfpool
            ? "Veil is built for fan groups to lock match picks before kickoff so nobody can copy the crowd. This local mode exercises the complete settlement flow against a synthetic ABI fixture."
            : "Veil is built for fan groups to lock match picks before kickoff so nobody can copy the crowd. TxLINE proves the final score, Solana settles the pool, and losing tickets can stay sealed."}
        </p>
        <a className="hero-action" href="#demo">
          {isSurfpool ? "TRY THE LOCAL REPLAY" : "TRY THE DEVNET REPLAY"}
          <span aria-hidden="true">↓</span>
        </a>
        <p className="hero-proof-note">VERIFIED SEPARATE DEVNET POOLED RUN</p>
        <div className="hero-metrics">
          <div>
            <strong>2 PLAYERS</strong>
            <span>independent sealed picks</span>
          </div>
          <div>
            <strong>0.02 TEST SOL</strong>
            <span>winner claimed both stakes</span>
          </div>
          <div>
            <strong>1 UNOPENED</strong>
            <span>losing ticket stayed sealed</span>
          </div>
        </div>
      </section>

      <section className="disclosure">
        <div className="disclosure-number">01</div>
        <div>
          <h2>Your choice is sealed, not your wallet.</h2>
          <p>
            Before reveal, Solana records your address, fixed test stake,
            timing, market, and a SHA-256 commitment—but not your choice or
            nonce. A winning reveal publishes both. A losing ticket can remain
            unopened forever.
          </p>
        </div>
      </section>

      <section className="experience-grid" id="demo">
        <article className="match-panel">
          <div className="panel-kicker">
            <span>
              {isSurfpool ? "SYNTHETIC SURFPOOL REPLAY" : "HISTORICAL REPLAY"}
            </span>
            <span>FIXTURE {config.demo.fixtureId ?? "—"}</span>
          </div>
          <h2>{config.demo.question}</h2>
          <div className="versus">
            <div>
              <small>PARTICIPANT 1</small>
              <strong>{config.demo.participant1}</strong>
            </div>
            <b>VS</b>
            <div className="right">
              <small>PARTICIPANT 2</small>
              <strong>{config.demo.participant2}</strong>
            </div>
          </div>

          {session === undefined ? (
            <div className="pick-zone muted-zone">
              <span className="step-label">PRIVATE REPLAY</span>
              <p>
                The server creates one isolated market and funds a throwaway
                test identity. No wallet extension or purchase required.
              </p>
            </div>
          ) : market?.market.status === "open" && position === undefined ? (
            <div className="pick-zone">
              <span className="step-label">CHOOSE LOCALLY</span>
              <div className="choice-grid">
                <button
                  className={outcome === 1 ? "choice active" : "choice"}
                  onClick={() => {
                    setOutcome(1);
                  }}
                >
                  <small>YES</small>
                  <strong>{config.demo.participant1}</strong>
                  <span>scores strictly more</span>
                </button>
                <button
                  className={outcome === 0 ? "choice active" : "choice"}
                  onClick={() => {
                    setOutcome(0);
                  }}
                >
                  <small>NO</small>
                  <strong>{config.demo.participant1}</strong>
                  <span>does not score more · draw included</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="pick-zone sealed-zone">
              <span className="seal-icon">◈</span>
              <div>
                <span className="step-label">
                  {ticket ? "TICKET SEALED" : "MARKET READY"}
                </span>
                <p>
                  {ticket
                    ? `Commitment ${short(ticket.commitment, 8)}`
                    : "Waiting for a local ticket."}
                </p>
              </div>
              {ticket && (
                <button
                  className="text-button"
                  onClick={() => {
                    downloadTicket(ticket);
                    setNotice(
                      "Ticket exported. It does not include this browser's non-extractable signing key.",
                    );
                  }}
                >
                  Export ticket
                </button>
              )}
            </div>
          )}

          <div className="action-row">
            {actionButton}
            <div className="stake">
              <small>FIXED TEST STAKE</small>
              <strong>{sol(config.demo.fixedStakeLamports)}</strong>
            </div>
          </div>
          <div className={error ? "notice error" : "notice"}>
            {busy ? <span className="spinner" /> : null}
            {error ?? notice}
          </div>
        </article>

        <aside className="state-panel">
          <div className="state-head">
            <span>ON-CHAIN STATE</span>
            <span className="live-dot">{isSurfpool ? "LOCAL" : "DEVNET"}</span>
          </div>
          <div className="phase-display">
            <small>PHASE</small>
            <strong>
              {market?.market.status.toUpperCase() ?? "NOT STARTED"}
            </strong>
            <span>{countdown}</span>
          </div>
          <ol className="timeline">
            {[
              ["01", "Commit", "choice absent from account state"],
              [
                "02",
                isSurfpool ? "ABI-stub resolve" : "TxLINE resolve",
                isSurfpool
                  ? "synthetic input parsed + CPI return checked"
                  : "fixture + score proof verified by CPI",
              ],
              ["03", "Selective reveal", "only a winning opening is useful"],
              ["04", "Claim / refund", "tracked vault accounting"],
            ].map(([number, title, copy], index) => (
              <li
                className={
                  market &&
                  index <=
                    ["open", "reveal", "claims", "refunds", "closed"].indexOf(
                      market.market.status,
                    )
                    ? "active"
                    : ""
                }
                key={number}
              >
                <b>{number}</b>
                <div>
                  <strong>{title}</strong>
                  <span>{copy}</span>
                </div>
              </li>
            ))}
          </ol>
          <dl className="identity-block">
            <div>
              <dt>LOCAL IDENTITY</dt>
              <dd>{identity ? short(identity.address) : "creating…"}</dd>
            </div>
            <div>
              <dt>MARKET</dt>
              <dd>
                {session ? (
                  config.explorerCluster === null ? (
                    short(session.market)
                  ) : (
                    <a
                      href={explorerAddress(
                        session.market,
                        config.explorerCluster,
                      )}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {short(session.market)} ↗
                    </a>
                  )
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt>POSITION</dt>
              <dd>
                {position ? (
                  config.explorerCluster === null ? (
                    short(position)
                  ) : (
                    <a
                      href={explorerAddress(position, config.explorerCluster)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {short(position)} ↗
                    </a>
                  )
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </dl>
        </aside>
      </section>

      {market?.receipt && (
        <section className="receipt-section">
          <div className="section-heading">
            <span>02</span>
            <div>
              <small>SETTLEMENT RECEIPT</small>
              <h2>
                {isSurfpool
                  ? "What the synthetic ABI run exercised."
                  : "What the proof says—and what it doesn't."}
              </h2>
            </div>
          </div>
          <div className="receipt-grid">
            <article>
              <div className="receipt-label proven">
                {isSurfpool
                  ? "BOUND BY VEIL + ABI STUB"
                  : "PROOF-BOUND ON CHAIN"}
              </div>
              <div className="scoreline">
                <strong>{market.receipt.proofBoundOnChain.score0}</strong>
                <span>FINAL</span>
                <strong>{market.receipt.proofBoundOnChain.score1}</strong>
              </div>
              <dl>
                <div>
                  <dt>Fixture</dt>
                  <dd>{market.receipt.proofBoundOnChain.fixtureId}</dd>
                </div>
                <div>
                  <dt>Keys / period</dt>
                  <dd>1 + 2 / 100</dd>
                </div>
                <div>
                  <dt>Daily root</dt>
                  <dd>{short(market.receipt.proofBoundOnChain.dailyRoot)}</dd>
                </div>
              </dl>
            </article>
            <article>
              <div className="receipt-label selected">
                {isSurfpool
                  ? "SYNTHETIC FIXTURE METADATA"
                  : "SELECTED BY TXLINE API"}
              </div>
              <dl>
                <div>
                  <dt>
                    {isSurfpool ? "Fixture sequence" : "Reported sequence"}
                  </dt>
                  <dd>{market.receipt.apiSelectedMetadata.sequence}</dd>
                </div>
                <div>
                  <dt>Action</dt>
                  <dd>game_finalised</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>100</dd>
                </div>
              </dl>
              <p>
                {isSurfpool
                  ? "Local-only invented metadata. The strict stub checks the V2 envelope, strategy, score delta, CPI target, and return bytes, but it does not verify a Merkle path."
                  : market.receipt.limitation}
              </p>
            </article>
          </div>
        </section>
      )}

      <section className="architecture-section">
        <div className="section-heading">
          <span>03</span>
          <div>
            <small>THE PRIVACY BOUNDARY</small>
            <h2>Small surface. Explicit guarantees.</h2>
          </div>
        </div>
        <div className="architecture-row">
          <div>
            <b>BROWSER</b>
            <strong>choice + nonce</strong>
            <span>generated and stored locally</span>
          </div>
          <i>→</i>
          <div>
            <b>SOLANA</b>
            <strong>commitment + stake</strong>
            <span>public address and timing</span>
          </div>
          <i>→</i>
          <div>
            <b>{isSurfpool ? "TXLINE ABI" : "TXLINE"}</b>
            <strong>
              {isSurfpool ? "synthetic score fixture" : "final score proof"}
            </strong>
            <span>
              {isSurfpool
                ? "strict local CPI double"
                : "server fetch, on-chain CPI"}
            </span>
          </div>
          <i>→</i>
          <div>
            <b>WINNER</b>
            <strong>selective reveal</strong>
            <span>losing opening remains local</span>
          </div>
        </div>
        <p className="replay-note">
          {isSurfpool ? (
            <>
              <b>Synthetic local replay.</b> The teams, fixture, API metadata,
              root byte, and proof-shaped hashes are invented. Surfpool verifies
              Veil&apos;s commitment, parser, CPI, and settlement control
              flow—not TxLINE&apos;s real Merkle validation.
            </>
          ) : (
            <>
              <b>Historical replay.</b> This demo uses a real historical TxLINE
              proof whose result was already knowable. It demonstrates
              Veil&apos;s commitment and proof-settlement path; it is not a live
              prediction-privacy test.
            </>
          )}
        </p>
      </section>

      {signatures.length > 0 && (
        <section className="transactions">
          <span>SESSION TRANSACTIONS</span>
          {signatures.map((signature, index) =>
            config.explorerCluster === null ? (
              <code key={signature}>
                0{index + 1} · {short(signature, 8)}
              </code>
            ) : (
              <a
                href={explorerTransaction(signature, config.explorerCluster)}
                key={signature}
                target="_blank"
                rel="noreferrer"
              >
                0{index + 1} · {short(signature, 8)} ↗
              </a>
            ),
          )}
        </section>
      )}

      <footer>
        <span>VEIL · BUILT FROM SCRATCH FOR TXODDS</span>
        <span>
          PINOCCHIO ONLY · {config.networkLabel} · BUILD {config.buildSha}
        </span>
      </footer>
    </main>
  );
}
