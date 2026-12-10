import { GedcomLanguageService } from "@domorium/language-service";
import { describe, expect, it, vi } from "vitest";

import { CURIE, curieIndex, indexOf } from "../testing/curie";
import { FIXTURE } from "./fixture";
import { buildIndex, HEADER_ID, type GenealogyIndex } from "./index";
import { UNNAMED } from "./names";

const index = (text = FIXTURE): GenealogyIndex =>
  buildIndex(new GedcomLanguageService(text));

const person = (xref: string, from = index()) => {
  const found = from.person(xref);
  if (!found) {
    throw new Error(`no person ${xref}`);
  }
  return found;
};

const names = (people: { name: string }[]): string[] =>
  people.map((one) => one.name);

describe("the people a document declares", () => {
  it("reports them in the order the file writes them", () => {
    const rows = index().people;

    expect(rows[0]?.xref).toBe("@I1@");
    expect(rows[0]?.name).toBe("Marie Skłodowska-Curie");
    expect(rows.map((row) => row.xref).filter(Boolean)).toEqual([
      "@I1@", "@I2@", "@I3@", "@I4@", "@I5@", "@I6@",
      "@I12@", "@I13@", "@I15@", "@I16@", "@I14@",
      "@I7@", "@I8@", "@I9@", "@I10@", "@I11@",
      "@I17@", "@I18@", "@I19@",
    ]);
  });

  it("reports a record declaring no identifier, marked unaddressable", () => {
    const unaddressable = index().people.filter((row) => row.xref === undefined);

    expect(unaddressable).toHaveLength(1);
    expect(unaddressable[0]?.name).toBe("Nameless Record");
  });

  it("carries the years and a place that tell one person from another", () => {
    const marie = index().people.find((row) => row.xref === "@I1@");

    expect(marie?.birth?.year).toBe(1867);
    expect(marie?.birth?.precision).toBe("exact");
    expect(marie?.death?.year).toBe(1934);
    expect(marie?.place).toBe("Warsaw, Congress Poland");
  });

  it("reads a year before the common era in the document's own dialect", () => {
    const born = index([
      "0 HEAD", "1 CHAR UTF-8", "1 GEDC", "2 VERS 5.5.1", "2 FORM LINEAGE-LINKED",
      "0 @I1@ INDI", "1 BIRT", "2 DATE 1401 B.C.", "1 EVEN", "2 DATE ABT 1400 B.C.",
      "0 TRLR", "",
    ].join("\n"));

    expect(born.people[0]?.birth).toEqual({
      text: "1401 B.C.",
      year: -1400,
      precision: "exact",
    });
    expect(person("@I1@", born).events.map((event) => event.date?.year)).toEqual([
      -1400, -1399,
    ]);
  });

  it("reads a year in a document whose version cannot be determined", () => {
    const born = index([
      "0 HEAD", "0 @I1@ INDI", "1 BIRT", "2 DATE 7 NOV 1867", "0 TRLR", "",
    ].join("\n"));

    expect(born.people[0]?.birth).toEqual({
      text: "7 NOV 1867",
      year: 1867,
      precision: "exact",
    });
  });

  it("reads a year in a document of a version no schema describes", () => {
    const born = index([
      "0 HEAD", "1 GEDC", "2 VERS 4.0",
      "0 @I1@ INDI", "1 BIRT", "2 DATE 7 NOV 1867", "0 TRLR", "",
    ].join("\n"));

    expect(born.people[0]?.birth?.year).toBe(1867);
  });

  it("keeps the years it read when the service moves on to another text", () => {
    const service = new GedcomLanguageService([
      "0 HEAD", "1 GEDC", "2 VERS 7.0",
      "0 @I1@ INDI", "1 BIRT", "2 DATE 1401 BCE", "1 FAMS @F1@",
      "0 @F1@ FAM", "1 WIFE @I1@", "1 MARR", "2 DATE 1380 BCE",
      "0 TRLR", "",
    ].join("\n"));
    const built = buildIndex(service);

    service.update("0 HEAD\n0 TRLR\n");
    const anna = person("@I1@", built);

    expect(anna.events.map((event) => event.date?.year)).toEqual([-1400]);
    expect(anna.unions[0]?.events.map((event) => event.date?.year)).toEqual([-1379]);
    expect(anna.spouseFamilies[0]?.marriage?.year).toBe(-1379);
    expect(built.family("@F1@")?.events.map((event) => event.date?.year)).toEqual([-1379]);
  });

  it("takes the place from death where birth states none", () => {
    const bare = index().people.find((row) => row.xref === "@I9@");

    expect(bare?.birth).toBeUndefined();
    expect(bare?.place).toBeUndefined();
  });

  it("names a person the record leaves unnamed", () => {
    const rows = buildIndex(
      new GedcomLanguageService(
        "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n0 TRLR\n",
      ),
    ).people;

    expect(rows[0]?.name).toBe(UNNAMED);
  });

  it("reports the other names a record carries", () => {
    expect(person("@I1@").otherNames).toEqual(["Maria Salomea Skłodowska"]);
  });

  it("reports the sex the record states, and nothing where it states none", () => {
    expect(person("@I1@").sex).toBe("F");
    expect(person("@I5@").sex).toBeUndefined();
  });
});

