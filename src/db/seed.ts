import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb } from "./index";
import {
  bouts,
  events,
  fighters,
  leagueMembers,
  leagues,
  predictions,
  scoringRules,
  seasons,
  users,
  weightClasses,
} from "./schema";
import { hashPassword, generateInviteCode } from "@/lib/auth";
import { recalculateEventScores } from "@/lib/recalculate";

async function seed() {
  const db = getDb();
  console.log("🥊 Seeding OctagonPick UFC Predictions database...");

  // 1. Season
  const [season] = await db
    .insert(seasons)
    .values({
      year: 2026,
      name: "UFC 2026–2027 Official Season",
      isActive: true,
    })
    .onConflictDoUpdate({
      target: seasons.year,
      set: { isActive: true },
    })
    .returning();

  // 2. Scoring Rules
  await db
    .insert(scoringRules)
    .values({
      seasonId: season.id,
      winnerPoints: 5,
      methodPoints: 3,
      roundPoints: 2,
      mainEventMultiplier: 2.0,
      titleFightMultiplier: 1.5,
      lockOfNightMultiplier: 2.0,
      maxLocksPerEvent: 1,
    })
    .onConflictDoNothing();

  // 3. Weight Classes (all official Men's, Women's, and Catchweight divisions)
  const wcData = [
    { slug: "heavyweight", nameEs: "Peso Pesado", nameEn: "Heavyweight", gender: "M" as const, limitLbs: 265, sortOrder: 1 },
    { slug: "light-heavyweight", nameEs: "Peso Semipesado", nameEn: "Light Heavyweight", gender: "M" as const, limitLbs: 205, sortOrder: 2 },
    { slug: "middleweight", nameEs: "Peso Mediano", nameEn: "Middleweight", gender: "M" as const, limitLbs: 185, sortOrder: 3 },
    { slug: "welterweight", nameEs: "Peso Wélter", nameEn: "Welterweight", gender: "M" as const, limitLbs: 170, sortOrder: 4 },
    { slug: "lightweight", nameEs: "Peso Ligero", nameEn: "Lightweight", gender: "M" as const, limitLbs: 155, sortOrder: 5 },
    { slug: "featherweight", nameEs: "Peso Pluma", nameEn: "Featherweight", gender: "M" as const, limitLbs: 145, sortOrder: 6 },
    { slug: "bantamweight", nameEs: "Peso Gallo", nameEn: "Bantamweight", gender: "M" as const, limitLbs: 135, sortOrder: 7 },
    { slug: "flyweight", nameEs: "Peso Mosca", nameEn: "Flyweight", gender: "M" as const, limitLbs: 125, sortOrder: 8 },
    { slug: "womens-bantamweight", nameEs: "Peso Gallo Femenino", nameEn: "Women's Bantamweight", gender: "F" as const, limitLbs: 135, sortOrder: 9 },
    { slug: "womens-flyweight", nameEs: "Peso Mosca Femenino", nameEn: "Women's Flyweight", gender: "F" as const, limitLbs: 125, sortOrder: 10 },
    { slug: "womens-strawweight", nameEs: "Peso Paja Femenino", nameEn: "Women's Strawweight", gender: "F" as const, limitLbs: 115, sortOrder: 11 },
    { slug: "catchweight", nameEs: "Peso Pactado (Catchweight)", nameEn: "Catchweight", gender: "CATCHWEIGHT" as const, limitLbs: 160, sortOrder: 12 },
  ];

  const wcMap = new Map<string, string>();
  for (const wc of wcData) {
    const [row] = await db
      .insert(weightClasses)
      .values(wc)
      .onConflictDoUpdate({
        target: weightClasses.slug,
        set: { nameEs: wc.nameEs, nameEn: wc.nameEn, limitLbs: wc.limitLbs },
      })
      .returning();
    wcMap.set(wc.slug, row.id);
  }

  // 4. Fighters (accurate real-world UFC 2026/2027 roster stats)
  const fighterData = [
    // UFC 335 (Completed Dec 12, 2026)
    { slug: "diego-lopes", fullName: "Diego Lopes", nickname: "El Brasileño", countryCode: "BR", wc: "lightweight", isChampion: false, ranking: 3, wins: 27, losses: 6, draws: 0, noContests: 0, heightCm: 180, reachCm: 184, stance: "Orthodox" as const, recentForm: "WWWWW", avatarColor: "#DC2626" },
    { slug: "charles-oliveira", fullName: "Charles Oliveira", nickname: "Do Bronx", countryCode: "BR", wc: "lightweight", isChampion: false, ranking: 2, wins: 35, losses: 11, draws: 0, noContests: 1, heightCm: 178, reachCm: 188, stance: "Orthodox" as const, recentForm: "WLWWL", avatarColor: "#D97706" },
    { slug: "alex-pereira", fullName: "Alex Pereira", nickname: "Poatan", countryCode: "BR", wc: "heavyweight", isChampion: false, ranking: 2, wins: 13, losses: 2, draws: 0, noContests: 0, heightCm: 193, reachCm: 201, stance: "Orthodox" as const, recentForm: "WWWWW", avatarColor: "#B91C1C" },
    { slug: "sergei-pavlovich", fullName: "Sergei Pavlovich", nickname: null, countryCode: "RU", wc: "heavyweight", isChampion: false, ranking: 4, wins: 19, losses: 4, draws: 0, noContests: 0, heightCm: 191, reachCm: 213, stance: "Southpaw" as const, recentForm: "WLLWL", avatarColor: "#2563EB" },
    { slug: "brandon-moreno", fullName: "Brandon Moreno", nickname: "The Assassin Baby", countryCode: "MX", wc: "flyweight", isChampion: false, ranking: 2, wins: 23, losses: 8, draws: 2, noContests: 0, heightCm: 170, reachCm: 178, stance: "Orthodox" as const, recentForm: "LLWWW", avatarColor: "#16A34A" },
    { slug: "charles-johnson", fullName: "Charles Johnson", nickname: "InnerG", countryCode: "US", wc: "flyweight", isChampion: false, ranking: 11, wins: 17, losses: 7, draws: 0, noContests: 0, heightCm: 175, reachCm: 178, stance: "Switch" as const, recentForm: "WWWWL", avatarColor: "#4F46E5" },
    { slug: "kayla-harrison", fullName: "Kayla Harrison", nickname: null, countryCode: "US", wc: "womens-bantamweight", isChampion: true, ranking: 0, wins: 20, losses: 1, draws: 0, noContests: 0, heightCm: 173, reachCm: 168, stance: "Southpaw" as const, recentForm: "WWWWW", avatarColor: "#CA8A04" },
    { slug: "julianna-pena", fullName: "Julianna Peña", nickname: "The Venezuelan Vixen", countryCode: "US", wc: "womens-bantamweight", isChampion: false, ranking: 1, wins: 12, losses: 6, draws: 0, noContests: 0, heightCm: 168, reachCm: 175, stance: "Orthodox" as const, recentForm: "WLWWL", avatarColor: "#9333EA" },

    // UFC Fight Night Dallas (Jan 16, 2027)
    { slug: "yair-rodriguez", fullName: "Yair Rodríguez", nickname: "El Pantera", countryCode: "MX", wc: "featherweight", isChampion: false, ranking: 4, wins: 20, losses: 5, draws: 0, noContests: 1, heightCm: 180, reachCm: 180, stance: "Orthodox" as const, recentForm: "WWLLW", avatarColor: "#DC2626" },
    { slug: "steve-garcia", fullName: "Steve Garcia", nickname: "Mean Machine", countryCode: "US", wc: "featherweight", isChampion: false, ranking: 10, wins: 18, losses: 5, draws: 0, noContests: 0, heightCm: 183, reachCm: 191, stance: "Southpaw" as const, recentForm: "WWWWW", avatarColor: "#2563EB" },
    { slug: "daniel-rodriguez", fullName: "Daniel Rodriguez", nickname: "D-Rod", countryCode: "US", wc: "welterweight", isChampion: false, ranking: 15, wins: 19, losses: 5, draws: 0, noContests: 0, heightCm: 185, reachCm: 188, stance: "Southpaw" as const, recentForm: "LLWWW", avatarColor: "#B91C1C" },
    { slug: "roberto-soldic", fullName: "Roberto Soldić", nickname: "Robocop", countryCode: "HR", wc: "welterweight", isChampion: false, ranking: null, wins: 21, losses: 4, draws: 0, noContests: 1, heightCm: 180, reachCm: 188, stance: "Southpaw" as const, recentForm: "WWLNW", avatarColor: "#0284C7" },
    { slug: "geoff-neal", fullName: "Geoff Neal", nickname: "Handz of Steel", countryCode: "US", wc: "welterweight", isChampion: false, ranking: 9, wins: 16, losses: 6, draws: 0, noContests: 0, heightCm: 180, reachCm: 191, stance: "Southpaw" as const, recentForm: "WLLWL", avatarColor: "#DC2626" },
    { slug: "chris-curtis", fullName: "Chris Curtis", nickname: "The Action Man", countryCode: "US", wc: "welterweight", isChampion: false, ranking: 14, wins: 31, losses: 12, draws: 0, noContests: 1, heightCm: 178, reachCm: 191, stance: "Southpaw" as const, recentForm: "LWLLW", avatarColor: "#3B82F6" },
    { slug: "chidi-njokuani", fullName: "Chidi Njokuani", nickname: "Chidi Bang Bang", countryCode: "US", wc: "welterweight", isChampion: false, ranking: null, wins: 25, losses: 10, draws: 0, noContests: 1, heightCm: 191, reachCm: 203, stance: "Orthodox" as const, recentForm: "LLWWW", avatarColor: "#EA580C" },
    { slug: "ignacio-bahamondes", fullName: "Ignacio Bahamondes", nickname: "La Jaula", countryCode: "CL", wc: "welterweight", isChampion: false, ranking: null, wins: 17, losses: 5, draws: 0, noContests: 0, heightCm: 191, reachCm: 191, stance: "Orthodox" as const, recentForm: "LWWWW", avatarColor: "#0D9488" },

    // UFC 336 Toronto (Jan 30, 2027)
    { slug: "joshua-van", fullName: "Joshua Van", nickname: "The Fearless", countryCode: "MM", wc: "flyweight", isChampion: true, ranking: 0, wins: 18, losses: 2, draws: 0, noContests: 0, heightCm: 165, reachCm: 165, stance: "Orthodox" as const, recentForm: "WWWWW", avatarColor: "#D4AF37" },
    { slug: "manel-kape", fullName: "Manel Kape", nickname: "Starboy", countryCode: "PT", wc: "flyweight", isChampion: false, ranking: 1, wins: 21, losses: 7, draws: 0, noContests: 0, heightCm: 165, reachCm: 173, stance: "Southpaw" as const, recentForm: "WWLWW", avatarColor: "#2563EB" },
    { slug: "carlos-prates", fullName: "Carlos Prates", nickname: "The Nightmare", countryCode: "BR", wc: "welterweight", isChampion: false, ranking: 5, wins: 22, losses: 6, draws: 0, noContests: 0, heightCm: 185, reachCm: 198, stance: "Southpaw" as const, recentForm: "WWWWW", avatarColor: "#DC2626" },
    { slug: "michael-morales", fullName: "Michael Morales", nickname: null, countryCode: "EC", wc: "welterweight", isChampion: false, ranking: 6, wins: 18, losses: 0, draws: 0, noContests: 0, heightCm: 183, reachCm: 201, stance: "Orthodox" as const, recentForm: "WWWWW", avatarColor: "#EAB308" },
    { slug: "gable-steveson", fullName: "Gable Steveson", nickname: null, countryCode: "US", wc: "heavyweight", isChampion: false, ranking: null, wins: 4, losses: 0, draws: 0, noContests: 0, heightCm: 185, reachCm: 193, stance: "Orthodox" as const, recentForm: "WWWW", avatarColor: "#DC2626" },
    { slug: "terrance-chatman", fullName: "Terrance Chatman", nickname: null, countryCode: "US", wc: "heavyweight", isChampion: false, ranking: null, wins: 9, losses: 2, draws: 0, noContests: 0, heightCm: 191, reachCm: 198, stance: "Orthodox" as const, recentForm: "WWLWW", avatarColor: "#1D4ED8" },
    { slug: "petr-yan", fullName: "Petr Yan", nickname: "No Mercy", countryCode: "RU", wc: "bantamweight", isChampion: true, ranking: 0, wins: 21, losses: 5, draws: 0, noContests: 0, heightCm: 170, reachCm: 170, stance: "Switch" as const, recentForm: "LWWWW", avatarColor: "#D4AF37" },
    { slug: "umar-nurmagomedov", fullName: "Umar Nurmagomedov", nickname: "Young Eagle", countryCode: "RU", wc: "bantamweight", isChampion: false, ranking: 1, wins: 19, losses: 1, draws: 0, noContests: 0, heightCm: 173, reachCm: 175, stance: "Orthodox" as const, recentForm: "WWWLW", avatarColor: "#0EA5E9" },

    // UFC 337 Orlando (Feb 20, 2027)
    { slug: "sean-strickland", fullName: "Sean Strickland", nickname: "Tarzan", countryCode: "US", wc: "middleweight", isChampion: true, ranking: 0, wins: 31, losses: 7, draws: 0, noContests: 0, heightCm: 185, reachCm: 193, stance: "Orthodox" as const, recentForm: "LWWLW", avatarColor: "#D4AF37" },
    { slug: "nassourdine-imavov", fullName: "Nassourdine Imavov", nickname: "The Sniper", countryCode: "FR", wc: "middleweight", isChampion: false, ranking: 1, wins: 17, losses: 4, draws: 0, noContests: 1, heightCm: 191, reachCm: 191, stance: "Orthodox" as const, recentForm: "WWWWW", avatarColor: "#2563EB" },
    { slug: "islam-makhachev", fullName: "Islam Makhachev", nickname: null, countryCode: "RU", wc: "welterweight", isChampion: true, ranking: 0, wins: 29, losses: 1, draws: 0, noContests: 0, heightCm: 178, reachCm: 179, stance: "Southpaw" as const, recentForm: "WWWWW", avatarColor: "#D4AF37" },
    { slug: "justin-gaethje", fullName: "Justin Gaethje", nickname: "The Highlight", countryCode: "US", wc: "lightweight", isChampion: true, ranking: 0, wins: 28, losses: 5, draws: 0, noContests: 0, heightCm: 180, reachCm: 178, stance: "Orthodox" as const, recentForm: "WWLWW", avatarColor: "#DC2626" },
  ];

  const fMap = new Map<string, string>();
  for (const f of fighterData) {
    const [row] = await db
      .insert(fighters)
      .values({
        slug: f.slug,
        fullName: f.fullName,
        nickname: f.nickname,
        countryCode: f.countryCode,
        weightClassId: wcMap.get(f.wc)!,
        isChampion: f.isChampion,
        ranking: f.ranking,
        wins: f.wins,
        losses: f.losses,
        draws: f.draws,
        noContests: f.noContests,
        heightCm: f.heightCm,
        reachCm: f.reachCm,
        stance: f.stance,
        recentForm: f.recentForm,
        avatarColor: f.avatarColor,
      })
      .onConflictDoUpdate({
        target: fighters.slug,
        set: {
          wins: f.wins,
          losses: f.losses,
          isChampion: f.isChampion,
          ranking: f.ranking,
          recentForm: f.recentForm,
        },
      })
      .returning();
    fMap.set(f.slug, row.id);
  }

  // 5. Users (Personal Admin + Competitive Demo Players)
  const adminHash = await hashPassword("AdminUFC2026!");
  const playerHash = await hashPassword("Fighter2026!");

  const userSpecs = [
    { email: "victor@octagonpick.app", username: "victor", displayName: "Víctor González", passwordHash: adminHash, role: "ADMIN" as const },
    { email: "carlos.mma@octagonpick.app", username: "carlos_mma", displayName: "Carlos Ramírez", passwordHash: playerHash, role: "PLAYER" as const },
    { email: "sofia.octagon@octagonpick.app", username: "sofia_ufc", displayName: "Sofía Morales", passwordHash: playerHash, role: "PLAYER" as const },
    { email: "diego.ko@octagonpick.app", username: "diego_ko", displayName: "Diego Torres", passwordHash: playerHash, role: "PLAYER" as const },
  ];

  const uMap = new Map<string, string>();
  for (const u of userSpecs) {
    const [row] = await db
      .insert(users)
      .values(u)
      .onConflictDoUpdate({
        target: users.email,
        set: { displayName: u.displayName, role: u.role },
      })
      .returning();
    uMap.set(u.username, row.id);
  }

  // 6. Events
  // Event 1: UFC 335 (COMPLETED - Dec 12, 2026)
  const [ufc335] = await db
    .insert(events)
    .values({
      seasonId: season.id,
      slug: "ufc-335-oliveira-vs-lopes",
      name: "UFC 335: Oliveira vs. Lopes",
      shortName: "UFC 335",
      eventType: "PPV",
      venue: "T-Mobile Arena",
      city: "Las Vegas, NV",
      country: "USA",
      bannerImage: "/images/hero-octagon.jpg",
      eventDate: new Date("2026-12-13T03:00:00Z"),
      locksAt: new Date("2026-12-13T02:45:00Z"),
      status: "COMPLETED",
    })
    .onConflictDoUpdate({
      target: events.slug,
      set: { status: "COMPLETED" },
    })
    .returning();

  // Event 2: UFC Fight Night Dallas (UPCOMING - Jan 16, 2027)
  const [ufcDallas] = await db
    .insert(events)
    .values({
      seasonId: season.id,
      slug: "ufc-fight-night-rodriguez-vs-garcia",
      name: "UFC Fight Night: Rodríguez vs. Garcia",
      shortName: "UFC Dallas",
      eventType: "FIGHT_NIGHT",
      venue: "American Airlines Center",
      city: "Dallas, TX",
      country: "USA",
      bannerImage: "/images/mma-gloves.jpg",
      eventDate: new Date("2027-01-17T01:00:00Z"),
      locksAt: new Date("2027-01-17T00:45:00Z"),
      status: "UPCOMING",
    })
    .onConflictDoUpdate({
      target: events.slug,
      set: { status: "UPCOMING" },
    })
    .returning();

  // Event 3: UFC 336 Toronto (UPCOMING PPV - Jan 30, 2027)
  const [ufc336] = await db
    .insert(events)
    .values({
      seasonId: season.id,
      slug: "ufc-336-van-vs-kape",
      name: "UFC 336: Van vs. Kape",
      shortName: "UFC 336",
      eventType: "PPV",
      venue: "Scotiabank Arena",
      city: "Toronto, ON",
      country: "Canada",
      bannerImage: "/images/hero-octagon.jpg",
      eventDate: new Date("2027-01-31T03:00:00Z"),
      locksAt: new Date("2027-01-31T02:45:00Z"),
      status: "UPCOMING",
    })
    .onConflictDoUpdate({
      target: events.slug,
      set: { status: "UPCOMING" },
    })
    .returning();

  // Event 4: UFC 337 Orlando (UPCOMING PPV - Feb 20, 2027)
  const [ufc337] = await db
    .insert(events)
    .values({
      seasonId: season.id,
      slug: "ufc-337-strickland-vs-imavov-2",
      name: "UFC 337: Strickland vs. Imavov 2",
      shortName: "UFC 337",
      eventType: "PPV",
      venue: "Kia Center",
      city: "Orlando, FL",
      country: "USA",
      bannerImage: "/images/championship-belt.jpg",
      eventDate: new Date("2027-02-21T03:00:00Z"),
      locksAt: new Date("2027-02-21T02:45:00Z"),
      status: "UPCOMING",
    })
    .onConflictDoUpdate({
      target: events.slug,
      set: { status: "UPCOMING" },
    })
    .returning();

  // 7. Helper to idempotently insert bouts for an event if empty
  async function ensureBouts(
    eventId: string,
    boutList: Array<{
      wc: string;
      red: string;
      blue: string;
      segment: "MAIN_EVENT" | "CO_MAIN" | "MAIN_CARD" | "PRELIMS" | "EARLY_PRELIMS";
      boutOrder: number;
      scheduledRounds: number;
      isTitleFight: boolean;
      isInterimTitle?: boolean;
      status?: "SCHEDULED" | "CANCELLED" | "NO_CONTEST" | "DRAW" | "COMPLETED";
      winner?: string | null;
      resultMethod?: "KO_TKO" | "SUBMISSION" | "DECISION" | "DQ" | null;
      resultRound?: number | null;
      resultTime?: string | null;
      resultNotes?: string | null;
    }>
  ) {
    const existing = await db
      .select()
      .from(bouts)
      .where(eq(bouts.eventId, eventId));
    if (existing.length > 0) return existing;

    const inserted = [];
    for (const b of boutList) {
      const [row] = await db
        .insert(bouts)
        .values({
          eventId,
          weightClassId: wcMap.get(b.wc)!,
          redFighterId: fMap.get(b.red)!,
          blueFighterId: fMap.get(b.blue)!,
          segment: b.segment,
          boutOrder: b.boutOrder,
          scheduledRounds: b.scheduledRounds,
          isTitleFight: b.isTitleFight,
          isInterimTitle: b.isInterimTitle ?? false,
          status: b.status ?? "SCHEDULED",
          winnerFighterId: b.winner ? fMap.get(b.winner)! : null,
          resultMethod: b.resultMethod ?? null,
          resultRound: b.resultRound ?? null,
          resultTime: b.resultTime ?? null,
          resultNotes: b.resultNotes ?? null,
        })
        .returning();
      inserted.push(row);
    }
    return inserted;
  }

  // UFC 335 Bouts (Real Official Results - Dec 12, 2026)
  const ufc335Bouts = await ensureBouts(ufc335.id, [
    {
      wc: "lightweight",
      red: "charles-oliveira",
      blue: "diego-lopes",
      segment: "MAIN_EVENT",
      boutOrder: 1,
      scheduledRounds: 5,
      isTitleFight: true,
      status: "COMPLETED",
      winner: "diego-lopes",
      resultMethod: "KO_TKO",
      resultRound: 1,
      resultTime: "0:58",
      resultNotes: "KO (Left Hook) — BMF Title Bout",
    },
    {
      wc: "heavyweight",
      red: "alex-pereira",
      blue: "sergei-pavlovich",
      segment: "CO_MAIN",
      boutOrder: 2,
      scheduledRounds: 3,
      isTitleFight: false,
      status: "COMPLETED",
      winner: "alex-pereira",
      resultMethod: "KO_TKO",
      resultRound: 2,
      resultTime: "2:28",
      resultNotes: "KO (Left Hook & Punches)",
    },
    {
      wc: "flyweight",
      red: "brandon-moreno",
      blue: "charles-johnson",
      segment: "MAIN_CARD",
      boutOrder: 3,
      scheduledRounds: 3,
      isTitleFight: false,
      status: "COMPLETED",
      winner: "brandon-moreno",
      resultMethod: "DECISION",
      resultRound: 3,
      resultTime: "5:00",
      resultNotes: "Unanimous Decision (29-28, 29-28, 30-27)",
    },
    {
      wc: "womens-bantamweight",
      red: "kayla-harrison",
      blue: "julianna-pena",
      segment: "PRELIMS",
      boutOrder: 4,
      scheduledRounds: 5,
      isTitleFight: true,
      status: "COMPLETED",
      winner: "kayla-harrison",
      resultMethod: "SUBMISSION",
      resultRound: 2,
      resultTime: "4:12",
      resultNotes: "Submission (Kimura)",
    },
  ]);

  // UFC Fight Night Dallas Bouts (Jan 16, 2027)
  await ensureBouts(ufcDallas.id, [
    {
      wc: "featherweight",
      red: "yair-rodriguez",
      blue: "steve-garcia",
      segment: "MAIN_EVENT",
      boutOrder: 1,
      scheduledRounds: 5,
      isTitleFight: false,
    },
    {
      wc: "welterweight",
      red: "daniel-rodriguez",
      blue: "roberto-soldic",
      segment: "CO_MAIN",
      boutOrder: 2,
      scheduledRounds: 3,
      isTitleFight: false,
    },
    {
      wc: "welterweight",
      red: "geoff-neal",
      blue: "chris-curtis",
      segment: "MAIN_CARD",
      boutOrder: 3,
      scheduledRounds: 3,
      isTitleFight: false,
    },
    {
      wc: "welterweight",
      red: "chidi-njokuani",
      blue: "ignacio-bahamondes",
      segment: "PRELIMS",
      boutOrder: 4,
      scheduledRounds: 3,
      isTitleFight: false,
    },
  ]);

  // UFC 336 Toronto Bouts (Jan 30, 2027)
  await ensureBouts(ufc336.id, [
    {
      wc: "flyweight",
      red: "joshua-van",
      blue: "manel-kape",
      segment: "MAIN_EVENT",
      boutOrder: 1,
      scheduledRounds: 5,
      isTitleFight: true,
    },
    {
      wc: "welterweight",
      red: "carlos-prates",
      blue: "michael-morales",
      segment: "CO_MAIN",
      boutOrder: 2,
      scheduledRounds: 5,
      isTitleFight: true,
      isInterimTitle: true,
    },
    {
      wc: "heavyweight",
      red: "gable-steveson",
      blue: "terrance-chatman",
      segment: "MAIN_CARD",
      boutOrder: 3,
      scheduledRounds: 3,
      isTitleFight: false,
    },
    {
      wc: "bantamweight",
      red: "petr-yan",
      blue: "umar-nurmagomedov",
      segment: "PRELIMS",
      boutOrder: 4,
      scheduledRounds: 3,
      isTitleFight: false,
    },
  ]);

  // UFC 337 Orlando Bouts (Feb 20, 2027)
  await ensureBouts(ufc337.id, [
    {
      wc: "middleweight",
      red: "sean-strickland",
      blue: "nassourdine-imavov",
      segment: "MAIN_EVENT",
      boutOrder: 1,
      scheduledRounds: 5,
      isTitleFight: true,
    },
    {
      wc: "welterweight",
      red: "islam-makhachev",
      blue: "justin-gaethje",
      segment: "CO_MAIN",
      boutOrder: 2,
      scheduledRounds: 5,
      isTitleFight: true,
    },
  ]);

  // 8. Seed Predictions for Completed UFC 335 so Rankings & Accuracy work immediately
  const existingPreds = await db
    .select()
    .from(predictions)
    .where(eq(predictions.eventId, ufc335.id));

  if (existingPreds.length === 0 && ufc335Bouts.length >= 4) {
    const [bMain, bCo, bMoreno, bKayla] = ufc335Bouts;
    const victorId = uMap.get("victor")!;
    const carlosId = uMap.get("carlos_mma")!;
    const sofiaId = uMap.get("sofia_ufc")!;
    const diegoId = uMap.get("diego_ko")!;

    await db.insert(predictions).values([
      // Víctor (Personal Admin) — Sharp picks!
      { userId: victorId, eventId: ufc335.id, boutId: bMain.id, predictedWinnerId: fMap.get("diego-lopes")!, predictedMethod: "KO_TKO", predictedRound: 1, isLockOfNight: false },
      { userId: victorId, eventId: ufc335.id, boutId: bCo.id, predictedWinnerId: fMap.get("alex-pereira")!, predictedMethod: "KO_TKO", predictedRound: 2, isLockOfNight: true },
      { userId: victorId, eventId: ufc335.id, boutId: bMoreno.id, predictedWinnerId: fMap.get("brandon-moreno")!, predictedMethod: "DECISION", predictedRound: null, isLockOfNight: false },
      { userId: victorId, eventId: ufc335.id, boutId: bKayla.id, predictedWinnerId: fMap.get("kayla-harrison")!, predictedMethod: "SUBMISSION", predictedRound: 2, isLockOfNight: false },

      // Sofía — Strong runner-up
      { userId: sofiaId, eventId: ufc335.id, boutId: bMain.id, predictedWinnerId: fMap.get("diego-lopes")!, predictedMethod: "KO_TKO", predictedRound: 2, isLockOfNight: false },
      { userId: sofiaId, eventId: ufc335.id, boutId: bCo.id, predictedWinnerId: fMap.get("alex-pereira")!, predictedMethod: "KO_TKO", predictedRound: 2, isLockOfNight: true },
      { userId: sofiaId, eventId: ufc335.id, boutId: bMoreno.id, predictedWinnerId: fMap.get("brandon-moreno")!, predictedMethod: "DECISION", predictedRound: null, isLockOfNight: false },
      { userId: sofiaId, eventId: ufc335.id, boutId: bKayla.id, predictedWinnerId: fMap.get("kayla-harrison")!, predictedMethod: "DECISION", predictedRound: null, isLockOfNight: false },

      // Carlos
      { userId: carlosId, eventId: ufc335.id, boutId: bMain.id, predictedWinnerId: fMap.get("charles-oliveira")!, predictedMethod: "SUBMISSION", predictedRound: 2, isLockOfNight: true },
      { userId: carlosId, eventId: ufc335.id, boutId: bCo.id, predictedWinnerId: fMap.get("alex-pereira")!, predictedMethod: "KO_TKO", predictedRound: 1, isLockOfNight: false },
      { userId: carlosId, eventId: ufc335.id, boutId: bMoreno.id, predictedWinnerId: fMap.get("brandon-moreno")!, predictedMethod: "DECISION", predictedRound: null, isLockOfNight: false },
      { userId: carlosId, eventId: ufc335.id, boutId: bKayla.id, predictedWinnerId: fMap.get("kayla-harrison")!, predictedMethod: "SUBMISSION", predictedRound: 1, isLockOfNight: false },

      // Diego
      { userId: diegoId, eventId: ufc335.id, boutId: bMain.id, predictedWinnerId: fMap.get("diego-lopes")!, predictedMethod: "SUBMISSION", predictedRound: 3, isLockOfNight: false },
      { userId: diegoId, eventId: ufc335.id, boutId: bCo.id, predictedWinnerId: fMap.get("sergei-pavlovich")!, predictedMethod: "KO_TKO", predictedRound: 1, isLockOfNight: false },
      { userId: diegoId, eventId: ufc335.id, boutId: bMoreno.id, predictedWinnerId: fMap.get("charles-johnson")!, predictedMethod: "DECISION", predictedRound: null, isLockOfNight: false },
      { userId: diegoId, eventId: ufc335.id, boutId: bKayla.id, predictedWinnerId: fMap.get("kayla-harrison")!, predictedMethod: "SUBMISSION", predictedRound: 2, isLockOfNight: true },
    ]);

    // Atomically compute UFC 335 official scores
    await recalculateEventScores({
      eventId: ufc335.id,
      actorUserId: victorId,
      reason: "SEED_INITIAL_CALCULATION",
    });
  }

  // 9. Sample Private League ("Octagon VIP Club")
  const existingLeagues = await db.select().from(leagues).limit(1);
  if (existingLeagues.length === 0) {
    const victorId = uMap.get("victor")!;
    const [vipLeague] = await db
      .insert(leagues)
      .values({
        name: "Octagon VIP Club",
        description: "Liga privada oficial de pronósticos UFC 2026–2027",
        inviteCode: generateInviteCode(),
        ownerId: victorId,
        isPublic: false,
      })
      .returning();

    await db.insert(leagueMembers).values([
      { leagueId: vipLeague.id, userId: victorId, role: "OWNER" },
      { leagueId: vipLeague.id, userId: uMap.get("sofia_ufc")!, role: "MEMBER" },
      { leagueId: vipLeague.id, userId: uMap.get("carlos_mma")!, role: "MEMBER" },
    ]);
  }

  console.log("✅ Seed completed successfully!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
