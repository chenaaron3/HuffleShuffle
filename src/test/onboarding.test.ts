import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createCaller } from "~/server/api/root";
import { db } from "~/server/db";
import {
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
    await db.delete(pokerTables).where(eq(pokerTables.id, TABLE_ID));
    await db.delete(users).where(inArray(users.id, USER_IDS));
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
      hasReserved: false,
      hasPlayed: false,
    });
  });

  it("counts a reservation, and counts as played once that game has started", async () => {
    const tournamentId = await addTournament({});
    await db
      .insert(tournamentRegistrations)
      .values({ tournamentId, userId: PLAYER_ID });
    await expect(player.user.getOnboarding()).resolves.toMatchObject({
      hasReserved: true,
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

  it("lists only consenting winners of finished games, without sign-in", async () => {
    const ended = { endedAt: new Date(), seriesId: SERIES_ID };
    const shownId = await addTournament({
      ...ended,
      winnerPlayerId: WINNER_ID,
    });
    const oneOffId = await addTournament({
      endedAt: new Date(),
      winnerPlayerId: WINNER_ID,
    });
    const hiddenIds = await Promise.all([
      addTournament({ ...ended, winnerPlayerId: PRIVATE_WINNER_ID }),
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
    for (const id of hiddenIds) expect(ids).not.toContain(id);
    expect(winners.find((w) => w.id === shownId)).toMatchObject({
      winner: "Winnie",
      game: "Sunday Game",
    });
  });
});
