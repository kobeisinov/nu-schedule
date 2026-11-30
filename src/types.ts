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

/** A catalog = one school × level × term. Drop a new JSON into src/data/catalogs/ to add one. */
export interface RawCatalog {
  id: string;            // "2027-spring-scai-master" — used in URLs and storage keys
  term: string;          // "Spring 2027"
  school: string;        // "SCAI"
  schoolName: string;
  level: string;         // "Master"
  start: string;         // ISO date
  end: string;
  updated: string;       // date of the source PDF
  sections: RawSection[];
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

export interface Catalog extends Omit<RawCatalog, 'sections'> {
  courses: Course[];
  sections: Map<string, Section>;
  subjects: string[];
  days: Day[];               // days to render in the grid
  hours: [number, number];   // grid range, whole hours
}

/** course code → (kind → section id) */
export type Selection = Record<string, Record<string, string>>;
