/**
 * 2026 Alabama baseball roster, hitters only (pure pitchers excluded; two-way
 * players who also field a position are kept). Source: rolltide.com/sports/
 * baseball/roster, pasted in manually since that site is blocked from
 * automated fetches. Will be superseded by the 2027 roster once available —
 * update this list (or the import in src/app/admin/players/actions.ts) then.
 */
export interface RosterEntry {
  jerseyNumber: number;
  firstName: string;
  lastName: string;
  position: string;
  classYear: string;
}

export const ROSTER_2026: RosterEntry[] = [
  { jerseyNumber: 1, firstName: "Justin", lastName: "Lebron", position: "INF", classYear: "Jr" },
  { jerseyNumber: 3, firstName: "Will", lastName: "Plottner", position: "C", classYear: "R-Jr" },
  { jerseyNumber: 4, firstName: "Brennan", lastName: "Holt", position: "INF/OF", classYear: "Gr" },
  { jerseyNumber: 5, firstName: "Sam", lastName: "Christiansen", position: "INF/OF", classYear: "R-Jr" },
  { jerseyNumber: 6, firstName: "Evan", lastName: "Taylor", position: "INF/OF", classYear: "Fr" },
  { jerseyNumber: 9, firstName: "Bryce", lastName: "Fowler", position: "OF", classYear: "R-Sr" },
  { jerseyNumber: 10, firstName: "Brady", lastName: "Neal", position: "C/INF", classYear: "Sr" },
  { jerseyNumber: 13, firstName: "Luke", lastName: "Vaughn", position: "C", classYear: "R-So" },
  { jerseyNumber: 14, firstName: "Peyton", lastName: "Steele", position: "OF", classYear: "So" },
  { jerseyNumber: 15, firstName: "Coleman", lastName: "Mizell", position: "C", classYear: "Jr" },
  { jerseyNumber: 17, firstName: "Logen", lastName: "Devenport", position: "OF", classYear: "Sr" },
  { jerseyNumber: 18, firstName: "Justin", lastName: "Osterhouse", position: "INF", classYear: "Jr" },
  { jerseyNumber: 19, firstName: "Caleb", lastName: "Barnett", position: "INF", classYear: "Fr" },
  { jerseyNumber: 21, firstName: "Andrew", lastName: "Purdy", position: "INF", classYear: "Fr" },
  { jerseyNumber: 22, firstName: "Will", lastName: "Rhine", position: "INF", classYear: "Fr" },
  { jerseyNumber: 23, firstName: "Chase", lastName: "Kroberger", position: "OF", classYear: "Fr" },
  { jerseyNumber: 26, firstName: "Zack", lastName: "Johnson", position: "C", classYear: "Fr" },
  { jerseyNumber: 29, firstName: "Jojo", lastName: "Williamson", position: "INF", classYear: "So" },
  { jerseyNumber: 31, firstName: "Jon", lastName: "Young", position: "INF", classYear: "So" },
  { jerseyNumber: 32, firstName: "Jason", lastName: "Torres", position: "INF", classYear: "Sr" },
  { jerseyNumber: 33, firstName: "John", lastName: "Lemm", position: "C", classYear: "Sr" },
  { jerseyNumber: 42, firstName: "Eric", lastName: "Hines", position: "OF", classYear: "Fr" },
  { jerseyNumber: 45, firstName: "Joe", lastName: "Chiarodo", position: "OF", classYear: "Fr" },
];
