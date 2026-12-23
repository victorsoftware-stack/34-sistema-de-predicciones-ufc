import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  real,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull().unique(),
    username: text("username").notNull().unique(),
    displayName: text("display_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["ADMIN", "MODERATOR", "PLAYER"] })
      .notNull()
      .default("PLAYER"),
    preferredLocale: text("preferred_locale", { enum: ["es", "en"] })
      .notNull()
      .default("es"),
    preferredTheme: text("preferred_theme", {
      enum: ["dark", "light", "system"],
    })
      .notNull()
      .default("dark"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("users_role_idx").on(table.role)]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ]
);

export const seasons = pgTable("seasons", {
  id: uuid("id").defaultRandom().primaryKey(),
  year: integer("year").notNull().unique(),
  name: text("name").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const weightClasses = pgTable("weight_classes", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  nameEs: text("name_es").notNull(),
  nameEn: text("name_en").notNull(),
  gender: text("gender", { enum: ["M", "F", "CATCHWEIGHT"] }).notNull(),
  limitLbs: integer("limit_lbs").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const fighters = pgTable(
  "fighters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    fullName: text("full_name").notNull(),
    nickname: text("nickname"),
    countryCode: text("country_code").notNull().default("US"),
    weightClassId: uuid("weight_class_id").references(() => weightClasses.id),
    isChampion: boolean("is_champion").notNull().default(false),
    ranking: integer("ranking"),
    wins: integer("wins").notNull().default(0),
    losses: integer("losses").notNull().default(0),
    draws: integer("draws").notNull().default(0),
    noContests: integer("no_contests").notNull().default(0),
    heightCm: integer("height_cm").notNull().default(178),
    reachCm: integer("reach_cm").notNull().default(180),
    stance: text("stance", { enum: ["Orthodox", "Southpaw", "Switch"] })
      .notNull()
      .default("Orthodox"),
    recentForm: text("recent_form").notNull().default("WWWLW"),
    avatarColor: text("avatar_color").notNull().default("#DC2626"),
    imageUrl: text("image_url").notNull().default("/images/mma-gloves.jpg"),
    age: integer("age").notNull().default(29),
    weightLbs: integer("weight_lbs").notNull().default(155),
    legReachCm: integer("leg_reach_cm").notNull().default(102),
    koWins: integer("ko_wins").notNull().default(0),
    subWins: integer("sub_wins").notNull().default(0),
    decWins: integer("dec_wins").notNull().default(0),
    slpm: real("slpm").notNull().default(4.2),
    strAccPct: integer("str_acc_pct").notNull().default(48),
    sapm: real("sapm").notNull().default(3.4),
    strDefPct: integer("str_def_pct").notNull().default(56),
    tdAvg: real("td_avg").notNull().default(1.2),
    tdAccPct: integer("td_acc_pct").notNull().default(40),
    tdDefPct: integer("td_def_pct").notNull().default(72),
    subAvg: real("sub_avg").notNull().default(0.6),
    avgFightTime: text("avg_fight_time").notNull().default("10:45"),
    fightingStyle: text("fighting_style").notNull().default("MMA"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("fighters_weight_class_idx").on(table.weightClassId)]
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    shortName: text("short_name").notNull(),
    eventType: text("event_type", { enum: ["PPV", "FIGHT_NIGHT"] })
      .notNull()
      .default("PPV"),
    venue: text("venue").notNull(),
    city: text("city").notNull(),
    country: text("country").notNull(),
    bannerImage: text("banner_image").notNull().default("/images/hero-octagon.jpg"),
    eventDate: timestamp("event_date", { withTimezone: true }).notNull(),
    locksAt: timestamp("locks_at", { withTimezone: true }).notNull(),
    status: text("status", {
      enum: ["UPCOMING", "LOCKED", "LIVE", "COMPLETED"],
    })
      .notNull()
      .default("UPCOMING"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("events_season_idx").on(table.seasonId),
    index("events_status_idx").on(table.status),
    index("events_locks_at_idx").on(table.locksAt),
  ]
);

export const bouts = pgTable(
  "bouts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    weightClassId: uuid("weight_class_id")
      .notNull()
      .references(() => weightClasses.id),
    redFighterId: uuid("red_fighter_id")
      .notNull()
      .references(() => fighters.id),
    blueFighterId: uuid("blue_fighter_id")
      .notNull()
      .references(() => fighters.id),
    segment: text("segment", {
      enum: ["MAIN_EVENT", "CO_MAIN", "MAIN_CARD", "PRELIMS", "EARLY_PRELIMS"],
    })
      .notNull()
      .default("MAIN_CARD"),
    boutOrder: integer("bout_order").notNull().default(1),
    scheduledRounds: integer("scheduled_rounds").notNull().default(3),
    isTitleFight: boolean("is_title_fight").notNull().default(false),
    isInterimTitle: boolean("is_interim_title").notNull().default(false),
    status: text("status", {
      enum: ["SCHEDULED", "CANCELLED", "NO_CONTEST", "DRAW", "COMPLETED"],
    })
      .notNull()
      .default("SCHEDULED"),
    winnerFighterId: uuid("winner_fighter_id").references(() => fighters.id),
    resultMethod: text("result_method", {
      enum: ["KO_TKO", "SUBMISSION", "DECISION", "DQ"],
    }),
    resultRound: integer("result_round"),
    resultTime: text("result_time"),
    resultNotes: text("result_notes"),
    oddsRed: text("odds_red").notNull().default("-110"),
    oddsBlue: text("odds_blue").notNull().default("-110"),
    redSigStrikes: integer("red_sig_strikes"),
    blueSigStrikes: integer("blue_sig_strikes"),
    redTakedowns: integer("red_takedowns"),
    blueTakedowns: integer("blue_takedowns"),
    redControlTime: text("red_control_time"),
    blueControlTime: text("blue_control_time"),
    fightAnalysisEs: text("fight_analysis_es").notNull().default(""),
    fightAnalysisEn: text("fight_analysis_en").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("bouts_event_idx").on(table.eventId),
    index("bouts_status_idx").on(table.status),
  ]
);

export const scoringRules = pgTable("scoring_rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  seasonId: uuid("season_id")
    .notNull()
    .unique()
    .references(() => seasons.id, { onDelete: "cascade" }),
  winnerPoints: integer("winner_points").notNull().default(5),
  methodPoints: integer("method_points").notNull().default(3),
  roundPoints: integer("round_points").notNull().default(2),
  mainEventMultiplier: real("main_event_multiplier").notNull().default(2.0),
  titleFightMultiplier: real("title_fight_multiplier").notNull().default(1.5),
  lockOfNightMultiplier: real("lock_of_night_multiplier").notNull().default(2.0),
  maxLocksPerEvent: integer("max_locks_per_event").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const predictions = pgTable(
  "predictions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    boutId: uuid("bout_id")
      .notNull()
      .references(() => bouts.id, { onDelete: "cascade" }),
    predictedWinnerId: uuid("predicted_winner_id")
      .notNull()
      .references(() => fighters.id),
    predictedMethod: text("predicted_method", {
      enum: ["KO_TKO", "SUBMISSION", "DECISION"],
    }).notNull(),
    predictedRound: integer("predicted_round"),
    isLockOfNight: boolean("is_lock_of_night").notNull().default(false),
    pointsAwarded: integer("points_awarded").notNull().default(0),
    correctWinner: boolean("correct_winner").notNull().default(false),
    correctMethod: boolean("correct_method").notNull().default(false),
    correctRound: boolean("correct_round").notNull().default(false),
    isExactPick: boolean("is_exact_pick").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("predictions_user_bout_uidx").on(table.userId, table.boutId),
    index("predictions_event_idx").on(table.eventId),
    index("predictions_bout_idx").on(table.boutId),
    index("predictions_user_event_idx").on(table.userId, table.eventId),
  ]
);

export const eventScores = pgTable(
  "event_scores",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    totalPoints: integer("total_points").notNull().default(0),
    correctWinners: integer("correct_winners").notNull().default(0),
    correctMethods: integer("correct_methods").notNull().default(0),
    correctRounds: integer("correct_rounds").notNull().default(0),
    exactPicks: integer("exact_picks").notNull().default(0),
    totalBoutsPicked: integer("total_bouts_picked").notNull().default(0),
    recalculatedAt: timestamp("recalculated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("event_scores_user_event_uidx").on(table.userId, table.eventId),
    index("event_scores_event_points_idx").on(table.eventId, table.totalPoints),
  ]
);

export const leagues = pgTable(
  "leagues",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    inviteCode: text("invite_code").notNull().unique(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    isPublic: boolean("is_public").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("leagues_owner_idx").on(table.ownerId)]
);

export const leagueMembers = pgTable(
  "league_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    leagueId: uuid("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["OWNER", "MODERATOR", "MEMBER"] })
      .notNull()
      .default("MEMBER"),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("league_members_league_user_uidx").on(
      table.leagueId,
      table.userId
    ),
    index("league_members_user_idx").on(table.userId),
  ]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    details: jsonb("details").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_logs_entity_idx").on(table.entityType, table.entityId),
    index("audit_logs_created_idx").on(table.createdAt),
  ]
);
