import { applyRound, describeRound, reverseDelta, ActivePlayer, RoundEntryInput } from "./scoring";

function player(id: string, name: string, runningTotal: number): ActivePlayer {
  return { id, playerId: id, name, runningTotal };
}

describe("applyRound - normal round (no quit)", () => {
  it("gives 0 to the lowest hand and hand points to everyone else", () => {
    const players = [player("a", "Aayan", 10), player("b", "Rida", 20), player("c", "Moiz", 5)];
    const entries: RoundEntryInput[] = [
      { gamePlayerId: "a", handPoints: 8, calledQuit: false },
      { gamePlayerId: "b", handPoints: 15, calledQuit: false },
      { gamePlayerId: "c", handPoints: 3, calledQuit: false }
    ];
    const result = applyRound(players, entries, 1);
    const byId = Object.fromEntries(result.results.map((r) => [r.gamePlayerId, r]));

    expect(byId.c.delta).toBe(0); // Moiz had the lowest hand (3)
    expect(byId.a.delta).toBe(8);
    expect(byId.b.delta).toBe(15);
    expect(byId.a.runningTotalAfter).toBe(18);
    expect(byId.b.runningTotalAfter).toBe(35);
    expect(byId.c.runningTotalAfter).toBe(5);
    expect(result.gameOver).toBe(false);
  });
});

describe("applyRound - tie for lowest", () => {
  it("gives 0 delta to all players tied at the minimum", () => {
    const players = [player("a", "A", 0), player("b", "B", 0), player("c", "C", 0)];
    const entries: RoundEntryInput[] = [
      { gamePlayerId: "a", handPoints: 4, calledQuit: false },
      { gamePlayerId: "b", handPoints: 4, calledQuit: false },
      { gamePlayerId: "c", handPoints: 9, calledQuit: false }
    ];
    const result = applyRound(players, entries, 1);
    const byId = Object.fromEntries(result.results.map((r) => [r.gamePlayerId, r]));
    expect(byId.a.delta).toBe(0);
    expect(byId.b.delta).toBe(0);
    expect(byId.c.delta).toBe(9);
  });
});

describe("applyRound - successful quit (including tie)", () => {
  it("quit caller at the strict minimum scores 0, others take hand points", () => {
    const players = [player("a", "A", 0), player("b", "B", 0), player("c", "C", 0)];
    const entries: RoundEntryInput[] = [
      { gamePlayerId: "a", handPoints: 2, calledQuit: true },
      { gamePlayerId: "b", handPoints: 6, calledQuit: false },
      { gamePlayerId: "c", handPoints: 9, calledQuit: false }
    ];
    const result = applyRound(players, entries, 1);
    const byId = Object.fromEntries(result.results.map((r) => [r.gamePlayerId, r]));
    expect(byId.a.delta).toBe(0);
    expect(byId.b.delta).toBe(6);
    expect(byId.c.delta).toBe(9);
  });

  it("a tie between the quit caller and another player still counts as success", () => {
    const players = [player("a", "A", 0), player("b", "B", 0), player("c", "C", 0)];
    const entries: RoundEntryInput[] = [
      { gamePlayerId: "a", handPoints: 3, calledQuit: true },
      { gamePlayerId: "b", handPoints: 3, calledQuit: false },
      { gamePlayerId: "c", handPoints: 9, calledQuit: false }
    ];
    const result = applyRound(players, entries, 1);
    const byId = Object.fromEntries(result.results.map((r) => [r.gamePlayerId, r]));
    expect(byId.a.delta).toBe(0);
    expect(byId.b.delta).toBe(0); // b also tied at the minimum
    expect(byId.c.delta).toBe(9);
  });
});

describe("applyRound - failed quit", () => {
  it("quit caller gets +25 penalty; every other active player gets 0, NOT their hand points", () => {
    const players = [player("rida", "Rida", 34), player("aayan", "Aayan", 12), player("moiz", "Moiz", 40)];
    const entries: RoundEntryInput[] = [
      { gamePlayerId: "rida", handPoints: 4, calledQuit: true },
      { gamePlayerId: "aayan", handPoints: 1, calledQuit: false }, // strictly lower than Rida's 4
      { gamePlayerId: "moiz", handPoints: 11, calledQuit: false }
    ];
    const result = applyRound(players, entries, 7);
    const byId = Object.fromEntries(result.results.map((r) => [r.gamePlayerId, r]));

    expect(byId.rida.delta).toBe(25);
    expect(byId.aayan.delta).toBe(0); // NOT 1
    expect(byId.moiz.delta).toBe(0); // NOT 11
    expect(byId.rida.runningTotalAfter).toBe(59);
    expect(byId.aayan.runningTotalAfter).toBe(12);
    expect(byId.moiz.runningTotalAfter).toBe(40);
  });
});

describe("applyRound - exact 100 snap-back", () => {
  it("snaps a running total that lands exactly on 100 back to 70 and keeps the player active", () => {
    const players = [player("a", "A", 91), player("b", "B", 0)];
    const entries: RoundEntryInput[] = [
      { gamePlayerId: "a", handPoints: 9, calledQuit: false },
      { gamePlayerId: "b", handPoints: 0, calledQuit: false }
    ];
    const result = applyRound(players, entries, 3);
    const a = result.results.find((r) => r.gamePlayerId === "a")!;
    expect(a.runningTotalAfter).toBe(70);
    expect(a.snappedBack).toBe(true);
    expect(a.eliminated).toBe(false);
    expect(result.eliminations).not.toContain("a");
  });
});

