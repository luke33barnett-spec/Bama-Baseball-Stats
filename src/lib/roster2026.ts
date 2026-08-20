/**
 * 2026 Alabama baseball roster, full roster (hitters and pitchers). Source:
 * rolltide.com/sports/baseball/roster, pasted in manually since that site is
 * blocked from automated fetches. Will be superseded by the 2027 roster once
 * available — update this list (or the import in
 * src/app/admin/players/actions.ts) then.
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
  { jerseyNumber: 6, firstName: "Evan", lastName: "Taylor", position: "INF/OF/RHP", classYear: "Fr" },
  { jerseyNumber: 7, firstName: "Matthew", lastName: "Heiberger", position: "LHP", classYear: "Jr" },
  { jerseyNumber: 8, firstName: "Tyler", lastName: "Foy", position: "RHP", classYear: "R-Jr" },
  { jerseyNumber: 9, firstName: "Bryce", lastName: "Fowler", position: "OF", classYear: "R-Sr" },
  { jerseyNumber: 10, firstName: "Brady", lastName: "Neal", position: "C/INF", classYear: "Sr" },
  { jerseyNumber: 11, firstName: "Myles", lastName: "Upchurch", position: "RHP", classYear: "Fr" },
  { jerseyNumber: 12, firstName: "JT", lastName: "Blackwood", position: "RHP", classYear: "Sr" },
  { jerseyNumber: 13, firstName: "Luke", lastName: "Vaughn", position: "C", classYear: "R-So" },
  { jerseyNumber: 14, firstName: "Peyton", lastName: "Steele", position: "OF", classYear: "So" },
  { jerseyNumber: 15, firstName: "Coleman", lastName: "Mizell", position: "C", classYear: "Jr" },
  { jerseyNumber: 16, firstName: "Bobby", lastName: "Alcock", position: "RHP", classYear: "Gr" },
  { jerseyNumber: 17, firstName: "Logen", lastName: "Devenport", position: "OF", classYear: "Sr" },
  { jerseyNumber: 18, firstName: "Justin", lastName: "Osterhouse", position: "INF", classYear: "Jr" },
  { jerseyNumber: 19, firstName: "Caleb", lastName: "Barnett", position: "INF/RHP", classYear: "Fr" },
  { jerseyNumber: 20, firstName: "Zane", lastName: "Adams", position: "LHP", classYear: "Jr" },
  { jerseyNumber: 21, firstName: "Andrew", lastName: "Purdy", position: "INF", classYear: "Fr" },
  { jerseyNumber: 22, firstName: "Will", lastName: "Rhine", position: "INF", classYear: "Fr" },
  { jerseyNumber: 23, firstName: "Chase", lastName: "Kroberger", position: "OF", classYear: "Fr" },
  { jerseyNumber: 24, firstName: "Tate", lastName: "Robertson", position: "LHP", classYear: "R-Sr" },
  { jerseyNumber: 26, firstName: "Zack", lastName: "Johnson", position: "C", classYear: "Fr" },
  { jerseyNumber: 27, firstName: "Luke", lastName: "Smyers", position: "LHP", classYear: "Fr" },
  { jerseyNumber: 28, firstName: "Sam", lastName: "Mitchell", position: "RHP", classYear: "R-Sr" },
  { jerseyNumber: 29, firstName: "Jojo", lastName: "Williamson", position: "INF", classYear: "So" },
  { jerseyNumber: 30, firstName: "Anthony", lastName: "Pesci", position: "RHP", classYear: "Sr" },
  { jerseyNumber: 31, firstName: "Jon", lastName: "Young", position: "INF", classYear: "So" },
  { jerseyNumber: 32, firstName: "Jason", lastName: "Torres", position: "INF", classYear: "Sr" },
  { jerseyNumber: 33, firstName: "John", lastName: "Lemm", position: "C", classYear: "Sr" },
  { jerseyNumber: 35, firstName: "Owen", lastName: "Sarna", position: "RHP", classYear: "Jr" },
  { jerseyNumber: 36, firstName: "Hogan", lastName: "Banks", position: "RHP", classYear: "R-Sr" },
  { jerseyNumber: 37, firstName: "Kaden", lastName: "Humphrey", position: "RHP", classYear: "Sr" },
  { jerseyNumber: 38, firstName: "Zach", lastName: "Kittrell", position: "RHP", classYear: "Sr" },
  { jerseyNumber: 39, firstName: "Ross", lastName: "Lindsey", position: "LHP", classYear: "Fr" },
  { jerseyNumber: 42, firstName: "Eric", lastName: "Hines", position: "OF", classYear: "Fr" },
  { jerseyNumber: 43, firstName: "Jack", lastName: "Ketchum", position: "RHP", classYear: "So" },
  { jerseyNumber: 44, firstName: "Evan", lastName: "Steckmesser", position: "LHP", classYear: "Gr" },
  { jerseyNumber: 45, firstName: "Joe", lastName: "Chiarodo", position: "OF/RHP", classYear: "Fr" },
  { jerseyNumber: 48, firstName: "Ashton", lastName: "Crowther", position: "LHP", classYear: "R-Jr" },
  { jerseyNumber: 50, firstName: "Connor", lastName: "Lehman", position: "LHP", classYear: "So" },
  { jerseyNumber: 99, firstName: "Austin", lastName: "Morris", position: "RHP", classYear: "R-Jr" },
];
