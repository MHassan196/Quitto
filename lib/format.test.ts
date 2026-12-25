import { initials, initialsMap } from "./format";

describe("initials", () => {
  it("keeps plain initials when nothing clashes", () => {
    expect(initials("Hassan")).toBe("HA");
    expect(initials("Aayan Hussain")).toBe("AH");
    expect(initials("Hassan", ["Aayan", "Bilal"])).toBe("HA");
  });

  it("splits Hassan and Hasnain at the first letter that differs", () => {
    expect(initials("Hassan", ["Hasnain"])).toBe("HS");
    expect(initials("Hasnain", ["Hassan"])).toBe("HN");
  });

  it("gives the same answer whatever order the table is in", () => {
    const a = initialsMap(["Hassan", "Hasnain", "Hamza", "Ali"]);
    const b = initialsMap(["Ali", "Hamza", "Hasnain", "Hassan"]);
    expect([...a.entries()].sort()).toEqual([...b.entries()].sort());
  });

  it("never repeats initials at one table", () => {
    const names = ["Hassan", "Hasnain", "Hamza", "Hammad", "Ali Khan", "Ali Kazmi", "Ann", "Anna", "Ahmed"];
    const values = [...initialsMap(names).values()];
    expect(values).toHaveLength(names.length);
    expect(new Set(values).size).toBe(names.length);
  });

  it("matches names case-insensitively, like the players table", () => {
    expect(initials("hassan", ["Hasnain"])).toBe("HS");
  });
});
