/**
 * Typed schema for Drizzle queries.
 *
 * The CANONICAL DDL — including Row Level Security policies, the signup trigger,
 * and storage buckets, none of which Drizzle expresses — lives in
 * `supabase/migrations/0001_init.sql`. Keep the two in sync when columns change.
 */
import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  bigint,
  primaryKey,
  index,
  unique,
} from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["user", "admin"]);
export const contactType = pgEnum("contact_type", ["email", "discord"]);
export const eventStatus = pgEnum("event_status", ["open", "full", "closed", "completed"]);
export const registrationStatus = pgEnum("registration_status", [
  "pending",
  "confirmed",
  "waitlist",
  "cancelled",
]);

/* ------------------------------------------------------------------ profiles */
export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(), // == auth.users.id
  displayName: text("display_name").notNull().default(""),
  contactType: contactType("contact_type"),
  contactValue: text("contact_value"),
  role: userRole("role").notNull().default("user"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* -------------------------------------------------------------------- events */
export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  category: text("category").notNull(),
  capacity: integer("capacity").notNull(),
  slotsRemaining: integer("slots_remaining").notNull(),
  opensAt: timestamp("opens_at", { withTimezone: true }),
  closesAt: timestamp("closes_at", { withTimezone: true }),
  happensAt: timestamp("happens_at", { withTimezone: true }),
  status: eventStatus("status").notNull().default("open"),
  createdBy: uuid("created_by").references(() => profiles.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const registrations = pgTable(
  "registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    note: text("note").notNull().default(""),
    contactType: contactType("contact_type"),
    contactValue: text("contact_value"),
    status: registrationStatus("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    eventUser: unique("registrations_event_user_key").on(t.eventId, t.userId),
  }),
);

export const savedEvents = pgTable(
  "saved_events",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.userId, t.eventId] }),
  }),
);

/* ------------------------------------------------------------------ accounts */
// Optional board accounts (supabase/migrations/0005_accounts.sql). Separate
// from the parked Supabase `profiles` above.
export const accounts = pgTable("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  accountId: uuid("account_id")
    .notNull()
    .references(() => accounts.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const loginFailures = pgTable("login_failures", {
  key: text("key").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

/* --------------------------------------------------------------------- board */
export const boards = pgTable("boards", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  bumpLimit: integer("bump_limit").notNull().default(300),
  threadLimit: integer("thread_limit").notNull().default(150),
  allowedTags: text("allowed_tags").array().notNull().default([]),
  theme: jsonb("theme").$type<BoardTheme>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type BoardTheme = {
  accent?: string;
  accentLight?: string;
  accentAlt?: string;
  accentAltLight?: string;
  motif?: string;
};
export type AttachmentMeta = {
  name: string;
  mime: string;
  size: number;
  width: number;
  height: number;
};

// NOTE: `search` tsvector columns on threads/posts are GENERATED in SQL and
// deliberately omitted here; query them with raw `sql` (M3).

export const threads = pgTable(
  "threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    boardId: uuid("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "cascade" }),
    subject: text("subject").notNull().default(""),
    tags: text("tags").array().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastBumpedAt: timestamp("last_bumped_at", { withTimezone: true }).notNull().defaultNow(),
    replyCount: integer("reply_count").notNull().default(0),
    imageCount: integer("image_count").notNull().default(0),
    isPinned: boolean("is_pinned").notNull().default(false),
    isLocked: boolean("is_locked").notNull().default(false),
    isArchived: boolean("is_archived").notNull().default(false),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => ({
    boardBump: index("threads_board_bump_idx").on(t.boardId, t.lastBumpedAt),
  }),
);

export const posts = pgTable(
  "posts",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    boardId: uuid("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "cascade" }),
    posterName: text("poster_name").notNull().default("Anonymous"),
    tripcode: text("tripcode"),
    isDev: boolean("is_dev").notNull().default(false),
    body: text("body").notNull(),
    attachmentUrl: text("attachment_url"),
    attachmentThumbUrl: text("attachment_thumb_url"),
    attachmentMeta: jsonb("attachment_meta").$type<AttachmentMeta>(),
    imageSha256: text("image_sha256"),
    imageDhash: text("image_dhash"),
    posterHash: text("poster_hash").notNull(),
    ipHash: text("ip_hash").notNull(),
    isOp: boolean("is_op").notNull().default(false),
    /** Private link to the signed-in author. Never exposed publicly. */
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedBy: uuid("deleted_by").references(() => accounts.id, { onDelete: "set null" }),
    /** 'ok' | 'held'. Held images live in private storage until an admin approves. */
    imageStatus: text("image_status").notNull().default("ok"),
    aiVerdict: text("ai_verdict"),
    aiCategory: text("ai_category"),
    aiReason: text("ai_reason"),
    aiCheckedAt: timestamp("ai_checked_at", { withTimezone: true }),
    flaggedAt: timestamp("flagged_at", { withTimezone: true }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: uuid("reviewed_by").references(() => accounts.id, { onDelete: "set null" }),
    reportCount: integer("report_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    threadCreated: index("posts_thread_idx").on(t.threadId, t.createdAt),
  }),
);

export const bans = pgTable(
  "bans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    posterHash: text("poster_hash"),
    ipHash: text("ip_hash"),
    reason: text("reason").notNull().default(""),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => profiles.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    lookup: index("bans_lookup_idx").on(t.posterHash, t.ipHash),
  }),
);

/** Site-wide settings edited from admin pages, keyed by name (e.g. "layout"). */
export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

export const bannedImages = pgTable("banned_images", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  sha256: text("sha256").notNull().unique(),
  /** Null for nearly uniform images (fingerprint too generic to compare). */
  dhash: text("dhash"),
  reason: text("reason").notNull().default(""),
  sourcePostId: bigint("source_post_id", { mode: "number" }).references(() => posts.id, {
    onDelete: "set null",
  }),
  createdBy: uuid("created_by").references(() => accounts.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  hitCount: integer("hit_count").notNull().default(0),
  lastHitAt: timestamp("last_hit_at", { withTimezone: true }),
});

export const verifiedTripcodes = pgTable("verified_tripcodes", {
  tripcode: text("tripcode").primaryKey(),
  label: text("label").notNull().default("Dev"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const moderationEvents = pgTable("moderation_events", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  kind: text("kind").notNull(),
  boardId: uuid("board_id").references(() => boards.id, { onDelete: "set null" }),
  posterHash: text("poster_hash"),
  imageSha256: text("image_sha256"),
  category: text("category"),
  detail: text("detail").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  postId: bigint("post_id", { mode: "number" })
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  reason: text("reason").notNull().default(""),
  reporterHash: text("reporter_hash").notNull(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** "Ask the archive" questions, for rate limiting (the text isn't stored). */
export const chatQuestions = pgTable("chat_questions", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  posterHash: text("poster_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
