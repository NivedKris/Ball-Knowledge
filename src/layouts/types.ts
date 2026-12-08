/** How a game layout shows an entity (player, club…), independent of the dataset. */
export type EntityView = {
  id: string;
  name: string; // full name (aria, reveal)
  short: string; // card title
  sub: string; // e.g. "Argentina · Barcelona"
  kit: [string, string];
  number: number;
  initials: string;
  /** Real photo URL, or null to use the pixel avatar. */
  photo: string | null;
  /** Country and club, shown as flag + crest on spin cards. */
  nation: { name: string; flag: string | null };
  club: { name: string; crest: string | null };
};