describe("relatives, resolved through families", () => {
  it("reads parents from the spouses of a child-family", () => {
    expect(names(person("@I1@").parents)).toEqual([
      "Władysław Skłodowski",
      "Bronisława Boguska",
    ]);
  });

  it("reads partners and children from a spouse-family", () => {
    const marie = person("@I1@");

    expect(names(marie.partners)).toEqual(["Pierre Curie"]);
    expect(names(marie.children)).toEqual(["Irène Joliot-Curie", "Ève Curie"]);
  });

  it("does not report a person as their own partner", () => {
    expect(person("@I1@").partners.map((one) => one.xref)).not.toContain("@I1@");
  });

  it("reports two people named in the same spouse role", () => {
    expect(names(person("@I10@").partners)).toEqual(["Second Spouse"]);
    expect(names(person("@I11@").partners)).toEqual(["First Spouse"]);
  });

  it("does not check a spouse's sex against the role that names them", () => {
    expect(person("@I10@").sex).toBe("F");
    expect(names(person("@I11@").partners)).toEqual(["First Spouse"]);
  });

  it("reads no relative from a role that is neither spouse nor child", () => {
    const marie = person("@I1@");

    expect(marie.children.map((one) => one.xref)).not.toContain("@I7@");
    expect(marie.partners.map((one) => one.xref)).not.toContain("@I7@");
  });

  it("reports a shared parent once, however many families connect them", () => {
    const text = [
      "0 HEAD", "1 GEDC", "2 VERS 7.0",
      "0 @I1@ INDI", "1 NAME Child /One/", "1 FAMC @F1@", "1 FAMC @F2@",
      "0 @I2@ INDI", "1 NAME Shared /Parent/",
      "0 @I3@ INDI", "1 NAME Other /Parent/",
      "0 @F1@ FAM", "1 HUSB @I2@", "1 WIFE @I3@", "1 CHIL @I1@",
      "0 @F2@ FAM", "1 HUSB @I2@", "1 CHIL @I1@",
      "0 TRLR", "",
    ].join("\n");

    expect(names(person("@I1@", index(text)).parents)).toEqual([
      "Shared Parent",
      "Other Parent",
    ]);
  });

  it("reports a person with no family as having none", () => {
    const alone = person("@I7@");

    expect(alone.parents).toEqual([]);
    expect(alone.partners).toEqual([]);
    expect(alone.children).toEqual([]);
  });
});

describe("a pointer that leads nowhere", () => {
  it("reports an unresolved child, and resolves its siblings", () => {
    const marie = person("@I1@");

    expect(names(marie.children)).toEqual(["Irène Joliot-Curie", "Ève Curie"]);
    expect(marie.unresolved).toContain("@I99@");
  });

  it("reads a person whose family is not declared, without parents", () => {
    const lost = person("@I8@");

    expect(lost.parents).toEqual([]);
    expect(lost.unresolved).toContain("@F99@");
  });
});

