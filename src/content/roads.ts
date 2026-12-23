// The roads behind the home screen's four doors: which puzzles, in which order.
// A road is cut into chapters (one per mode, or per friend), and a chapter is a
// row of stops, one per puzzle. This is the one table that puts a puzzle on the
// home screen. A level added to a list a chapter is made from shows up on its
// road by itself; a new list needs a chapter here; a new kind of puzzle needs a
// `Play` here and its screen in src/ui/PlayStop.tsx (the compiler asks for it).
// tests/roads.test.ts checks that every puzzle of every list is on a road and
// that no two stops are saved under the same id.
//
// No pictures here: what stands in a chapter's round sign is drawn by
// src/ui/Trail.tsx, looked up by the chapter's `sign`.

import { BEDTIME_LEVELS, BEDTIME_SKY } from './bedtime.ts';
import { BOSS_LEVELS } from './bosses.ts';
import { CATCH_LEVELS, CATCH_SKY } from './catch.ts';
import { HELP_LEVELS, HELP_SKY, REAL_SKY } from './helpers.ts';
import { HELP2_LEVELS, HELP2_SKY } from './helpers2.ts';
import { HOPCOUNT_LEVELS, HOPCOUNT_SKY } from './hopcount.ts';
import { PAWN_LEVELS, PAWN_SKY } from './pawnwalk.ts';
import { SETUP_LEVELS, SETUP_SKY } from './setup.ts';
import { TIPTOE_LEVELS, TIPTOE_SKY } from './tiptoe.ts';
import { WORLDS } from './worlds.ts';

export type DoorId = 'friends' | 'hops' | 'slime' | 'real';
export const DOOR_IDS: readonly DoorId[] = ['friends', 'hops', 'slime', 'real'];

/** A puzzle to play: its kind, and which one of that kind's list. */
export type Play =
  | { kind: 'world'; wi: number; li: number }
  | { kind: 'sneak'; mode: 'pawn' | 'tiptoe'; li: number }
  | { kind: 'count'; li: number }
  | { kind: 'bed'; li: number }
  | { kind: 'boss'; li: number }
  | { kind: 'catch'; li: number }
  | { kind: 'help'; li: number; two: boolean; real: boolean }
  | { kind: 'setup'; li: number };

export interface Stop {
  /** The id it is saved as finished under. */
  id: string;
  play: Play;
}

/** What a chapter's round sign shows: a friend world's faces, or a mode's own picture. */
export type SignKind = 'world' | 'pawn' | 'tiptoe' | 'count' | 'bed' | 'boss' | 'catch' | 'help' | 'help2' | 'setup' | 'help-real' | 'help2-real';

export interface Chapter {
  /** Its name on its road. The road's art is laid out from it, so a renamed chapter looks different. */
  key: string;
  sign: SignKind;
  /** Grown-up name, for screen readers only. */
  name: string;
  sky: string;
  stops: readonly Stop[];
}

export interface Door {
  id: DoorId;
  /** Grown-up name, for screen readers only. */
  name: string;
  chapters: readonly Chapter[];
}

export const DOORS: Record<DoorId, Door> = {
  friends: {
    id: 'friends',
    name: 'Friends',
    chapters: WORLDS.map((w, wi) => ({
      key: w.id,
      sign: 'world',
      name: `${w.id} puzzles`,
      sky: w.sky,
      stops: w.levels.map((l, li) => ({ id: l.id, play: { kind: 'world', wi, li } })),
    })),
  },
  hops: {
    id: 'hops',
    name: 'Tricky hops',
    chapters: [
      {
        key: 'pawn',
        sign: 'pawn',
        name: 'Pawn walk puzzles',
        sky: PAWN_SKY,
        stops: PAWN_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'sneak', mode: 'pawn', li } })),
      },
      {
        key: 'tiptoe',
        sign: 'tiptoe',
        name: 'Tiptoe puzzles',
        sky: TIPTOE_SKY,
        stops: TIPTOE_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'sneak', mode: 'tiptoe', li } })),
      },
      {
        key: 'count',
        sign: 'count',
        name: 'Count the hops puzzles',
        sky: HOPCOUNT_SKY,
        stops: HOPCOUNT_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'count', li } })),
      },
    ],
  },
  slime: {
    id: 'slime',
    name: 'Slime',
    chapters: [
      {
        key: 'bed',
        sign: 'bed',
        name: 'Bedtime puzzles',
        sky: BEDTIME_SKY,
        stops: BEDTIME_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'bed', li } })),
      },
      {
        key: 'boss',
        sign: 'boss',
        name: 'Slime bosses',
        sky: BEDTIME_SKY,
        stops: BOSS_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'boss', li } })),
      },
      {
        key: 'catch',
        sign: 'catch',
        name: 'Catch each slime puzzles',
        sky: CATCH_SKY,
        stops: CATCH_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'catch', li } })),
      },
      {
        key: 'help',
        sign: 'help',
        name: 'Slime helper puzzles',
        sky: HELP_SKY,
        stops: HELP_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'help', li, two: false, real: false } })),
      },
      {
        key: 'help2',
        sign: 'help2',
        name: 'Slime helper puzzles in two moves',
        sky: HELP2_SKY,
        stops: HELP2_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'help', li, two: true, real: false } })),
      },
    ],
  },
  real: {
    id: 'real',
    name: 'Real board',
    chapters: [
      {
        key: 'setup',
        sign: 'setup',
        name: 'Set up the board puzzles',
        sky: SETUP_SKY,
        stops: SETUP_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'setup', li } })),
      },
      // The helper puzzles again, as a chess book would print them: saved under their own ids.
      {
        key: 'help-real',
        sign: 'help-real',
        name: 'Checkmate puzzles in one move',
        sky: REAL_SKY,
        stops: HELP_LEVELS.map((l, li) => ({ id: `${l.id}-real`, play: { kind: 'help', li, two: false, real: true } })),
      },
      {
        key: 'help2-real',
        sign: 'help2-real',
        name: 'Checkmate puzzles in two moves',
        sky: REAL_SKY,
        stops: HELP2_LEVELS.map((l, li) => ({ id: `${l.id}-real`, play: { kind: 'help', li, two: true, real: true } })),
      },
    ],
  },
};

/** Every stop of a road, in walking order. */
export const stopsOf = (door: Door): Stop[] => door.chapters.flatMap((c) => c.stops);
/** How many puzzles a door's road holds. */
export const roadLength = (id: DoorId): number => stopsOf(DOORS[id]).length;
