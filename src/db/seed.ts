import "dotenv/config";
import { and, eq } from "drizzle-orm";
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
  console.log("🥊 Seeding OctagonPick UFC Predictions database (Full Stats + Portraits)...");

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

  // 3. Weight Classes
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

  // 4. Fighters (Complete UFCStats.com metrics + verified local portraits)
  const fighterData = [
    // UFC 335
    { slug: "diego-lopes", fullName: "Diego Lopes", nickname: "El Brasileño", countryCode: "BR", wc: "lightweight", isChampion: false, ranking: 3, wins: 27, losses: 6, draws: 0, noContests: 0, heightCm: 180, reachCm: 184, legReachCm: 104, age: 31, weightLbs: 155, koWins: 11, subWins: 12, decWins: 4, slpm: 4.35, strAccPct: 50, sapm: 4.18, strDefPct: 49, tdAvg: 0.72, tdAccPct: 33, tdDefPct: 68, subAvg: 2.4, avgFightTime: "07:42", fightingStyle: "BJJ / Striker", stance: "Orthodox" as const, recentForm: "WWWWW", avatarColor: "#DC2626" },
    { slug: "charles-oliveira", fullName: "Charles Oliveira", nickname: "Do Bronx", countryCode: "BR", wc: "lightweight", isChampion: false, ranking: 2, wins: 35, losses: 11, draws: 0, noContests: 1, heightCm: 178, reachCm: 188, legReachCm: 104, age: 37, weightLbs: 155, koWins: 10, subWins: 21, decWins: 4, slpm: 3.44, strAccPct: 54, sapm: 3.21, strDefPct: 51, tdAvg: 2.32, tdAccPct: 41, tdDefPct: 57, subAvg: 2.7, avgFightTime: "07:58", fightingStyle: "Brazilian Jiu-Jitsu", stance: "Orthodox" as const, recentForm: "WLWWL", avatarColor: "#D97706" },
    { slug: "alex-pereira", fullName: "Alex Pereira", nickname: "Poatan", countryCode: "BR", wc: "heavyweight", isChampion: false, ranking: 2, wins: 13, losses: 2, draws: 0, noContests: 0, heightCm: 193, reachCm: 201, legReachCm: 112, age: 39, weightLbs: 235, koWins: 11, subWins: 0, decWins: 2, slpm: 5.46, strAccPct: 63, sapm: 3.44, strDefPct: 53, tdAvg: 0.14, tdAccPct: 100, tdDefPct: 79, subAvg: 0.2, avgFightTime: "09:15", fightingStyle: "Kickboxing", stance: "Orthodox" as const, recentForm: "WWWWW", avatarColor: "#B91C1C" },
    { slug: "sergei-pavlovich", fullName: "Sergei Pavlovich", nickname: null, countryCode: "RU", wc: "heavyweight", isChampion: false, ranking: 4, wins: 19, losses: 4, draws: 0, noContests: 0, heightCm: 191, reachCm: 213, legReachCm: 112, age: 34, weightLbs: 260, koWins: 15, subWins: 0, decWins: 4, slpm: 6.82, strAccPct: 47, sapm: 4.58, strDefPct: 54, tdAvg: 0.0, tdAccPct: 0, tdDefPct: 75, subAvg: 0.0, avgFightTime: "04:12", fightingStyle: "Boxing / Greco-Roman", stance: "Southpaw" as const, recentForm: "WLLWL", avatarColor: "#2563EB" },
    { slug: "brandon-moreno", fullName: "Brandon Moreno", nickname: "The Assassin Baby", countryCode: "MX", wc: "flyweight", isChampion: false, ranking: 2, wins: 23, losses: 8, draws: 2, noContests: 0, heightCm: 170, reachCm: 178, legReachCm: 99, age: 33, weightLbs: 125, koWins: 5, subWins: 11, decWins: 7, slpm: 3.92, strAccPct: 44, sapm: 3.65, strDefPct: 59, tdAvg: 1.56, tdAccPct: 44, tdDefPct: 64, subAvg: 0.5, avgFightTime: "14:48", fightingStyle: "Boxing / BJJ", stance: "Orthodox" as const, recentForm: "LLWWW", avatarColor: "#16A34A" },
    { slug: "charles-johnson", fullName: "Charles Johnson", nickname: "InnerG", countryCode: "US", wc: "flyweight", isChampion: false, ranking: 11, wins: 17, losses: 7, draws: 0, noContests: 0, heightCm: 175, reachCm: 178, legReachCm: 102, age: 35, weightLbs: 125, koWins: 7, subWins: 3, decWins: 7, slpm: 4.78, strAccPct: 49, sapm: 4.12, strDefPct: 55, tdAvg: 0.45, tdAccPct: 24, tdDefPct: 68, subAvg: 0.1, avgFightTime: "13:20", fightingStyle: "Boxing / Cardio", stance: "Switch" as const, recentForm: "WWWWL", avatarColor: "#4F46E5" },
    { slug: "kayla-harrison", fullName: "Kayla Harrison", nickname: null, countryCode: "US", wc: "womens-bantamweight", isChampion: true, ranking: 0, wins: 20, losses: 1, draws: 0, noContests: 0, heightCm: 173, reachCm: 168, legReachCm: 99, age: 36, weightLbs: 135, koWins: 6, subWins: 9, decWins: 5, slpm: 4.65, strAccPct: 61, sapm: 1.85, strDefPct: 64, tdAvg: 4.25, tdAccPct: 54, tdDefPct: 90, subAvg: 1.8, avgFightTime: "08:40", fightingStyle: "Olympic Judo / Grappling", stance: "Southpaw" as const, recentForm: "WWWWW", avatarColor: "#CA8A04" },
    { slug: "julianna-pena", fullName: "Julianna Peña", nickname: "The Venezuelan Vixen", countryCode: "US", wc: "womens-bantamweight", isChampion: false, ranking: 1, wins: 12, losses: 6, draws: 0, noContests: 0, heightCm: 168, reachCm: 175, legReachCm: 97, age: 37, weightLbs: 135, koWins: 3, subWins: 5, decWins: 4, slpm: 3.31, strAccPct: 48, sapm: 3.12, strDefPct: 52, tdAvg: 2.38, tdAccPct: 52, tdDefPct: 48, subAvg: 0.9, avgFightTime: "13:55", fightingStyle: "Grappling / Pressure", stance: "Orthodox" as const, recentForm: "WLWWL", avatarColor: "#9333EA" },

    // UFC Fight Night Dallas
    { slug: "yair-rodriguez", fullName: "Yair Rodríguez", nickname: "El Pantera", countryCode: "MX", wc: "featherweight", isChampion: false, ranking: 4, wins: 20, losses: 5, draws: 0, noContests: 1, heightCm: 180, reachCm: 180, legReachCm: 105, age: 34, weightLbs: 145, koWins: 8, subWins: 5, decWins: 7, slpm: 4.65, strAccPct: 46, sapm: 4.18, strDefPct: 53, tdAvg: 0.72, tdAccPct: 28, tdDefPct: 60, subAvg: 0.8, avgFightTime: "13:18", fightingStyle: "Taekwondo / Dynamic Striker", stance: "Orthodox" as const, recentForm: "WWLLW", avatarColor: "#DC2626" },
    { slug: "steve-garcia", fullName: "Steve Garcia", nickname: "Mean Machine", countryCode: "US", wc: "featherweight", isChampion: false, ranking: 10, wins: 18, losses: 5, draws: 0, noContests: 0, heightCm: 183, reachCm: 191, legReachCm: 107, age: 34, weightLbs: 145, koWins: 15, subWins: 0, decWins: 3, slpm: 5.12, strAccPct: 56, sapm: 4.02, strDefPct: 47, tdAvg: 1.15, tdAccPct: 42, tdDefPct: 84, subAvg: 0.0, avgFightTime: "06:34", fightingStyle: "Power Striker / Brawler", stance: "Southpaw" as const, recentForm: "WWWWW", avatarColor: "#2563EB" },
    { slug: "daniel-rodriguez", fullName: "Daniel Rodriguez", nickname: "D-Rod", countryCode: "US", wc: "welterweight", isChampion: false, ranking: 15, wins: 19, losses: 5, draws: 0, noContests: 0, heightCm: 185, reachCm: 188, legReachCm: 107, age: 39, weightLbs: 170, koWins: 9, subWins: 4, decWins: 6, slpm: 7.42, strAccPct: 49, sapm: 5.56, strDefPct: 58, tdAvg: 0.58, tdAccPct: 55, tdDefPct: 63, subAvg: 0.1, avgFightTime: "12:14", fightingStyle: "Volume Boxing", stance: "Southpaw" as const, recentForm: "LLWWW", avatarColor: "#B91C1C" },
    { slug: "roberto-soldic", fullName: "Roberto Soldić", nickname: "Robocop", countryCode: "HR", wc: "welterweight", isChampion: false, ranking: null, wins: 21, losses: 4, draws: 0, noContests: 1, heightCm: 180, reachCm: 188, legReachCm: 104, age: 31, weightLbs: 170, koWins: 18, subWins: 1, decWins: 2, slpm: 5.85, strAccPct: 54, sapm: 3.15, strDefPct: 59, tdAvg: 0.95, tdAccPct: 48, tdDefPct: 81, subAvg: 0.2, avgFightTime: "06:50", fightingStyle: "KO Kickboxing", stance: "Southpaw" as const, recentForm: "WWLNW", avatarColor: "#0284C7" },
    { slug: "geoff-neal", fullName: "Geoff Neal", nickname: "Handz of Steel", countryCode: "US", wc: "welterweight", isChampion: false, ranking: 9, wins: 16, losses: 6, draws: 0, noContests: 0, heightCm: 180, reachCm: 191, legReachCm: 104, age: 36, weightLbs: 170, koWins: 10, subWins: 2, decWins: 4, slpm: 5.19, strAccPct: 51, sapm: 5.45, strDefPct: 58, tdAvg: 0.42, tdAccPct: 44, tdDefPct: 87, subAvg: 0.1, avgFightTime: "11:40", fightingStyle: "Heavy Boxing", stance: "Southpaw" as const, recentForm: "WLLWL", avatarColor: "#DC2626" },
    { slug: "chris-curtis", fullName: "Chris Curtis", nickname: "The Action Man", countryCode: "US", wc: "welterweight", isChampion: false, ranking: 14, wins: 31, losses: 12, draws: 0, noContests: 1, heightCm: 178, reachCm: 191, legReachCm: 104, age: 39, weightLbs: 170, koWins: 17, subWins: 1, decWins: 13, slpm: 5.95, strAccPct: 50, sapm: 6.24, strDefPct: 55, tdAvg: 0.0, tdAccPct: 0, tdDefPct: 92, subAvg: 0.0, avgFightTime: "13:05", fightingStyle: "Counter Boxing", stance: "Southpaw" as const, recentForm: "LWLLW", avatarColor: "#3B82F6" },
    { slug: "chidi-njokuani", fullName: "Chidi Njokuani", nickname: "Chidi Bang Bang", countryCode: "US", wc: "welterweight", isChampion: false, ranking: null, wins: 25, losses: 10, draws: 0, noContests: 1, heightCm: 191, reachCm: 203, legReachCm: 114, age: 37, weightLbs: 170, koWins: 15, subWins: 1, decWins: 9, slpm: 4.48, strAccPct: 60, sapm: 3.12, strDefPct: 58, tdAvg: 0.15, tdAccPct: 25, tdDefPct: 72, subAvg: 0.0, avgFightTime: "09:48", fightingStyle: "Muay Thai", stance: "Orthodox" as const, recentForm: "LLWWW", avatarColor: "#EA580C" },
    { slug: "ignacio-bahamondes", fullName: "Ignacio Bahamondes", nickname: "La Jaula", countryCode: "CL", wc: "welterweight", isChampion: false, ranking: null, wins: 17, losses: 5, draws: 0, noContests: 0, heightCm: 191, reachCm: 191, legReachCm: 112, age: 29, weightLbs: 170, koWins: 12, subWins: 2, decWins: 3, slpm: 7.05, strAccPct: 48, sapm: 4.35, strDefPct: 58, tdAvg: 0.0, tdAccPct: 0, tdDefPct: 85, subAvg: 0.3, avgFightTime: "10:15", fightingStyle: "Kickboxing / High Volume", stance: "Orthodox" as const, recentForm: "LWWWW", avatarColor: "#0D9488" },

    // UFC 336 Toronto
    { slug: "joshua-van", fullName: "Joshua Van", nickname: "The Fearless", countryCode: "MM", wc: "flyweight", isChampion: true, ranking: 0, wins: 18, losses: 2, draws: 0, noContests: 0, heightCm: 165, reachCm: 165, legReachCm: 94, age: 25, weightLbs: 125, koWins: 9, subWins: 2, decWins: 7, slpm: 8.21, strAccPct: 55, sapm: 5.42, strDefPct: 58, tdAvg: 0.88, tdAccPct: 50, tdDefPct: 81, subAvg: 0.2, avgFightTime: "12:40", fightingStyle: "High-Output Boxing", stance: "Orthodox" as const, recentForm: "WWWWW", avatarColor: "#D4AF37" },
    { slug: "manel-kape", fullName: "Manel Kape", nickname: "Starboy", countryCode: "PT", wc: "flyweight", isChampion: false, ranking: 1, wins: 21, losses: 7, draws: 0, noContests: 0, heightCm: 165, reachCm: 173, legReachCm: 97, age: 33, weightLbs: 125, koWins: 13, subWins: 5, decWins: 3, slpm: 4.95, strAccPct: 54, sapm: 3.92, strDefPct: 57, tdAvg: 0.62, tdAccPct: 36, tdDefPct: 77, subAvg: 0.4, avgFightTime: "11:02", fightingStyle: "Explosive Counter Striker", stance: "Southpaw" as const, recentForm: "WWLWW", avatarColor: "#2563EB" },
    { slug: "carlos-prates", fullName: "Carlos Prates", nickname: "The Nightmare", countryCode: "BR", wc: "welterweight", isChampion: false, ranking: 5, wins: 22, losses: 6, draws: 0, noContests: 0, heightCm: 185, reachCm: 198, legReachCm: 109, age: 33, weightLbs: 170, koWins: 17, subWins: 3, decWins: 2, slpm: 4.55, strAccPct: 55, sapm: 3.98, strDefPct: 52, tdAvg: 0.2, tdAccPct: 33, tdDefPct: 84, subAvg: 0.0, avgFightTime: "07:15", fightingStyle: "Muay Thai Sniper", stance: "Southpaw" as const, recentForm: "WWWWW", avatarColor: "#DC2626" },
    { slug: "michael-morales", fullName: "Michael Morales", nickname: null, countryCode: "EC", wc: "welterweight", isChampion: false, ranking: 6, wins: 18, losses: 0, draws: 0, noContests: 0, heightCm: 183, reachCm: 201, legReachCm: 108, age: 27, weightLbs: 170, koWins: 13, subWins: 1, decWins: 4, slpm: 5.58, strAccPct: 49, sapm: 3.22, strDefPct: 56, tdAvg: 1.18, tdAccPct: 43, tdDefPct: 92, subAvg: 0.0, avgFightTime: "09:12", fightingStyle: "Judo / Power Striker", stance: "Orthodox" as const, recentForm: "WWWWW", avatarColor: "#EAB308" },
    { slug: "gable-steveson", fullName: "Gable Steveson", nickname: null, countryCode: "US", wc: "heavyweight", isChampion: false, ranking: null, wins: 4, losses: 0, draws: 0, noContests: 0, heightCm: 185, reachCm: 193, legReachCm: 107, age: 26, weightLbs: 252, koWins: 3, subWins: 1, decWins: 0, slpm: 5.1, strAccPct: 62, sapm: 1.4, strDefPct: 66, tdAvg: 5.8, tdAccPct: 78, tdDefPct: 100, subAvg: 0.9, avgFightTime: "04:45", fightingStyle: "Olympic Freestyle Wrestling", stance: "Orthodox" as const, recentForm: "WWWW", avatarColor: "#DC2626" },
    { slug: "terrance-chatman", fullName: "Terrance Chatman", nickname: null, countryCode: "US", wc: "heavyweight", isChampion: false, ranking: null, wins: 9, losses: 2, draws: 0, noContests: 0, heightCm: 191, reachCm: 198, legReachCm: 110, age: 30, weightLbs: 258, koWins: 7, subWins: 0, decWins: 2, slpm: 4.35, strAccPct: 50, sapm: 3.7, strDefPct: 51, tdAvg: 0.75, tdAccPct: 40, tdDefPct: 68, subAvg: 0.0, avgFightTime: "06:22", fightingStyle: "Heavyweight Striker", stance: "Orthodox" as const, recentForm: "WWLWW", avatarColor: "#1D4ED8" },
    { slug: "petr-yan", fullName: "Petr Yan", nickname: "No Mercy", countryCode: "RU", wc: "bantamweight", isChampion: true, ranking: 0, wins: 21, losses: 5, draws: 0, noContests: 0, heightCm: 170, reachCm: 170, legReachCm: 97, age: 33, weightLbs: 135, koWins: 7, subWins: 1, decWins: 13, slpm: 5.18, strAccPct: 54, sapm: 4.02, strDefPct: 60, tdAvg: 1.62, tdAccPct: 51, tdDefPct: 86, subAvg: 0.1, avgFightTime: "16:15", fightingStyle: "Master of Sport Boxing", stance: "Switch" as const, recentForm: "LWWWW", avatarColor: "#D4AF37" },
    { slug: "umar-nurmagomedov", fullName: "Umar Nurmagomedov", nickname: "Young Eagle", countryCode: "RU", wc: "bantamweight", isChampion: false, ranking: 1, wins: 19, losses: 1, draws: 0, noContests: 0, heightCm: 173, reachCm: 175, legReachCm: 102, age: 30, weightLbs: 135, koWins: 2, subWins: 7, decWins: 10, slpm: 4.78, strAccPct: 62, sapm: 1.98, strDefPct: 66, tdAvg: 3.95, tdAccPct: 52, tdDefPct: 92, subAvg: 0.6, avgFightTime: "14:20", fightingStyle: "Combat Sambo / Kickboxing", stance: "Orthodox" as const, recentForm: "WWWLW", avatarColor: "#0EA5E9" },

    // UFC 337 Orlando
    { slug: "sean-strickland", fullName: "Sean Strickland", nickname: "Tarzan", countryCode: "US", wc: "middleweight", isChampion: true, ranking: 0, wins: 31, losses: 7, draws: 0, noContests: 0, heightCm: 185, reachCm: 193, legReachCm: 109, age: 35, weightLbs: 185, koWins: 11, subWins: 4, decWins: 16, slpm: 6.02, strAccPct: 42, sapm: 4.48, strDefPct: 62, tdAvg: 0.78, tdAccPct: 64, tdDefPct: 77, subAvg: 0.2, avgFightTime: "15:10", fightingStyle: "Philly Shell Boxing", stance: "Orthodox" as const, recentForm: "LWWLW", avatarColor: "#D4AF37" },
    { slug: "nassourdine-imavov", fullName: "Nassourdine Imavov", nickname: "The Sniper", countryCode: "FR", wc: "middleweight", isChampion: false, ranking: 1, wins: 17, losses: 4, draws: 0, noContests: 1, heightCm: 191, reachCm: 191, legReachCm: 109, age: 31, weightLbs: 185, koWins: 7, subWins: 4, decWins: 6, slpm: 4.65, strAccPct: 55, sapm: 3.74, strDefPct: 58, tdAvg: 0.98, tdAccPct: 36, tdDefPct: 78, subAvg: 0.8, avgFightTime: "13:35", fightingStyle: "Technical Boxing / Muay Thai", stance: "Orthodox" as const, recentForm: "WWWWW", avatarColor: "#2563EB" },
    { slug: "islam-makhachev", fullName: "Islam Makhachev", nickname: null, countryCode: "RU", wc: "welterweight", isChampion: true, ranking: 0, wins: 29, losses: 1, draws: 0, noContests: 0, heightCm: 178, reachCm: 179, legReachCm: 103, age: 35, weightLbs: 170, koWins: 5, subWins: 14, decWins: 10, slpm: 2.68, strAccPct: 60, sapm: 1.54, strDefPct: 62, tdAvg: 3.22, tdAccPct: 54, tdDefPct: 91, subAvg: 1.3, avgFightTime: "10:42", fightingStyle: "Combat Sambo / Complete MMA", stance: "Southpaw" as const, recentForm: "WWWWW", avatarColor: "#D4AF37" },
    { slug: "justin-gaethje", fullName: "Justin Gaethje", nickname: "The Highlight", countryCode: "US", wc: "lightweight", isChampion: true, ranking: 0, wins: 28, losses: 5, draws: 0, noContests: 0, heightCm: 180, reachCm: 178, legReachCm: 104, age: 38, weightLbs: 155, koWins: 21, subWins: 1, decWins: 6, slpm: 6.98, strAccPct: 59, sapm: 7.32, strDefPct: 53, tdAvg: 0.12, tdAccPct: 25, tdDefPct: 75, subAvg: 0.0, avgFightTime: "11:25", fightingStyle: "Leg Kicks / Power Boxing", stance: "Orthodox" as const, recentForm: "WWLWW", avatarColor: "#DC2626" },
  ];

  const fMap = new Map<string, string>();
  for (const f of fighterData) {
    const imageUrl = `/images/fighters/${f.slug}.png`;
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
        legReachCm: f.legReachCm,
        age: f.age,
        weightLbs: f.weightLbs,
        koWins: f.koWins,
        subWins: f.subWins,
        decWins: f.decWins,
        slpm: f.slpm,
        strAccPct: f.strAccPct,
        sapm: f.sapm,
        strDefPct: f.strDefPct,
        tdAvg: f.tdAvg,
        tdAccPct: f.tdAccPct,
        tdDefPct: f.tdDefPct,
        subAvg: f.subAvg,
        avgFightTime: f.avgFightTime,
        fightingStyle: f.fightingStyle,
        stance: f.stance,
        recentForm: f.recentForm,
        avatarColor: f.avatarColor,
        imageUrl,
      })
      .onConflictDoUpdate({
        target: fighters.slug,
        set: {
          wins: f.wins,
          losses: f.losses,
          isChampion: f.isChampion,
          ranking: f.ranking,
          recentForm: f.recentForm,
          imageUrl,
          age: f.age,
          weightLbs: f.weightLbs,
          legReachCm: f.legReachCm,
          koWins: f.koWins,
          subWins: f.subWins,
          decWins: f.decWins,
          slpm: f.slpm,
          strAccPct: f.strAccPct,
          sapm: f.sapm,
          strDefPct: f.strDefPct,
          tdAvg: f.tdAvg,
          tdAccPct: f.tdAccPct,
          tdDefPct: f.tdDefPct,
          subAvg: f.subAvg,
          avgFightTime: f.avgFightTime,
          fightingStyle: f.fightingStyle,
        },
      })
      .returning();
    fMap.set(f.slug, row.id);
  }

  // 5. Users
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
    .onConflictDoUpdate({ target: events.slug, set: { status: "COMPLETED" } })
    .returning();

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
    .onConflictDoUpdate({ target: events.slug, set: { status: "UPCOMING" } })
    .returning();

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
    .onConflictDoUpdate({ target: events.slug, set: { status: "UPCOMING" } })
    .returning();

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
    .onConflictDoUpdate({ target: events.slug, set: { status: "UPCOMING" } })
    .returning();

  // 7. Upsert Bouts with Complete Fight Stats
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
      oddsRed: string;
      oddsBlue: string;
      redSigStrikes?: number | null;
      blueSigStrikes?: number | null;
      redTakedowns?: number | null;
      blueTakedowns?: number | null;
      redControlTime?: string | null;
      blueControlTime?: string | null;
      fightAnalysisEs: string;
      fightAnalysisEn: string;
    }>
  ) {
    const existing = await db
      .select()
      .from(bouts)
      .where(eq(bouts.eventId, eventId));

    if (existing.length > 0) {
      for (const b of boutList) {
        await db
          .update(bouts)
          .set({
            oddsRed: b.oddsRed,
            oddsBlue: b.oddsBlue,
            redSigStrikes: b.redSigStrikes ?? null,
            blueSigStrikes: b.blueSigStrikes ?? null,
            redTakedowns: b.redTakedowns ?? null,
            blueTakedowns: b.blueTakedowns ?? null,
            redControlTime: b.redControlTime ?? null,
            blueControlTime: b.blueControlTime ?? null,
            fightAnalysisEs: b.fightAnalysisEs,
            fightAnalysisEn: b.fightAnalysisEn,
          })
          .where(
            and(eq(bouts.eventId, eventId), eq(bouts.boutOrder, b.boutOrder))
          );
      }
      return existing;
    }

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
          oddsRed: b.oddsRed,
          oddsBlue: b.oddsBlue,
          redSigStrikes: b.redSigStrikes ?? null,
          blueSigStrikes: b.blueSigStrikes ?? null,
          redTakedowns: b.redTakedowns ?? null,
          blueTakedowns: b.blueTakedowns ?? null,
          redControlTime: b.redControlTime ?? null,
          blueControlTime: b.blueControlTime ?? null,
          fightAnalysisEs: b.fightAnalysisEs,
          fightAnalysisEn: b.fightAnalysisEn,
        })
        .returning();
      inserted.push(row);
    }
    return inserted;
  }

  // UFC 335 Bouts (Completed with Official Fight Stats)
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
      oddsRed: "-135",
      oddsBlue: "+115",
      redSigStrikes: 6,
      blueSigStrikes: 14,
      redTakedowns: 0,
      blueTakedowns: 0,
      redControlTime: "0:00",
      blueControlTime: "0:08",
      fightAnalysisEs:
        "Duelo explosivo entre dos finalizadores brasileños con élite en BJJ. Lopes aprovechó su velocidad inicial con un gancho izquierdo fulminante en el minuto 0:58.",
      fightAnalysisEn:
        "Explosive clash between two elite Brazilian finishers. Lopes capitalized on early hand speed with a devastating left hook at 0:58 of Round 1.",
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
      oddsRed: "-155",
      oddsBlue: "+130",
      redSigStrikes: 38,
      blueSigStrikes: 24,
      redTakedowns: 0,
      blueTakedowns: 0,
      redControlTime: "0:00",
      blueControlTime: "0:12",
      fightAnalysisEs:
        "Choque de poder absoluto en Peso Pesado. Pereira neutralizó el alcance de Pavlovich (+12 cm) con patadas bajas y cerró con su clásico gancho izquierdo en el R2.",
      fightAnalysisEn:
        "Heavyweight power showdown. Pereira neutralized Pavlovich's 12 cm reach edge with calf kicks before landing his trademark left hook in Round 2.",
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
      oddsRed: "-220",
      oddsBlue: "+180",
      redSigStrikes: 79,
      blueSigStrikes: 64,
      redTakedowns: 3,
      blueTakedowns: 0,
      redControlTime: "4:18",
      blueControlTime: "0:32",
      fightAnalysisEs:
        "Moreno impuso su boxeo técnico y mezcló 3 derribos oportunos para controlar el ritmo frente al alto volumen de Johnson.",
      fightAnalysisEn:
        "Moreno blended crisp boxing combinations with 3 timely takedowns to control the pace against Johnson's high-volume pressure.",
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
      oddsRed: "-420",
      oddsBlue: "+320",
      redSigStrikes: 44,
      blueSigStrikes: 11,
      redTakedowns: 4,
      blueTakedowns: 0,
      redControlTime: "6:54",
      blueControlTime: "0:00",
      fightAnalysisEs:
        "Dominio total del judo olímpico de Harrison: 4 derribos sin respuesta y finalización técnica por Kimura en el segundo asalto.",
      fightAnalysisEn:
        "Complete Olympic Judo dominance from Harrison: 4 unanswered takedowns leading to a textbook second-round Kimura finish.",
    },
  ]);

  // UFC Fight Night Dallas (Upcoming)
  await ensureBouts(ufcDallas.id, [
    {
      wc: "featherweight",
      red: "yair-rodriguez",
      blue: "steve-garcia",
      segment: "MAIN_EVENT",
      boutOrder: 1,
      scheduledRounds: 5,
      isTitleFight: false,
      oddsRed: "-145",
      oddsBlue: "+125",
      fightAnalysisEs:
        "Creatividad en patadas y distancia de Yair frente a la racha de 5 victorias consecutivas por nocaut de Steve Garcia (15 KOs en 18 triunfos) y ventaja de +11 cm de alcance.",
      fightAnalysisEn:
        "Yair's dynamic kicking arsenal meets Steve Garcia's 5-fight win streak, 83% KO rate, and an 11 cm reach advantage over 5 rounds.",
    },
    {
      wc: "welterweight",
      red: "daniel-rodriguez",
      blue: "roberto-soldic",
      segment: "CO_MAIN",
      boutOrder: 2,
      scheduledRounds: 3,
      isTitleFight: false,
      oddsRed: "+150",
      oddsBlue: "-180",
      fightAnalysisEs:
        "Alto volumen de boxeo de D-Rod (7.42 SLpM) contra el poder devastador de zurda de Soldić (18 KOs en 21 victorias). Alta probabilidad de finalización antes del límite.",
      fightAnalysisEn:
        "D-Rod's elite boxing volume (7.42 SLpM) collides with Soldić's devastating southpaw power (18 KOs in 21 wins). High finish probability.",
    },
    {
      wc: "welterweight",
      red: "geoff-neal",
      blue: "chris-curtis",
      segment: "MAIN_CARD",
      boutOrder: 3,
      scheduledRounds: 3,
      isTitleFight: false,
      oddsRed: "-165",
      oddsBlue: "+140",
      fightAnalysisEs:
        "Guerra de boxeo entre dos zurdos con altísima defensa de derribo (87% vs 92%). Se definirá en el bolsillo con intercambios cerrados.",
      fightAnalysisEn:
        "Pure southpaw boxing war between two elite takedown defenders (87% vs 92%). Expect heavy pocket exchanges from bell to bell.",
    },
    {
      wc: "welterweight",
      red: "chidi-njokuani",
      blue: "ignacio-bahamondes",
      segment: "PRELIMS",
      boutOrder: 4,
      scheduledRounds: 3,
      isTitleFight: false,
      oddsRed: "+135",
      oddsBlue: "-160",
      fightAnalysisEs:
        "Dos strikers de 1.91 m: precisión de Muay Thai y +12 cm de alcance para Njokuani contra el ritmo frenético de Bahamondes (7.05 SLpM).",
      fightAnalysisEn:
        "Towering 191 cm strikers: Njokuani's 60% Muay Thai accuracy and 12 cm reach edge vs. Bahamondes' relentless 7.05 SLpM output.",
    },
  ]);

  // UFC 336 Toronto (Upcoming PPV)
  await ensureBouts(ufc336.id, [
    {
      wc: "flyweight",
      red: "joshua-van",
      blue: "manel-kape",
      segment: "MAIN_EVENT",
      boutOrder: 1,
      scheduledRounds: 5,
      isTitleFight: true,
      oddsRed: "-130",
      oddsBlue: "+110",
      fightAnalysisEs:
        "Título de Peso Mosca: el volumen histórico del campeón Joshua Van (8.21 SLpM) frente al contragolpe explosivo y ventaja de +8 cm de alcance de Manel Kape.",
      fightAnalysisEn:
        "Flyweight Title clash: Champion Joshua Van's blistering 8.21 SLpM pace versus #1 contender Manel Kape's explosive southpaw counters and 8 cm reach edge.",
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
      oddsRed: "+115",
      oddsBlue: "-135",
      fightAnalysisEs:
        "Título Interino Wélter: el Muay Thai letal de Prates (17 KOs) ante el invicto ecuatoriano Michael Morales (18-0, 92% defensa de derribo y 201 cm de alcance).",
      fightAnalysisEn:
        "Interim Welterweight Title: Carlos Prates' lethal Muay Thai (17 KOs) takes on undefeated Ecuadorian phenom Michael Morales (18-0, 92% TD defense, 201 cm reach).",
    },
    {
      wc: "heavyweight",
      red: "gable-steveson",
      blue: "terrance-chatman",
      segment: "MAIN_CARD",
      boutOrder: 3,
      scheduledRounds: 3,
      isTitleFight: false,
      oddsRed: "-380",
      oddsBlue: "+290",
      fightAnalysisEs:
        "El medallista olímpico invicto Gable Steveson (5.8 derribos/15m, 78% precisión) pone a prueba su lucha explosiva frente a la pegada de Chatman.",
      fightAnalysisEn:
        "Undefeated Olympic gold medalist Gable Steveson (5.8 TD/15m, 78% accuracy) tests his explosive wrestling against Chatman's heavyweight power.",
    },
    {
      wc: "bantamweight",
      red: "petr-yan",
      blue: "umar-nurmagomedov",
      segment: "PRELIMS",
      boutOrder: 4,
      scheduledRounds: 3,
      isTitleFight: false,
      oddsRed: "+145",
      oddsBlue: "-170",
      fightAnalysisEs:
        "Choque técnico de altísimo nivel: el boxeo de presión y 86% de defensa de derribo de Yan contra el Sambo élite y 66% de defensa de golpeo de Umar.",
      fightAnalysisEn:
        "Elite technical showdown: Petr Yan's pressure boxing and 86% TD defense against Umar's suffocating Combat Sambo and 66% striking defense.",
    },
  ]);

  // UFC 337 Orlando (Upcoming PPV)
  await ensureBouts(ufc337.id, [
    {
      wc: "middleweight",
      red: "sean-strickland",
      blue: "nassourdine-imavov",
      segment: "MAIN_EVENT",
      boutOrder: 1,
      scheduledRounds: 5,
      isTitleFight: true,
      oddsRed: "-120",
      oddsBlue: "+100",
      fightAnalysisEs:
        "Revancha titular en Peso Mediano: presión constante con guardia Philly Shell de Strickland (6.02 SLpM) ante el boxeo más preciso y racha de 5 victorias de Imavov (55% precisión).",
      fightAnalysisEn:
        "Middleweight Title rematch: Strickland's relentless Philly Shell pressure (6.02 SLpM) versus Imavov's sharper 55% accuracy and 5-fight win streak.",
    },
    {
      wc: "welterweight",
      red: "islam-makhachev",
      blue: "justin-gaethje",
      segment: "CO_MAIN",
      boutOrder: 2,
      scheduledRounds: 5,
      isTitleFight: true,
      oddsRed: "-340",
      oddsBlue: "+270",
      fightAnalysisEs:
        "Superpelea de campeones: la defensa élite y control de suelo de Makhachev (solo 1.54 SApM, 14 sumisiones) contra la violencia y patadas bajas de Gaethje (6.98 SLpM, 21 KOs).",
      fightAnalysisEn:
        "Champion vs. Champion superfight: Makhachev's elite defense and grappling control (1.54 SApM, 14 subs) against Gaethje's chaotic power (6.98 SLpM, 21 KOs).",
    },
  ]);

  // 8. Seed UFC 335 Predictions if empty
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
      { userId: victorId, eventId: ufc335.id, boutId: bMain.id, predictedWinnerId: fMap.get("diego-lopes")!, predictedMethod: "KO_TKO", predictedRound: 1, isLockOfNight: false },
      { userId: victorId, eventId: ufc335.id, boutId: bCo.id, predictedWinnerId: fMap.get("alex-pereira")!, predictedMethod: "KO_TKO", predictedRound: 2, isLockOfNight: true },
      { userId: victorId, eventId: ufc335.id, boutId: bMoreno.id, predictedWinnerId: fMap.get("brandon-moreno")!, predictedMethod: "DECISION", predictedRound: null, isLockOfNight: false },
      { userId: victorId, eventId: ufc335.id, boutId: bKayla.id, predictedWinnerId: fMap.get("kayla-harrison")!, predictedMethod: "SUBMISSION", predictedRound: 2, isLockOfNight: false },

      { userId: sofiaId, eventId: ufc335.id, boutId: bMain.id, predictedWinnerId: fMap.get("diego-lopes")!, predictedMethod: "KO_TKO", predictedRound: 2, isLockOfNight: false },
      { userId: sofiaId, eventId: ufc335.id, boutId: bCo.id, predictedWinnerId: fMap.get("alex-pereira")!, predictedMethod: "KO_TKO", predictedRound: 2, isLockOfNight: true },
      { userId: sofiaId, eventId: ufc335.id, boutId: bMoreno.id, predictedWinnerId: fMap.get("brandon-moreno")!, predictedMethod: "DECISION", predictedRound: null, isLockOfNight: false },
      { userId: sofiaId, eventId: ufc335.id, boutId: bKayla.id, predictedWinnerId: fMap.get("kayla-harrison")!, predictedMethod: "DECISION", predictedRound: null, isLockOfNight: false },

      { userId: carlosId, eventId: ufc335.id, boutId: bMain.id, predictedWinnerId: fMap.get("charles-oliveira")!, predictedMethod: "SUBMISSION", predictedRound: 2, isLockOfNight: true },
      { userId: carlosId, eventId: ufc335.id, boutId: bCo.id, predictedWinnerId: fMap.get("alex-pereira")!, predictedMethod: "KO_TKO", predictedRound: 1, isLockOfNight: false },
      { userId: carlosId, eventId: ufc335.id, boutId: bMoreno.id, predictedWinnerId: fMap.get("brandon-moreno")!, predictedMethod: "DECISION", predictedRound: null, isLockOfNight: false },
      { userId: carlosId, eventId: ufc335.id, boutId: bKayla.id, predictedWinnerId: fMap.get("kayla-harrison")!, predictedMethod: "SUBMISSION", predictedRound: 1, isLockOfNight: false },

      { userId: diegoId, eventId: ufc335.id, boutId: bMain.id, predictedWinnerId: fMap.get("diego-lopes")!, predictedMethod: "SUBMISSION", predictedRound: 3, isLockOfNight: false },
      { userId: diegoId, eventId: ufc335.id, boutId: bCo.id, predictedWinnerId: fMap.get("sergei-pavlovich")!, predictedMethod: "KO_TKO", predictedRound: 1, isLockOfNight: false },
      { userId: diegoId, eventId: ufc335.id, boutId: bMoreno.id, predictedWinnerId: fMap.get("charles-johnson")!, predictedMethod: "DECISION", predictedRound: null, isLockOfNight: false },
      { userId: diegoId, eventId: ufc335.id, boutId: bKayla.id, predictedWinnerId: fMap.get("kayla-harrison")!, predictedMethod: "SUBMISSION", predictedRound: 2, isLockOfNight: true },
    ]);

    await recalculateEventScores({
      eventId: ufc335.id,
      actorUserId: victorId,
      reason: "SEED_INITIAL_CALCULATION",
    });
  }

  // 9. Sample Private League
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

  console.log("✅ Full UFC Stats & Fighter Portraits seed completed successfully!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