describe("the events a record carries", () => {
  it("reports them in the order the record writes them", () => {
    expect(person("@I1@").events.map((event) => event.tag)).toEqual([
      "BIRT",
      "OCCU",
      "CENS",
      "DEAT",
    ]);
  });

  it("carries a date and a place where the event has them", () => {
    const birth = person("@I1@").events[0];

    expect(birth?.date?.text).toBe("7 NOV 1867");
    expect(birth?.date?.year).toBe(1867);
    expect(birth?.place).toBe("Warsaw, Congress Poland");
  });

  it("carries the event's own payload where it has one", () => {
    const occupation = person("@I1@").events[1];

    expect(occupation?.tag).toBe("OCCU");
    expect(occupation?.value).toBe("Physicist and chemist");
  });

  it("reports an event the record states and says nothing more about", () => {
    const bare = person("@I9@").events.find((event) => event.tag === "DEAT");

    expect(bare).toBeDefined();
    expect(bare?.date).toBeUndefined();
    expect(bare?.place).toBeUndefined();
  });

  it("reports a census, which a list of seven common tags would have dropped", () => {
    expect(person("@I1@").events.map((event) => event.tag)).toContain("CENS");
  });

  it("reports a date it could not read a year from, as written", () => {
    const burial = person("@I9@").events.find((event) => event.tag === "BURI");

    expect(burial?.date?.text).toBe("@#DHEBREW@ 5628");
    expect(burial?.date?.year).toBeUndefined();
  });

  it("reports nothing that is not an event", () => {
    const tags = person("@I1@").events.map((event) => event.tag);

    for (const notAnEvent of ["NAME", "SEX", "FAMC", "FAMS", "SOUR"]) {
      expect(tags, notAnEvent).not.toContain(notAnEvent);
    }
  });
});

describe("what the sidebar filters on", () => {
  it("holds one lowercase string per person, covering every searchable field", () => {
    const marie = index().people.find((row) => row.xref === "@I1@");

    for (const term of [
      "marie", "skłodowska-curie", "maria salomea", "@i1@", "1867", "1934",
      "warsaw",
    ]) {
      expect(marie?.search, term).toContain(term);
    }
    expect(marie?.search).toBe(marie?.search.toLowerCase());
  });
});

describe("the model's independence from its host", () => {
  it("is built from document text alone", () => {
    expect(index().people.length).toBeGreaterThan(0);
  });

  it("names nothing in a reader's language", () => {
    for (const event of person("@I1@").events) {
      expect(event).not.toHaveProperty("label");
      expect(event.tag).toBe(event.tag.toUpperCase());
    }
  });
});

describe("reading paid for once per revision", () => {
  it("builds once while the revision holds, and again when it changes", () => {
    const read = vi.fn((text: string) =>
      new GedcomLanguageService(text),
    );
    const cache = new (class {
      private held?: { revision: string; index: GenealogyIndex };
      at(revision: string, text: string): GenealogyIndex {
        if (this.held?.revision !== revision) {
          this.held = { revision, index: buildIndex(read(text)) };
        }
        return this.held.index;
      }
    })();

    cache.at("r1", FIXTURE);
    cache.at("r1", FIXTURE);
    expect(read).toHaveBeenCalledTimes(1);

    cache.at("r2", FIXTURE);
    expect(read).toHaveBeenCalledTimes(2);
  });
});

describe("the pictures a record points at", () => {
  it("reads a picture through the multimedia record it points at", () => {
    const pictured = person("@I12@");

    expect(pictured.media[0]?.file).toBe("Media/family.svg");
    expect(pictured.portrait?.file).toBe("Media/family.svg");
  });

  it("carries the rectangle the record names within that picture", () => {
    expect(person("@I12@").portrait?.crop).toEqual({
      top: 10,
      left: 20,
      height: 30,
      width: 40,
    });
  });

  it("carries the caption the record gives it", () => {
    expect(person("@I12@").portrait?.title).toBe("Second from the left");
  });

  it("reads a picture the record names on the spot", () => {
    expect(person("@I13@").portrait?.file).toBe("Media/inline.jpg");
  });

  it("reports what is not an image, and does not make it the portrait", () => {
    const files = person("@I12@").media.map((one) => one.file);

    expect(files).toContain("Media/interview.mp3");
    expect(person("@I12@").portrait?.file).not.toBe("Media/interview.mp3");
  });

  it("takes the first image, not the first picture of any kind", () => {
    const sounded = person("@I15@");

    expect(sounded.media[0]?.file).toBe("Media/interview.mp3");
    expect(sounded.portrait?.file).toBe("Media/portrait.png");
  });

  it("refuses a rectangle the record states only part of", () => {
    expect(person("@I16@").portrait?.crop).toBeUndefined();
    expect(person("@I16@").portrait?.file).toBe("Media/portrait.png");
  });

  it("reports an unresolved multimedia pointer without losing the rest", () => {
    const pictured = person("@I12@");

    expect(pictured.unresolved).toContain("@O9@");
    expect(pictured.media).toHaveLength(2);
  });

  it("has no portrait for a person whose record names no picture", () => {
    expect(person("@I1@").portrait).toBeUndefined();
    expect(person("@I1@").media).toEqual([]);
  });

  it("reports a remote picture as the document wrote it, fetching nothing", () => {
    expect(person("@I14@").portrait?.file).toBe(
      "https://example.org/portrait.jpg",
    );
  });

  it("reads nothing about what is on disk", () => {
    expect(person("@I12@").portrait).not.toHaveProperty("width");
    expect(person("@I12@").portrait).not.toHaveProperty("exists");
  });
});

