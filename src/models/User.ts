import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";
import { subscriptionIsPro } from "@/lib/shared/pricing";

/**
 * User model — field names are kept compatible with the legacy Express
 * backend so existing MongoDB documents load without a migration.
 * Legacy-only fields (old `tokens` array, plaintext `otp`, B2B fields) are
 * simply ignored: strict mode hides them, saving never deletes them.
 */
export interface UserDoc {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password?: string;
  phone?: string;
  usertype: "User" | "Admin";
  avatar?: { data?: string; publicId?: string };

  emailVerified: boolean;
  emailOtpHash?: string | null;
  emailOtpExpires?: Date | null;
  otpAttempts: number;
  passwordResetHash?: string | null;
  passwordResetExpires?: Date | null;

  xp: number;
  level: number;
  points: number;
  badges: { name: string; earnedAt: Date; description?: string }[];
  achievements: { id: string; unlockedAt: Date }[];
  streak: { current: number; longest: number; lastDate?: Date | null };
  bestWPM: number;
  bestAccuracy: number;
  totalTests: number;
  totalWords: number;
  totalTime: number;
  totalCharacters: number;
  totalErrors: number;
  weeklyGoal: { target: number; done: number; weekStart?: Date };
  problemKeys: Map<string, number>;

  preferences: {
    theme: "dark" | "light" | "system";
    sound: boolean;
    handGuide: boolean;
    keyboardLayout: "qwerty" | "inscript" | "remington";
    defaultLanguage: "english" | "hindi";
    fontSize: number;
    category?: "UR" | "EWS" | "OBC" | "SC" | "ST" | "PwBD" | "ESM" | null;
    uiLanguage?: "en" | "hi";
  };

  gameSettings: Record<string, unknown>;
  gameStats: Record<string, unknown>;
  drillProgress: Record<string, unknown>;
  dailyChallenge: { lastDate?: string | null; streak: number; totalCompleted: number };

  socialLogins?: { google?: { id?: string } };

  subscription: {
    provider?: "razorpay" | "stripe" | null;
    razorpaySubscriptionId?: string | null;
    cancelAtPeriodEnd?: boolean;
    plan: "free" | "pro";
    status: "none" | "active" | "trialing" | "past_due" | "canceled" | "incomplete";
    stripeCustomerId?: string | null;
    stripeSubscriptionId?: string | null;
    currentPeriodEnd?: Date | null;
    /** v2.7.0: billing interval and currency of the current subscription, last check with Razorpay. */
    interval?: "monthly" | "yearly" | null;
    currency?: "inr" | "usd" | null;
    syncedAt?: Date | null;
  };