describe("applyRound - elimination on exceeding 100", () => {
  it("marks a player eliminated the moment their total exceeds 100", () => {
    const players = [player("a", "A", 95), player("b", "B", 0), player("c", "C", 0)];
    const entries: RoundEntryInput[] = [
      { gamePlayerId: "a", handPoints: 12, calledQuit: false },
      { gamePlayerId: "b", handPoints: 0, calledQuit: false },
      { gamePlayerId: "c", handPoints: 5, calledQuit: false }
    ];
    const result = applyRound(players, entries, 4);
    const a = result.results.find((r) => r.gamePlayerId === "a")!;
    expect(a.runningTotalAfter).toBe(107);
    expect(a.eliminated).toBe(true);
    expect(result.eliminations).toEqual(["a"]);
    expect(result.gameOver).toBe(false); // two players still active (b, c)
  });
});

describe("applyRound - last player standing win condition", () => {
  it("fires gameOver immediately in the same round the second-to-last player is eliminated", () => {
    const players = [player("winner", "Winner", 10), player("loser", "Loser", 96)];
    const entries: RoundEntryInput[] = [
      { gamePlayerId: "winner", handPoints: 0, calledQuit: false },
      { gamePlayerId: "loser", handPoints: 8, calledQuit: false }
    ];
    const result = applyRound(players, entries, 9);
    expect(result.gameOver).toBe(true);
    expect(result.winnerId).toBe("winner");
    expect(result.activeCountAfter).toBe(1);
  });

  it("does not fire gameOver while 2+ players remain active", () => {
    const players = [player("a", "A", 10), player("b", "B", 20), player("c", "C", 96)];
    const entries: RoundEntryInput[] = [
      { gamePlayerId: "a", handPoints: 0, calledQuit: false },
      { gamePlayerId: "b", handPoints: 5, calledQuit: false },
      { gamePlayerId: "c", handPoints: 5, calledQuit: false }
    ];
    const result = applyRound(players, entries, 2);
    expect(result.gameOver).toBe(false);
    expect(result.winnerId).toBeNull();
  });
});

describe("applyRound - long-running game, no artificial round cap", () => {
  it("keeps producing valid results past round 10 with no cap on round count", () => {
    let players: ActivePlayer[] = [player("a", "A", 0), player("b", "B", 0), player("c", "C", 0)];
    for (let round = 1; round <= 15; round++) {
      const entries: RoundEntryInput[] = players.map((p, i) => ({
        gamePlayerId: p.id,
        handPoints: i === 0 ? 0 : 3 + i,
        calledQuit: false
      }));
      const result = applyRound(players, entries, round);
      players = result.results
        .filter((r) => !r.eliminated)
        .map((r) => {
          const original = players.find((p) => p.id === r.gamePlayerId)!;
          return { ...original, runningTotal: r.runningTotalAfter };
        });
      if (result.gameOver) break;
    }
    // With these fixed small deltas nobody should have busted by round 15,
    // proving the engine keeps running rounds without any hardcoded cap.
    expect(players.length).toBeGreaterThan(0);
  });

  it("has no maximum round count enforced anywhere in applyRound", () => {
    const players = [player("a", "A", 0), player("b", "B", 5)];
    // Calling with an arbitrarily large round number must work identically.
    const entries: RoundEntryInput[] = [
      { gamePlayerId: "a", handPoints: 0, calledQuit: false },
      { gamePlayerId: "b", handPoints: 2, calledQuit: false }
    ];
    expect(() => applyRound(players, entries, 500)).not.toThrow();
  });
});

describe("applyRound - validation", () => {
  it("throws if more than one player calls Quit", () => {
    const players = [player("a", "A", 0), player("b", "B", 0)];
    const entries: RoundEntryInput[] = [
      { gamePlayerId: "a", handPoints: 3, calledQuit: true },
      { gamePlayerId: "b", handPoints: 5, calledQuit: true }
    ];
    expect(() => applyRound(players, entries, 1)).toThrow(/one player/i);
  });

  it("throws if entries count doesn't match active players", () => {
    const players = [player("a", "A", 0), player("b", "B", 0)];
    const entries: RoundEntryInput[] = [{ gamePlayerId: "a", handPoints: 3, calledQuit: false }];
    expect(() => applyRound(players, entries, 1)).toThrow();
  });
});

describe("describeRound - preview text", () => {
  it("describes a normal round with a single lowest player", () => {
    const players = [player("a", "Aayan", 0), player("b", "Moiz", 0)];
    const text = describeRound(players, [
      { gamePlayerId: "a", handPoints: 0, calledQuit: false },
      { gamePlayerId: "b", handPoints: 5, calledQuit: false }
    ]);
    expect(text).toMatch(/Aayan/);
    expect(text).toMatch(/lowest/i);
  });

  it("describes a failed quit clearly", () => {
    const players = [player("a", "Rida", 34), player("b", "Aayan", 12)];
    const text = describeRound(players, [
      { gamePlayerId: "a", handPoints: 4, calledQuit: true },
      { gamePlayerId: "b", handPoints: 1, calledQuit: false }
    ]);
    expect(text).toMatch(/Rida/);
    expect(text).toMatch(/\+25/);
    expect(text).toMatch(/fails/i);
  });

  it("prompts for input when hand points are incomplete", () => {
    const players = [player("a", "A", 0)];
    const text = describeRound(players, []);
    expect(text).toMatch(/Enter hand points/i);
  });
});

describe("reverseDelta", () => {
  it("restores the pre-round total for a normal delta", () => {
    expect(reverseDelta(59, 25, false)).toBe(34);
    expect(reverseDelta(18, 8, false)).toBe(10);
  });

  it("restores the pre-round total of exactly 100 for a snapped-back round", () => {
    // stored runningTotalAfter is 70 (the snap value); pre-round + delta === 100
    expect(reverseDelta(70, 9, true)).toBe(91);
  });
});