describe("where each thing is stated in the file", () => {
  const line = (text: string): number => FIXTURE.split("\n").indexOf(text);

  it("reports the lines of a birth, from its own line to the last beneath it", () => {
    const birth = person("@I1@").events[0];
    const opens = line("1 BIRT");

    expect(birth?.range.start.line).toBe(opens);
    expect(birth?.range.end.line).toBe(opens + 2);
  });

  it("reports the lines of a record, up to the next record", () => {
    const record = person("@I1@").range;

    expect(record.start.line).toBe(line("0 @I1@ INDI"));
    expect(record.end.line).toBe(line("0 @I2@ INDI") - 1);
  });
});

describe("multimedia records and the records that link them", () => {
  const service = new GedcomLanguageService(CURIE);
  const curie = buildIndex(service);

  it("reports a photograph's file, format and title, and counts the two people who link it", () => {
    const photo = curie.media("@O5@");

    expect([photo?.file, photo?.form, photo?.title]).toEqual(["Media/curie-family-1908.svg", "image/svg+xml", "The Curie family, about 1908"]);
    expect(curie.linkedFrom("@O5@")).toBe(2);
  });

  it("counts no record linking a multimedia record nobody links", () => {
    expect(curie.linkedFrom("@O7@")).toBe(0);
  });

  it("places each picture where the language service answers for its link", () => {
    const [portrait, family] = curie.person("@I1@")?.media ?? [];

    expect(portrait && service.getMediaAt(portrait.at)?.targetText)
      .toBe("Media/marie-sklodowska-curie.svg");
    expect(family && service.getMediaAt(family.at)?.crop)
      .toEqual({ top: 40, left: 30, height: 240, width: 130 });
  });
});

describe("the records of the other kinds", () => {
  const curie = curieIndex();

  it("lists the media, notes, repositories and other records of curie.ged in the file's order", () => {
    expect(curie.lists.media).toEqual(["@O1@", "@O2@", "@O3@", "@O5@", "@O6@", "@O7@", "@O4@"]);
    expect(curie.lists.notes).toEqual(["@N1@", "@N2@"]);
    expect(curie.lists.repositories).toEqual(["@R1@", "@R2@"]);
    expect(curie.lists.other).toEqual([HEADER_ID, "@U1@"]);
  });

  it("gives the header's lines under its own id", () => {
    expect(curie.record(HEADER_ID)?.children.find((line) => line.tag === "SUBM")?.pointer).toBe("@U1@");
  });

  it("lists a 5.5.1 submission and a record of the file's own among the other records, and no trailer", () => {
    const index = indexOf([
      "0 HEAD", "1 GEDC", "2 VERS 5.5.1", "2 FORM LINEAGE-LINKED", "1 CHAR UTF-8",
      "0 @SUB1@ SUBN", "0 @X1@ _PLAN", "1 NAME Research plan", "0 _LOOSE", "0 @N1@ NOTE Te", "1 CONC xt", "0 TRLR",
    ].join("\n"));

    expect(index.lists.other).toEqual([HEADER_ID, "@SUB1@", "@X1@"]);
    expect(index.lists.notes).toEqual(["@N1@"]);
    expect(index.record("@N1@")?.text).toBe("Text");
  });

  it("reads the value of a record of the file's own during the pass", () => {
    const index = indexOf(["0 HEAD", "1 GEDC", "2 VERS 7.0", "0 @P1@ _PLAN Custom value", "0 TRLR"].join("\n"));

    expect(index.record("@P1@")?.text).toBe("Custom value");
  });
});

