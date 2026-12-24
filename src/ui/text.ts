// Interface text, separate from the screens that show it (PRD §3). The approved interface language at beta is
// English only (L3): the catalogues are in ./en. A second interface language would be a second folder and one
// choice here, with no change to a screen. The INVITATIONS are in English and Marathi (L1, L2): their words are
// content, in src/modules/content and src/modules/rendering/shells.ts. The Marathi in these catalogues (keys
// ending in "Mr") is the examples and labels the builder already showed.
export { admin } from "./en/admin.ts";
export { builder } from "./en/builder.ts";
export { common } from "./en/common.ts";
export { dashboard } from "./en/dashboard.ts";
export { landing } from "./en/landing.ts";
export { legal } from "./en/legal.ts";
export { report } from "./en/report.ts";
export { settings } from "./en/settings.ts";
export { share } from "./en/share.ts";
export { signIn } from "./en/signIn.ts";
export { tryBuilder } from "./en/tryBuilder.ts";
export { welcome } from "./en/welcome.ts";
