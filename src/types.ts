/** Raw row as stored in a catalog JSON file (one row per registrar line). */
export interface RawSection {
  course: string;        // "CSCI 531"
  section: string;       // "1L", "1Lb", "1P"
  title: string;
  us: number;            // US credits
  ects: number;
  days: string | null;   // "MWF", "TR", "S" — null for online/distant
  time: string | null;   // "14:30-15:45" (24h) — null for online/distant
  cap: number;
  faculty: string;
  room: string | null;
}

/**
 * Contents of one catalog file: src/data/catalogs/<year>-<season>/<school>-<level>.json
 * Term, school and level come from the path, not the file (see src/data/index.ts).
 */
export interface RawCatalog {
  start: string;         // ISO date
  end: string;
  updated: string;       // date printed on the registrar PDF
  sections: RawSection[];
}

/** Everything known about a catalog without loading it. */
export interface CatalogMeta {
  id: string;            // "2027-spring-scai-g" — storage key
  path: string;          // "/schedule/2027-spring/scai/g"
  termId: string;        // "2027-spring"
  term: string;          // "Spring 2027"
  termOrder: number;     // for sorting, newest first
  schoolId: string;      // "scai"
  school: string;        // "SCAI"
  schoolName: string;    // "School of Computing and Artificial Intelligence"
  levelId: string;       // "g"
  level: string;         // "G"
  levelName: string;     // "Graduate"
  program: string;       // "SCAI · G"
}

export type Day = 0 | 1 | 2 | 3 | 4 | 5; // Mon..Sat

export interface Meeting {
  day: Day;
  start: number; // minutes from midnight
  end: number;
}

export interface Section extends RawSection {
  id: string;        // "CSCI 531|1L"
  key: string;       // "CSCI531-1L" — compact form for share links
  kind: string;      // "L", "Lb", "P" — a course needs one section of each kind
  meetings: Meeting[];
  online: boolean;
}

export interface Course {
  code: string;
  subject: string;   // "CSCI"
  title: string;
  us: number;
  ects: number;
  /** kind → sections of that kind */
  components: Record<string, Section[]>;
  sections: Section[];
  online: boolean;
}

export interface Catalog extends CatalogMeta, Omit<RawCatalog, 'sections'> {
  courses: Course[];
  sections: Map<string, Section>;
  subjects: string[];
  days: Day[];               // days to render in the grid
  hours: [number, number];   // grid range, whole hours
}

/** course code → (kind → section id) */
export type Selection = Record<string, Record<string, string>>;