describe("the records that point at a record", () => {
  const counted = (): GenealogyIndex =>
    indexOf([
      "0 HEAD", "1 GEDC", "2 VERS 7.0", "1 SUBM @U1@",
      "0 @U1@ SUBM",
      "0 @I1@ INDI", "1 SNOTE @N1@", "1 BIRT", "2 SOUR @S1@", "3 SNOTE @N1@", "1 SNOTE @VOID@",
      "0 @F1@ FAM", "1 SNOTE @N1@", "1 NOTE see", "2 CONT @N1@",
      "0 @N1@ SNOTE Text", "1 SNOTE @N1@",
      "0 @S1@ SOUR", "1 REPO @R1@",
      "0 @S2@ SOUR", "1 REPO @R1@", "1 NOTE x", "1 REPO @R1@",
      "0 @R1@ REPO", "1 NAME Archive",
      "0 TRLR",
    ].join("\n"));

  it("counts a record once however many of its lines point, and leaves out itself and continuations", () => {
    expect(counted().linkedFrom("@N1@")).toBe(2);
  });

  it("counts the header among the records", () => {
    expect(counted().linkedFrom("@U1@")).toBe(1);
    expect(curieIndex().linkedFrom("@U1@")).toBe(1);
  });

  it("counts no void pointer", () => {
    expect(counted().linkedFrom("@VOID@")).toBe(0);
  });

  it("counts the source records that point at a repository", () => {
    expect(counted().sourcesOf("@R1@")).toBe(2);
    expect(counted().sourcesOf("@N1@")).toBe(0);
    expect(curieIndex().sourcesOf("@R1@")).toBe(2);
    expect(curieIndex().linkedFrom("@O5@")).toBe(2);
  });

  it("walks the lines once, when a count is first asked for, for every count of the revision", () => {
    const symbols = new GedcomLanguageService(CURIE).getDocumentSymbols();
    const reads = vi.fn();
    const watched = (line: (typeof symbols)[number]): typeof line => {
      const children = line.children.map(watched);
      return Object.defineProperty({ ...line }, "children", {
        get: () => {
          reads();
          return children;
        },
      });
    };
    const service = new GedcomLanguageService(CURIE);
    const index = buildIndex({
      getDocumentSymbols: () => symbols.map(watched),
      readDate: (date) => service.readDate(date),
      describeStructure: (at) => service.describeStructure(at),
    });
    reads.mockClear();

    index.linkedFrom("@N1@");
    const walked = reads.mock.calls.length;
    for (const xref of [...index.lists.notes, ...index.lists.media, ...index.lists.other]) {
      index.linkedFrom(xref);
      index.sourcesOf(xref);
    }

    expect(walked).toBeGreaterThan(0);
    expect(reads.mock.calls.length).toBe(walked);
  });
});

describe("the layout record", () => {
  const record = [
    "0 @DMR_LAYOUT@ _DMR_LAYOUT",
    "1 _VERS 1",
    "1 _CARD @I1@",
    "2 _POS 1 2",
    "1 _CARD @I2@",
    "2 _POS 3 4",
    "1 _FAM @F1@",
    "2 _POS 2 1",
    "0 TRLR",
  ].join("\n");
  const arranged = (): GenealogyIndex => indexOf(CURIE.replace("0 TRLR", record));

  it("is read onto the index", () => {
    expect(arranged().arrangement?.cards.get("@I1@")).toEqual([1, 2]);
    expect(arranged().arrangement?.nodes.get("@F1@")).toEqual([2, 1]);
    expect(curieIndex().arrangement).toBeNull();
  });

  it("leaves the other records, the counts and the lookups as the file without it has them", () => {
    const plain = curieIndex();
    const index = arranged();

    expect(index.lists).toEqual(plain.lists);
    for (const xref of ["@I1@", "@I2@", "@F1@", "@U1@", "@N1@"]) {
      expect(index.linkedFrom(xref), xref).toBe(plain.linkedFrom(xref));
    }
    expect(index.record("@DMR_LAYOUT@")).toBeUndefined();
  });

  it("hides the record under a tag the file maps to the URI, and reads it", () => {
    const text = CURIE
      .replace("2 VERS 7.0", "2 VERS 7.0\n1 SCHMA\n2 TAG _DL https://domorium.com/gedcom/layout/v1")
      .replace("0 TRLR", "0 @X@ _DL\n1 _VERS 1\n1 _CARD @I1@\n2 _POS 1 2\n0 TRLR");
    const index = indexOf(text);

    expect(index.arrangement?.cards.get("@I1@")).toEqual([1, 2]);
    expect(index.lists.other).toEqual(curieIndex().lists.other);
    expect(index.record("@X@")).toBeUndefined();
  });
});
