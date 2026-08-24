/**
 * Current Alabama baseball roster — jersey-numbered players only. Source:
 * a roster PDF pasted in manually. Players without an assigned jersey
 * number yet aren't included here; add them by hand on the Players page
 * once they're assigned one, or update this list (or the import in
 * src/app/admin/players/actions.ts) when the roster changes again.
 */
export interface RosterEntry {
  jerseyNumber: number;
  firstName: string;
  lastName: string;
  position?: string;
  classYear?: string;
}

export const ROSTER_2026: RosterEntry[] = [
  { jerseyNumber: 3, firstName: "Will", lastName: "Plattner" },
  { jerseyNumber: 4, firstName: "Griffin", lastName: "Rardin" },
  { jerseyNumber: 5, firstName: "Sam", lastName: "Christiansen" },
  { jerseyNumber: 6, firstName: "Evan", lastName: "Taylor" },
  { jerseyNumber: 7, firstName: "Matthew", lastName: "Heiberger" },
  { jerseyNumber: 8, firstName: "Mateo", lastName: "Serna" },
  { jerseyNumber: 9, firstName: "Caleb", lastName: "Barnett" },
  { jerseyNumber: 10, firstName: "Wyatt", lastName: "Williams" },
  { jerseyNumber: 11, firstName: "Myles", lastName: "Upchurch" },
  { jerseyNumber: 12, firstName: "Hudson", lastName: "DeVaughan" },
  { jerseyNumber: 13, firstName: "Luke", lastName: "Vaughn" },
  { jerseyNumber: 14, firstName: "Peyton", lastName: "Steele" },
  { jerseyNumber: 15, firstName: "Coleman", lastName: "Mizell" },
  { jerseyNumber: 16, firstName: "Jack", lastName: "Rostock" },
  { jerseyNumber: 17, firstName: "Logen", lastName: "Devenport" },
  { jerseyNumber: 18, firstName: "Justin", lastName: "Osterhouse" },
  { jerseyNumber: 19, firstName: "Cooper", lastName: "Neville" },
  { jerseyNumber: 20, firstName: "Brooks", lastName: "Berry" },
  { jerseyNumber: 21, firstName: "Andrew", lastName: "Purdy" },
  { jerseyNumber: 22, firstName: "Will", lastName: "Rhine" },
  { jerseyNumber: 23, firstName: "Chase", lastName: "Kroberger" },
  { jerseyNumber: 24, firstName: "Miller", lastName: "Green" },
  { jerseyNumber: 26, firstName: "Zack", lastName: "Johnson" },
  { jerseyNumber: 27, firstName: "Luke", lastName: "Smyers" },
  { jerseyNumber: 28, firstName: "Sam", lastName: "Mitchell" },
  { jerseyNumber: 29, firstName: "JoJo", lastName: "Williamson" },
  { jerseyNumber: 30, firstName: "Anthony", lastName: "Pesci" },
  { jerseyNumber: 31, firstName: "Evan", lastName: "Malone" },
  { jerseyNumber: 32, firstName: "Arain", lastName: "Vargas" },
  { jerseyNumber: 33, firstName: "Chandler", lastName: "Taylor" },
  { jerseyNumber: 35, firstName: "Owen", lastName: "Sarna" },
  { jerseyNumber: 36, firstName: "Gage", lastName: "Petrutz" },
  { jerseyNumber: 37, firstName: "Kaden", lastName: "Humphrey" },
  { jerseyNumber: 38, firstName: "Zach", lastName: "Kittrell" },
  { jerseyNumber: 39, firstName: "Ross", lastName: "Lindsey" },
  { jerseyNumber: 41, firstName: "Michael", lastName: "Senay" },
  { jerseyNumber: 42, firstName: "Eric", lastName: "Hines" },
  { jerseyNumber: 43, firstName: "Jack", lastName: "Ketchum" },
  { jerseyNumber: 44, firstName: "Ray", lastName: "Lopez" },
  { jerseyNumber: 45, firstName: "Joe", lastName: "Chiarodo" },
  { jerseyNumber: 47, firstName: "Branson", lastName: "Hogan" },
  { jerseyNumber: 48, firstName: "Ashton", lastName: "Crowther" },
  { jerseyNumber: 49, firstName: "Tate", lastName: "Troxell" },
  { jerseyNumber: 50, firstName: "Connor", lastName: "Lehman" },
  { jerseyNumber: 52, firstName: "Jaser", lastName: "Arms" },
  { jerseyNumber: 88, firstName: "Noah", lastName: "Allen" },
  { jerseyNumber: 99, firstName: "Bubba", lastName: "Coleman" },
];