  loginAttempts: number;
  lockUntil?: Date | null;
  lastLogin?: Date | null;
  isActive: boolean;
  isBlocked: boolean;
  isDeleted: boolean;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<UserDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254, index: true },
    password: { type: String, select: false },
    phone: { type: String, trim: true, maxlength: 20, default: "" },
    usertype: { type: String, enum: ["User", "Admin"], default: "User" },
    avatar: { data: String, publicId: String },

    emailVerified: { type: Boolean, default: false },
    emailOtpHash: { type: String, select: false, default: null },
    emailOtpExpires: { type: Date, default: null },
    otpAttempts: { type: Number, default: 0 },
    passwordResetHash: { type: String, select: false, default: null },
    passwordResetExpires: { type: Date, default: null },

    xp: { type: Number, default: 0, min: 0 },
    level: { type: Number, default: 1, min: 1 },
    points: { type: Number, default: 0, min: 0 },
    badges: [{ name: String, earnedAt: Date, description: String, _id: false }],
    achievements: [{ id: String, unlockedAt: Date, _id: false }],
    streak: {
      current: { type: Number, default: 0 },
      longest: { type: Number, default: 0 },
      lastDate: { type: Date, default: null },
    },
    bestWPM: { type: Number, default: 0 },
    bestAccuracy: { type: Number, default: 0 },
    totalTests: { type: Number, default: 0 },
    totalWords: { type: Number, default: 0 },
    totalTime: { type: Number, default: 0 },
    totalCharacters: { type: Number, default: 0 },
    totalErrors: { type: Number, default: 0 },
    weeklyGoal: {
      target: { type: Number, default: 10 },
      done: { type: Number, default: 0 },
      weekStart: Date,
    },
    problemKeys: { type: Map, of: Number, default: {} },

    preferences: {
      theme: { type: String, enum: ["dark", "light", "system"], default: "system" },
      sound: { type: Boolean, default: true },
      handGuide: { type: Boolean, default: true },
      keyboardLayout: { type: String, enum: ["qwerty", "inscript", "remington"], default: "qwerty" },
      defaultLanguage: { type: String, enum: ["english", "hindi"], default: "english" },
      fontSize: { type: Number, default: 22, min: 14, max: 40 },
      category: { type: String, enum: ["UR", "EWS", "OBC", "SC", "ST", "PwBD", "ESM", null], default: null },
      uiLanguage: { type: String, enum: ["en", "hi"], default: "en" },
    },

    gameSettings: { type: Schema.Types.Mixed, default: {} },
    gameStats: { type: Schema.Types.Mixed, default: {} },
    drillProgress: { type: Schema.Types.Mixed, default: {} },
    dailyChallenge: {
      lastDate: { type: String, default: null },
      streak: { type: Number, default: 0 },
      totalCompleted: { type: Number, default: 0 },
    },

    socialLogins: { google: { id: String } },

    subscription: {
      provider: { type: String, enum: ["razorpay", "stripe", null], default: null },
      razorpaySubscriptionId: { type: String, default: null },
      cancelAtPeriodEnd: { type: Boolean, default: false },
      plan: { type: String, enum: ["free", "pro"], default: "free" },
      status: {
        type: String,
        enum: ["none", "active", "trialing", "past_due", "canceled", "incomplete"],
        default: "none",
      },
      stripeCustomerId: { type: String, default: null },
      stripeSubscriptionId: { type: String, default: null },
      currentPeriodEnd: { type: Date, default: null },
      interval: { type: String, enum: ["monthly", "yearly", null], default: null },
      currency: { type: String, enum: ["inr", "usd", null], default: null },
      syncedAt: { type: Date, default: null },
    },

    loginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    lastLogin: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
    isBlocked: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, minimize: false },
);

UserSchema.index({ email: 1, isDeleted: 1 });
UserSchema.index({ isDeleted: 1, deletedAt: 1 });
UserSchema.index({ "subscription.stripeCustomerId": 1 }, { sparse: true });
UserSchema.index({ "subscription.razorpaySubscriptionId": 1 }, { sparse: true });

export const User = () => getModel<UserDoc>(modelName("User"), UserSchema);

/** Fields safe to send to the browser. */
export function publicUser(u: UserDoc) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    phone: u.phone || "",
    avatar: u.avatar?.data || null,
    emailVerified: !!u.emailVerified,
    xp: u.xp,
    level: u.level,
    points: u.points,
    badges: u.badges || [],
    achievements: u.achievements || [],
    streak: u.streak,
    bestWPM: u.bestWPM,
    bestAccuracy: u.bestAccuracy,
    totalTests: u.totalTests,
    totalWords: u.totalWords,
    totalTime: u.totalTime,
    weeklyGoal: u.weeklyGoal,
    preferences: u.preferences,
    dailyChallenge: u.dailyChallenge,
    subscription: {
      plan: u.subscription?.plan || "free",
      status: u.subscription?.status || "none",
      // v2.7.0: the browser hides ads for Pro members (src/components/ads)
      pro: subscriptionIsPro(u.subscription),
    },
    createdAt: u.createdAt,
  };
}
export type PublicUser = ReturnType<typeof publicUser>;
