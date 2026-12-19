// Design registry (INVITATION-RENDERING-ENGINE §9: each design declares its surfaces and sections).
// STATUS: every design here is a CANDIDATE. The two MVP designs are PENDING PRODUCT OWNER DECISION #20
// at Gate 2 (19 Feb 2027) after the creative study. Nothing in code marks a design approved or picks the
// final two: "APPROVED" may be set only by recording the Gate 2 decision (docs/DESIGN-COMPARISON.md).
// Mudra (D) and the control (G) are study candidates: rendered everywhere, offered to creators only
// when DESIGN_STUDY_ENABLED is on (src/lib/env.ts).
// Swapping or adding a design touches only this folder: the IDoc, shells and renderer are shared.
import type { IDoc, SectionKey } from "../idoc.ts";
import type { SafeHtml } from "../html.ts";
import type { ComposeCtx } from "./common.ts";
import { composeAkshar } from "./akshar.ts";
import { composeUtsav } from "./utsav.ts";
import { composeMudra } from "./mudra.ts";
import { composePatrika } from "./patrika.ts";

export type DesignDef = {
  key: string;
  name: string;
  lead: string;
  description: string;
  status: "CANDIDATE_PENDING_GATE_2" | "APPROVED";
  // Study candidates are hidden from the builder unless the design study is switched on.
  study: boolean;
  role: "typography-led" | "itinerary-led" | "generative identity" | "control";
  sections: SectionKey[];
  // Text-fit limits (characters) flagged on the review step: shrink, then wrap, then flag.
  fit: { name: number; eventName: number; venueName: number; paragraph: number; familyMembersA5: number };
  compose: (idoc: IDoc, ctx: ComposeCtx) => SafeHtml;
};

export const DESIGNS: Record<string, DesignDef> = {
  akshar: {
    key: "akshar", name: "Akshar", lead: "The names lead",
    description: "Your names, set beautifully in your script, joined by one continuous thread to the date and every detail.",
    status: "CANDIDATE_PENDING_GATE_2", study: false, role: "typography-led",
    sections: ["hero", "intro", "events", "family", "gallery", "letter", "blessing", "rsvp", "qr"],
    fit: { name: 40, eventName: 48, venueName: 64, paragraph: 600, familyMembersA5: 40 },
    compose: composeAkshar,
  },
  utsav: {
    key: "utsav", name: "Utsav Line", lead: "Time and place lead",
    description: "The celebration drawn as one route line: every event is a stop with its time, place and directions.",
    status: "CANDIDATE_PENDING_GATE_2", study: false, role: "itinerary-led",
    sections: ["hero", "intro", "events", "gallery", "family", "letter", "blessing", "rsvp", "qr"],
    fit: { name: 36, eventName: 44, venueName: 60, paragraph: 520, familyMembersA5: 36 },
    compose: composeUtsav,
  },
  mudra: {
    key: "mudra", name: "Mudra", lead: "Your own seal leads",
    description: "A seal drawn only for your celebration: its petals come from your events, its rings from your families, its turn from the date.",
    status: "CANDIDATE_PENDING_GATE_2", study: true, role: "generative identity",
    sections: ["hero", "intro", "events", "family", "gallery", "letter", "blessing", "rsvp", "qr"],
    fit: { name: 36, eventName: 48, venueName: 64, paragraph: 560, familyMembersA5: 36 },
    compose: composeMudra,
  },
  patrika: {
    key: "patrika", name: "Patrika", lead: "The familiar patrika",
    description: "The traditional invitation card, in its familiar order, with a restrained textile border.",
    status: "CANDIDATE_PENDING_GATE_2", study: true, role: "control",
    sections: ["hero", "intro", "events", "gallery", "family", "letter", "blessing", "rsvp", "qr"],
    fit: { name: 36, eventName: 48, venueName: 60, paragraph: 520, familyMembersA5: 36 },
    compose: composePatrika,
  },
};

export const DESIGN_KEYS = Object.keys(DESIGNS);
// The designs a creator may pick: the non-study candidates, plus the study candidates when the study is on.
export const offeredDesigns = (studyEnabled: boolean) => Object.values(DESIGNS).filter((d) => !d.study || studyEnabled);
export const designOf = (key: string | null | undefined) => DESIGNS[key ?? ""] ?? DESIGNS.akshar;
