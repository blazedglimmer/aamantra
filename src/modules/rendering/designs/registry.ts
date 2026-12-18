// Design registry (INVITATION-RENDERING-ENGINE §9: each design declares its surfaces and sections).
// STATUS: both designs are CANDIDATES. The two MVP designs are PENDING PRODUCT OWNER DECISION #20 at
// Gate 2 (19 Feb 2027) after the creative study; Mudra (seal) and the control (G) are not built here.
// Swapping or adding a design touches only this folder: the IDoc, shells and renderer are shared.
import type { IDoc, SectionKey } from "../idoc.ts";
import type { SafeHtml } from "../html.ts";
import type { ComposeCtx } from "./common.ts";
import { composeAkshar } from "./akshar.ts";
import { composeUtsav } from "./utsav.ts";

export type DesignDef = {
  key: string;
  name: string;
  lead: string;
  description: string;
  status: "CANDIDATE_PENDING_GATE_2" | "APPROVED";
  sections: SectionKey[];
  // Text-fit limits (characters) flagged on the review step: shrink, then wrap, then flag.
  fit: { name: number; eventName: number; venueName: number; paragraph: number; familyMembersA5: number };
  compose: (idoc: IDoc, ctx: ComposeCtx) => SafeHtml;
};

export const DESIGNS: Record<string, DesignDef> = {
  akshar: {
    key: "akshar", name: "Akshar", lead: "The names lead",
    description: "Your names, set beautifully in your script, joined by one continuous thread to the date and every detail.",
    status: "CANDIDATE_PENDING_GATE_2",
    sections: ["hero", "intro", "events", "family", "gallery", "letter", "blessing", "rsvp", "qr"],
    fit: { name: 40, eventName: 48, venueName: 64, paragraph: 600, familyMembersA5: 40 },
    compose: composeAkshar,
  },
  utsav: {
    key: "utsav", name: "Utsav Line", lead: "Time and place lead",
    description: "The celebration drawn as one route line: every event is a stop with its time, place and directions.",
    status: "CANDIDATE_PENDING_GATE_2",
    sections: ["hero", "intro", "events", "gallery", "family", "letter", "blessing", "rsvp", "qr"],
    fit: { name: 36, eventName: 44, venueName: 60, paragraph: 520, familyMembersA5: 36 },
    compose: composeUtsav,
  },
};

export const DESIGN_KEYS = Object.keys(DESIGNS);
export const designOf = (key: string | null | undefined) => DESIGNS[key ?? ""] ?? DESIGNS.akshar;
