import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createCaller } from "~/server/api/root";
import { db } from "~/server/db";
import {
  games,
  ledgerAccounts,
  ledgerEntries,
  ledgerTransactions,
  pokerTables,
  tournamentRegistrations,
  tournaments,
  tournamentSeries,
  users,
} from "~/server/db/schema";

const PLAYER_ID = "player-onboarding-vitest";
const WINNER_ID = "winner-onboarding-vitest";
const PRIVATE_WINNER_ID = "private-winner-onboarding-vitest";
const DEALER_ID = "dealer-onboarding-vitest";
const TABLE_ID = "table-onboarding-vitest";
const SERIES_ID = "series-onboarding-vitest";
const LEDGER_PREFIX = "vitest-onboarding:";
const USER_IDS = [PLAYER_ID, WINNER_ID, PRIVATE_WINNER_ID, DEALER_ID];

function callerFor(userId: string | null) {
  return createCaller({
    session: userId
      ? {
          user: { id: userId, role: "player" },
          expires: new Date().toISOString(),
        }
      : null,
    db,
  } as any);
}

describe("onboarding and winner's circle", () => {
  const player = callerFor(PLAYER_ID);

  const cleanup = async () => {
    await db
      .delete(ledgerTransactions)
      .where(like(ledgerTransactions.idempotencyKey, `${LEDGER_PREFIX}%`));
    await db
      .delete(ledgerAccounts)
      .where(inArray(ledgerAccounts.userId, USER_IDS));
    await db.delete(pokerTables).where(eq(pokerTables.id, TABLE_ID));
    await db.delete(users).where(inArray(users.id, USER_IDS));
  };

  /** One settled hand of a tournament: who lost how many chips on it. */
  const addHand = async (
    tournamentId: string,
    createdAt: Date,
    losses: Array<[userId: string, amount: number]>,
  ) => {
    const [game] = await db
      .insert(games)
      .values({ tableId: TABLE_ID, tournamentId, createdAt })
      .returning({ id: games.id });
    const [txn] = await db
      .insert(ledgerTransactions)
      .values({
        type: "SETTLE_HAND",
        idempotencyKey: `${LEDGER_PREFIX}${game!.id}`,
        gameId: game!.id,
      })
      .returning({ id: ledgerTransactions.id });
    for (const [userId, amount] of losses) {
      const code = `${LEDGER_PREFIX}${userId}`;
      await db
        .insert(ledgerAccounts)
        .values({ code, kind: "TABLE_USER_ESCROW", userId, tableId: TABLE_ID })
        .onConflictDoNothing();
      const account = await db.query.ledgerAccounts.findFirst({
        where: eq(ledgerAccounts.code, code),
      });
      await db.insert(ledgerEntries).values({
        transactionId: txn!.id,
        accountId: account!.id,
        side: "debit",
        amount,
      });
    }
  };

  const addTournament = async (
    values: Partial<typeof tournaments.$inferInsert>,
  ) => {
    const [row] = await db
      .insert(tournaments)
      .values({ tableId: TABLE_ID, name: "Sunday Game", ...values })
      .returning({ id: tournaments.id });
    return row!.id;
  };

  beforeEach(async () => {
    await cleanup();
    await db.insert(users).values([
      {
        id: PLAYER_ID,
        email: "p-onboarding@vitest.local",
        displayName: "Alex",
      },
      {
        id: WINNER_ID,
        email: "w-onboarding@vitest.local",
        displayName: "Winnie",
        socialMediaConsent: true,
      },
      {
        id: PRIVATE_WINNER_ID,
        email: "pw-onboarding@vitest.local",
        displayName: "Hidden",
        socialMediaConsent: false,
      },
      { id: DEALER_ID, email: "d-onboarding@vitest.local", role: "dealer" },
    ]);
    await db.insert(pokerTables).values({
      id: TABLE_ID,
      name: "Onboarding Table",
      dealerId: DEALER_ID,
      smallBlind: 5,
      bigBlind: 10,
    });
    await db.insert(tournamentSeries).values({
      id: SERIES_ID,
      tableId: TABLE_ID,
      name: "Sunday Game",
      dayOfWeek: 0,
      startTime: "18:00",
    });
  });

  afterAll(cleanup);

  it("starts with nothing done for a new player", async () => {
    await expect(player.user.getOnboarding()).resolves.toEqual({
      hasPlayed: false,
    });
  });

  it("counts a reservation, and counts as played once that game has started", async () => {
    const tournamentId = await addTournament({});
    await db
      .insert(tournamentRegistrations)
      .values({ tournamentId, userId: PLAYER_ID });
    await expect(player.user.getOnboarding()).resolves.toMatchObject({
      hasPlayed: false,
    });

    await db
      .update(tournaments)
      .set({ startedAt: new Date() })
      .where(eq(tournaments.id, tournamentId));
    await expect(player.user.getOnboarding()).resolves.toMatchObject({
      hasPlayed: true,
    });
  });

  it("lists winners of finished games, without sign-in", async () => {
    const ended = { endedAt: new Date(), seriesId: SERIES_ID };
    const shownId = await addTournament({
      ...ended,
      winnerPlayerId: WINNER_ID,
    });
    const oneOffId = await addTournament({
      endedAt: new Date(),
      winnerPlayerId: WINNER_ID,
    });
    // The social-media consent setting does not hide a winner here.
    const noConsentId = await addTournament({
      ...ended,
      winnerPlayerId: PRIVATE_WINNER_ID,
    });
    const hiddenIds = await Promise.all([
      addTournament({ seriesId: SERIES_ID, winnerPlayerId: WINNER_ID }), // not finished
      addTournament({
        ...ended,
        cancelledAt: new Date(),
        winnerPlayerId: WINNER_ID,
      }),
    ]);

    const winners = await callerFor(null).tournament.recentWinners();
    const ids = winners.map((w) => w.id);
    expect(ids).toContain(shownId);
    expect(ids).toContain(oneOffId);
    expect(ids).toContain(noConsentId);
    for (const id of hiddenIds) expect(ids).not.toContain(id);
    expect(winners.find((w) => w.id === shownId)).toMatchObject({
      winner: "Winnie",
      game: "Sunday Game",
      runnerUp: null,
    });
  });

  it("names second place as the biggest loser of the final hand", async () => {
    const gameId = await addTournament({
      endedAt: new Date(),
      winnerPlayerId: WINNER_ID,
    });
    // An earlier hand is ignored, even though it has the biggest loss.
    await addHand(gameId, new Date(Date.now() - 60_000), [[WINNER_ID, 900]]);
    await addHand(gameId, new Date(), [
      [PLAYER_ID, 300],
      [PRIVATE_WINNER_ID, 100],
    ]);

    const winners = await callerFor(null).tournament.recentWinners();
    expect(winners.find((w) => w.id === gameId)).toMatchObject({
      winner: "Winnie",
      runnerUp: "Alex",
    });
  });
});
